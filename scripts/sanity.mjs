// Testes de sanidade do núcleo (src/core.js), rodando em Node com TensorFlow.js (CPU).
// Uso: npm test
// Verifica: limites da normalização (clamp), acurácia de treino >= 90%,
// 3 exemplos-âncora do dataset e relatório da validação leave-one-out.

import { readFileSync } from 'node:fs'
import { runInContext, createContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import * as tf from '@tensorflow/tfjs'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const codigo = readFileSync(join(raiz, 'src', 'core.js'), 'utf8')

// core.js é um script clássico (feito para o navegador); avaliamos em um contexto isolado
const ctx = createContext({ tf })
const core = runInContext(
  codigo + '\n;({ norm, dados, LABELS, normalizar, criarModelo, regraBaseline, acuraciaDataset, avaliarLeaveOneOut })',
  ctx,
)

let falhas = 0
function check(nome, condicao, detalhe = '') {
  console.log(`${condicao ? 'PASS' : 'FAIL'}  ${nome}${detalhe ? ' — ' + detalhe : ''}`)
  if (!condicao) falhas++
}

// 1) Clamp na normalização
check('pace abaixo da faixa vira 0', core.norm.pace(4.2) === 0)
check('pace acima da faixa vira 1', core.norm.pace(9.5) === 1)
check('cansaço fora da faixa fica em [0,1]', core.norm.canc(0) === 0 && core.norm.canc(12) === 1)
check('bordas da faixa normalizam para 0 e 1', core.norm.dist(1) === 0 && core.norm.dist(5) === 1)

// 2) Treino e acurácia no treino
const xs = tf.tensor2d(core.dados.map(d => core.normalizar(d.e)))
const ys = tf.tensor2d(core.dados.map(d => d.s))
const modelo = core.criarModelo(tf)
await modelo.fit(xs, ys, { epochs: 200, shuffle: true, verbose: 0 })

const [, metricaAcc] = modelo.evaluate(xs, ys, { verbose: 0 })
const acc = (await metricaAcc.data())[0]
check('acurácia no treino >= 90%', acc >= 0.9, `${(acc * 100).toFixed(1)}%`)

// 3) Exemplos-âncora (do próprio dataset)
const ancoras = [
  { e: [7.8, 2, 1, 9], esperado: 'leve' },
  { e: [6.5, 3, 3, 5], esperado: 'moderado' },
  { e: [5.5, 5, 7, 3], esperado: 'intenso' },
]
for (const a of ancoras) {
  const entrada = tf.tensor2d([core.normalizar(a.e)])
  const saida = modelo.predict(entrada)
  const [probs] = await saida.array()
  const previsto = core.LABELS[probs.indexOf(Math.max(...probs))]
  entrada.dispose()
  saida.dispose()
  check(`âncora ${a.esperado}`, previsto === a.esperado, `previu ${previsto}`)
}

xs.dispose()
ys.dispose()
modelo.dispose()

// 4) Baseline por regra (informativo)
const acuraciaBase = core.acuraciaDataset(core.regraBaseline)
console.log(`INFO  baseline por regra no dataset: ${(acuraciaBase * 100).toFixed(1)}%`)

// 5) Validação leave-one-out (informativo; rede treinada 21 vezes)
const t0 = Date.now()
const loo = await core.avaliarLeaveOneOut(tf, { epochs: 200 })
console.log(`INFO  leave-one-out: acurácia ${(loo.acuracia * 100).toFixed(1)}% em ${((Date.now() - t0) / 1000).toFixed(0)}s`)
console.log('INFO  matriz de confusão [real][previsto] (leve, moderado, intenso):')
loo.matriz.forEach((linha, i) => console.log(`        ${core.LABELS[i].padEnd(9)} ${linha.join('  ')}`))

console.log(falhas === 0 ? '\nTodos os testes de sanidade passaram.' : `\n${falhas} teste(s) falharam.`)
process.exit(falhas === 0 ? 0 : 1)
