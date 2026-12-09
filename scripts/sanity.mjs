// Testes de sanidade do núcleo (src/core.js), rodando em Node com TensorFlow.js (CPU).
// Uso: npm test
// Verifica: limites da normalização (clamp), acurácia de treino >= 90%,
// 3 exemplos-âncora do dataset e relatório da validação leave-one-out.

import { rejects } from 'node:assert/strict'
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
  codigo + '\n;({ norm, dados, LABELS, normalizar, criarModelo, ajustarModelo, preverProbabilidades, regraBaseline, acuraciaDataset, avaliarLeaveOneOut })',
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
const memoriaInicial = tf.memory().numTensors
const modelo = core.criarModelo(tf)
const { history } = await core.ajustarModelo(tf, modelo, core.dados)

const acc = (history.acc ?? history.accuracy).at(-1)
check('acurácia no treino >= 90%', acc >= 0.9, `${(acc * 100).toFixed(1)}%`)

// 3) Exemplos-âncora (do próprio dataset)
const ancoras = [
  { e: [7.8, 2, 1, 9], esperado: 'leve' },
  { e: [6.5, 3, 3, 5], esperado: 'moderado' },
  { e: [5.5, 5, 7, 3], esperado: 'intenso' },
]
const memoriaAntesDasPrevisoes = tf.memory().numTensors
for (const a of ancoras) {
  const probs = await core.preverProbabilidades(tf, modelo, a.e)
  const previsto = core.LABELS[probs.indexOf(Math.max(...probs))]
  check(`âncora ${a.esperado}`, previsto === a.esperado, `previu ${previsto}`)
  check(`softmax de ${a.esperado} soma 1`, Math.abs(probs.reduce((a, b) => a + b) - 1) < 1e-6)
}

check('previsões liberam tensores', tf.memory().numTensors === memoriaAntesDasPrevisoes)
const saidaInvalida = { predict: () => tf.tensor2d([[1, 0]]) }
await rejects(
  core.preverProbabilidades(tf, saidaInvalida, ancoras[0].e),
  /Saída inválida/,
)
check('previsão inválida libera tensores', tf.memory().numTensors === memoriaAntesDasPrevisoes)

await rejects(
  core.ajustarModelo(tf, { fit: async () => { throw new Error('treino interrompido') } }, core.dados),
  /treino interrompido/,
)
check('falha no treino libera tensores', tf.memory().numTensors === memoriaAntesDasPrevisoes)

const segundoModelo = core.criarModelo(tf)
const repeticao = await core.ajustarModelo(tf, segundoModelo, core.dados)
check('histórico reproduzível no mesmo backend', JSON.stringify(history) === JSON.stringify(repeticao.history))
segundoModelo.dispose()
modelo.dispose()

// 4) Baseline por regra (informativo)
const acuraciaBase = core.acuraciaDataset(core.regraBaseline)
console.log(`INFO  baseline por regra no dataset: ${(acuraciaBase * 100).toFixed(1)}%`)

// 5) Validação leave-one-out (informativo; rede treinada 21 vezes)
const t0 = Date.now()
const loo = await core.avaliarLeaveOneOut(tf)
check('leave-one-out prevê os sete exemplos de cada classe', loo.matriz.every(
  linha => linha.reduce((soma, valor) => soma + valor, 0) === 7,
))
check('treinos e validação liberam tensores', tf.memory().numTensors === memoriaInicial)
console.log(`INFO  leave-one-out: acurácia ${(loo.acuracia * 100).toFixed(1)}% em ${((Date.now() - t0) / 1000).toFixed(0)}s`)
console.log('INFO  matriz de confusão [real][previsto] (leve, moderado, intenso):')
loo.matriz.forEach((linha, i) => console.log(`        ${core.LABELS[i].padEnd(9)} ${linha.join('  ')}`))

console.log(falhas === 0 ? '\nTodos os testes de sanidade passaram.' : `\n${falhas} teste(s) falharam.`)
process.exit(falhas === 0 ? 0 : 1)
