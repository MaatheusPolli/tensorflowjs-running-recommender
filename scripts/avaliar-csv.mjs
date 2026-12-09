import { readFile } from 'node:fs/promises'
import * as tf from '@tensorflow/tfjs'
import core from './core-node.mjs'

const { dados, criarModelo, ajustarModelo, preverProbabilidades, regraBaseline } = core
const LABELS = [...core.LABELS]
const colunas = ['pace_min_km', 'dist_km', 'frequencia_semanal', 'cansaco', 'classe']
const faixas = [[5, 8], [1, 5], [1, 7], [1, 10]]

export function lerCsv(texto) {
  const [cabecalho, ...linhas] = texto.replace(/^\uFEFF/, '').split(/\r?\n/)
  if (cabecalho.split(',').map(c => c.trim()).join(',') !== colunas.join(',')) {
    throw new Error(`Cabeçalho esperado: ${colunas.join(',')}`)
  }
  const amostras = []
  for (const [indice, linha] of linhas.entries()) {
    if (!linha.trim()) continue
    const campos = linha.split(',').map(c => c.trim())
    const exigir = (condicao, mensagem) => {
      if (!condicao) throw new Error(`Linha ${indice + 2}: ${mensagem}`)
    }
    exigir(campos.length === colunas.length, 'esperadas cinco colunas separadas por vírgula')
    const e = faixas.map(([minimo, maximo], i) => {
      const valor = Number(campos[i])
      const formato = i < 2 ? /^\d+(?:\.\d+)?$/ : /^\d+$/
      exigir(formato.test(campos[i]) && valor >= minimo && valor <= maximo,
        `${colunas[i]} deve ser ${i < 2 ? 'um número' : 'um inteiro'} entre ${minimo} e ${maximo}`)
      return valor
    })
    const real = LABELS.indexOf(campos[4])
    exigir(real >= 0, `classe deve ser ${LABELS.join(', ')}`)
    amostras.push({ e, real })
  }
  if (amostras.length === 0) throw new Error('Inclua pelo menos uma sessão após o cabeçalho.')
  return amostras
}

function resumir(matriz) {
  const razao = (n, d) => d ? n / d : null
  const soma = valores => valores.reduce((total, valor) => total + valor, 0)
  const classes = LABELS.map((classe, i) => {
    const suporte = soma(matriz[i])
    const previstos = soma(matriz.map(linha => linha[i]))
    const acertos = matriz[i][i]
    return { classe, suporte, precisao: razao(acertos, previstos),
      revocacao: razao(acertos, suporte), f1: razao(2 * acertos, suporte + previstos) }
  })
  return { acuracia: soma(matriz.map((linha, i) => linha[i])) / soma(classes.map(c => c.suporte)),
    matriz, classes }
}

export async function avaliar(amostras) {
  const criarMatriz = () => LABELS.map(() => LABELS.map(() => 0))
  const rede = criarMatriz()
  const baseline = criarMatriz()
  const modelo = criarModelo(tf)
  try {
    await ajustarModelo(tf, modelo, dados)
    for (const { e, real } of amostras) {
      const probs = await preverProbabilidades(tf, modelo, e)
      rede[real][probs.indexOf(Math.max(...probs))]++
      baseline[real][regraBaseline(e)]++
    }
    return { total: amostras.length, ordemDasClasses: [...LABELS], rede: resumir(rede), baseline: resumir(baseline) }
  } finally {
    modelo.dispose()
  }
}

export async function executar(argumentos) {
  if (argumentos.length !== 1) throw new Error('Uso: npm run avaliar:csv -- caminho/avaliacao.csv')
  const amostras = lerCsv(await readFile(argumentos[0], 'utf8'))
  console.log(JSON.stringify(await avaliar(amostras), null, 2))
}
