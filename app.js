// =============================================================
// INTERFACE - liga o núcleo (src/core.js) aos elementos da página
// =============================================================
// Depende de: tf (CDN), src/core.js (norm, dados, LABELS, criarModelo, ...)

// ── Elementos da interface ──────────────────────────────────
const btn       = document.getElementById('btn')
const btnVal    = document.getElementById('btn-val')
const btnSave   = document.getElementById('btn-save')
const btnClear  = document.getElementById('btn-clear')
const status    = document.getElementById('status')
const canvas    = document.getElementById('grafico')
const validacao = document.getElementById('validacao')
const erroPrevisao = document.getElementById('erro-previsao')

// ── Treinamento ao carregar a página ───────────────────────
const MODEL_KEY = 'running-recommender-model-v1'
const MODEL_URL = `indexeddb://${MODEL_KEY}`
let model
let historico = []

async function alterarArmazenamento(operacao, sucesso, falha) {
  btnSave.disabled = true
  btnClear.disabled = true
  try {
    await operacao()
    status.textContent = sucesso
  } catch (erro) {
    console.warn(falha, erro)
    status.textContent = falha
  } finally {
    btnSave.disabled = false
    btnClear.disabled = false
  }
}

function salvarModelo() {
  return alterarArmazenamento(
    () => {
      const [destino] = tf.io.getSaveHandlers(MODEL_URL)
      if (!destino) throw new Error('IndexedDB indisponível')
      return model.save(tf.io.withSaveHandler(artefatos => destino.save({
        ...artefatos,
        userDefinedMetadata: { historico },
      })))
    },
    '✓ modelo salvo neste navegador',
    'modelo em memória · não foi possível salvar neste navegador',
  )
}

async function iniciarModelo() {
  if (!globalThis.tf) throw new Error('TensorFlow.js indisponível')
  await tf.ready()

  try {
    if (Object.hasOwn(await tf.io.listModels(), MODEL_URL)) {
      const [origem] = tf.io.getLoadHandlers(MODEL_URL)
      if (!origem) throw new Error('IndexedDB indisponível')
      const artefatos = await origem.load()
      model = await tf.loadLayersModel(tf.io.fromMemory(artefatos))
      await preverProbabilidades(tf, model, dados[0].e)
      const anterior = artefatos.userDefinedMetadata?.historico
      if (Array.isArray(anterior) && anterior.length === EPOCAS &&
          anterior.every(p => Number.isFinite(p?.loss) && Number.isFinite(p?.acc))) {
        historico = anterior
      }
    }
  } catch (erro) {
    model?.dispose()
    model = undefined
    console.warn('Não foi possível carregar o modelo salvo.', erro)
  }

  if (model) {
    status.textContent = '✓ modelo salvo carregado deste navegador'
  } else {
    status.textContent = 'treinando rede neural…'
    const novoModelo = criarModelo(tf)
    try {
      const { history } = await ajustarModelo(tf, novoModelo, dados)
      const acuracias = history.acc ?? history.accuracy
      historico = history.loss.map((loss, epoca) => ({ loss, acc: acuracias[epoca] }))
      model = novoModelo
    } catch (erro) {
      novoModelo.dispose()
      throw erro
    }
    await salvarModelo()
  }

  desenharGrafico(canvas, historico)
  btn.disabled = false
  btn.textContent = 'RECOMENDAR TREINO'
  btnVal.disabled = false
  btnSave.disabled = false
  btnClear.disabled = false
}

iniciarModelo().catch(erro => {
  console.error('Falha ao inicializar o modelo:', erro)
  btn.textContent = 'MODELO INDISPONÍVEL'
  status.textContent = 'não foi possível inicializar o modelo · recarregue a página para tentar novamente'
})

btnSave.addEventListener('click', salvarModelo)
btnClear.addEventListener('click', () => alterarArmazenamento(
  async () => {
    if (Object.hasOwn(await tf.io.listModels(), MODEL_URL)) await tf.io.removeModel(MODEL_URL)
  },
  'modelo sem cópia salva · disponível em memória',
  'não foi possível remover o modelo salvo',
))

// ── Gráfico de perda e acurácia por época (canvas simples) ──
// Perda em amarelo (escala própria, 0 a max) e acurácia em branco (escala 0 a 1).
function desenharGrafico(el, hist) {
  const resumo = document.getElementById('grafico-resumo')
  if (hist.length === 0) {
    el.hidden = true
    resumo.textContent = 'Esta cópia foi salva sem histórico de treino.'
    return
  }
  const ultima = hist.at(-1)
  resumo.textContent = `${hist.length} épocas · perda final ${ultima.loss.toFixed(3)} · acurácia final ${(ultima.acc * 100).toFixed(1)}%`
  const ctx = el.getContext('2d')
  if (!ctx) return
  const w = el.width
  const h = el.height
  const pad = 28
  const cores = { loss: '#c8f135', acc: '#f0f0f0', grade: '#2a2a2a', texto: '#aaa' }

  ctx.clearRect(0, 0, w, h)
  ctx.strokeStyle = cores.grade
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, pad)
  ctx.lineTo(pad, h - pad)
  ctx.lineTo(w - pad, h - pad)
  ctx.stroke()

  const maxLoss = Math.max(...hist.map(p => p.loss)) || 1
  const xDe = i => pad + (i / Math.max(1, hist.length - 1)) * (w - 2 * pad)
  const yDe = v => h - pad - v * (h - 2 * pad)

  function linha(chave, escalaMax, cor) {
    ctx.strokeStyle = cor
    ctx.lineWidth = 1.5
    ctx.beginPath()
    hist.forEach((p, i) => {
      const v = p[chave] / escalaMax
      if (i === 0) ctx.moveTo(xDe(i), yDe(v))
      else ctx.lineTo(xDe(i), yDe(v))
    })
    ctx.stroke()
  }

  linha('loss', maxLoss, cores.loss)
  linha('acc', 1, cores.acc)

  ctx.fillStyle = cores.texto
  ctx.font = '10px IBM Plex Mono, monospace'
  ctx.fillText('acc 1.0', 2, pad + 4)
  ctx.fillText('0', 12, h - pad + 4)
  ctx.fillText('épocas: ' + hist.length, w - pad - 60, h - 6)
  ctx.fillStyle = cores.loss
  ctx.fillText('perda', pad + 4, pad - 8)
  ctx.fillStyle = cores.acc
  ctx.fillText('acurácia', pad + 60, pad - 8)
}

// ── Sliders: atualiza label ao mover ───────────────────────
function paceLabel(v) {
  const min = Math.floor(v / 10)
  const sec = String((v % 10) * 6).padStart(2, '0')
  return `${min}:${sec}`
}

const sliders = [
  { id: 'pace',    out: 'pace-val',    fmt: v => paceLabel(v) },
  { id: 'dist',    out: 'dist-val',    fmt: v => `${parseFloat(v).toFixed(1)} km` },
  { id: 'freq',    out: 'freq-val',    fmt: v => `${v}x` },
  { id: 'cansaco', out: 'cansaco-val', fmt: v => v },
].map(campo => ({ ...campo, el: document.getElementById(campo.id) }))

const cenario = document.getElementById('cenario')
const resultado = document.getElementById('result')
let revisaoEntrada = 0

function limparPrevisao() {
  revisaoEntrada++
  resultado.classList.remove('show')
  erroPrevisao.textContent = ''
}

sliders.forEach(campo => {
  const { el, out, fmt } = campo
  const label = document.getElementById(out)
  const atualizar = () => {
    const valor = fmt(el.value)
    label.textContent = valor
    el.setAttribute('aria-valuetext', valor)
  }
  campo.atualizar = atualizar
  el.addEventListener('input', () => {
    atualizar()
    cenario.value = ''
    limparPrevisao()
  })
  atualizar()
})

cenario.addEventListener('change', () => {
  if (!cenario.value) return
  const valores = cenario.value.split(',')
  sliders.forEach(({ el, atualizar }, i) => {
    el.value = valores[i]
    atualizar()
  })
  limparPrevisao()
})

// ── Predição ao clicar no botão ────────────────────────────
btn.addEventListener('click', async () => {
  const [pace, dist, freq, cansaco] = sliders.map(({ el }) => el.valueAsNumber)
  const entrada = [pace / 10, dist, freq, cansaco]

  btn.disabled = true
  limparPrevisao()
  const revisao = revisaoEntrada
  let probs
  try {
    probs = await preverProbabilidades(tf, model, entrada)
  } catch (erro) {
    console.error('Falha na previsão:', erro)
    if (revisao === revisaoEntrada) {
      erroPrevisao.textContent = 'Não foi possível gerar a previsão. Tente novamente.'
    }
    return
  } finally {
    btn.disabled = false
  }
  if (revisao !== revisaoEntrada) return

  const sorted = probs
    .map((prob, i) => ({ prob, label: LABELS[i] }))
    .sort((a, b) => b.prob - a.prob)

  // Exibe resultado principal
  document.getElementById('result-main').textContent = sorted[0].label.toUpperCase()
  document.getElementById('result-baseline').textContent = LABELS[regraBaseline(entrada)].toUpperCase()

  // Exibe barras de probabilidade
  document.getElementById('bars').innerHTML = sorted.map(item => `
    <div class="bar-row">
      <span class="bar-name">${item.label}</span>
      <div class="bar-track">
        <div class="bar-fill" style="width:${(item.prob * 100).toFixed(1)}%"></div>
      </div>
      <span class="bar-pct">${(item.prob * 100).toFixed(1)}%</span>
    </div>
  `).join('')

  resultado.classList.add('show')
})

// ── Validação leave-one-out + baseline por regra ───────────
btnVal.addEventListener('click', async () => {
  btnVal.disabled = true
  validacao.textContent = `Validando 0/${dados.length}…`

  try {
    const resultado = await avaliarLeaveOneOut(tf, {
      onProgress: (i, n) => { validacao.textContent = `Validando ${i}/${n}…` },
    })
    mostrarValidacao(resultado)
  } catch (erro) {
    console.error('Falha na validação:', erro)
    validacao.textContent = 'Não foi possível concluir a validação. Tente novamente.'
  } finally {
    btnVal.disabled = false
  }
})

function mostrarValidacao({ acuracia, matriz }) {
  const baseline = acuraciaDataset(regraBaseline)

  const linhas = matriz.map((linha, real) => `
    <tr>
      <th scope="row">${LABELS[real]}</th>
      ${linha.map((v, prev) => `<td class="${real === prev ? 'ok' : ''}">${v}</td>`).join('')}
    </tr>`).join('')

  validacao.innerHTML = `
    <p class="result-label">Validação leave-one-out (rede)</p>
    <p class="metric">Acurácia: <b>${(acuracia * 100).toFixed(1)}%</b></p>
    <table class="cm">
      <thead><tr><th scope="col">real \\ previsto</th>${LABELS.map(l => `<th scope="col">${l}</th>`).join('')}</tr></thead>
      <tbody>${linhas}</tbody>
    </table>
    <p class="result-label" style="margin-top:1rem">Baseline por regra (comparação)</p>
    <p class="metric">Acurácia: <b>${(baseline * 100).toFixed(1)}%</b> <span class="nota">(regra ajustada olhando o próprio dataset, então é um limite otimista)</span></p>
  `
}
