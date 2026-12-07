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

// ── Treinamento ao carregar a página ───────────────────────
const MODEL_STORE = 'indexeddb://running-recommender-model-v1'
let model
const historico = [] // { loss, acc } por época, usado no gráfico

async function salvarModelo() {
  try {
    await model.save(MODEL_STORE)
    status.textContent = '✓ modelo salvo neste navegador'
  } catch (erro) {
    console.error('Não foi possível salvar o modelo:', erro)
    status.textContent = 'não foi possível salvar o modelo neste navegador'
  }
}

async function treinarModelo() {
  model = criarModelo(tf)
  const xs = tf.tensor2d(dados.map(d => normalizar(d.e)))
  const ys = tf.tensor2d(dados.map(d => d.s))
  try {
    await model.fit(xs, ys, {
      epochs: 200,
      shuffle: true,
      verbose: 0,
      callbacks: {
        onEpochEnd: (_epoca, logs) => {
          historico.push({ loss: logs.loss, acc: logs.acc ?? logs.accuracy })
        },
      },
    })
  } finally {
    xs.dispose()
    ys.dispose()
  }

  desenharGrafico(canvas, historico)
  const ultimo = historico[historico.length - 1]
  status.textContent = `✓ modelo pronto · acurácia no treino ${(ultimo.acc * 100).toFixed(1)}%`
  await salvarModelo()
}

async function iniciarModelo() {
  try {
    const modelos = await tf.io.listModels()
    if (modelos[MODEL_STORE]) {
      model = await tf.loadLayersModel(MODEL_STORE)
      status.textContent = '✓ modelo salvo carregado deste navegador'
    } else {
      await treinarModelo()
    }
  } catch (erro) {
    // IndexedDB pode estar indisponível em navegação privada ou em alguns contextos locais.
    console.warn('Armazenamento local indisponível; treinando um novo modelo.', erro)
    await treinarModelo()
  }

  btn.disabled = false
  btn.textContent = 'RECOMENDAR TREINO'
  btnVal.disabled = false
  btnSave.disabled = false
  btnClear.disabled = false
}

iniciarModelo()

btnSave.addEventListener('click', salvarModelo)
btnClear.addEventListener('click', async () => {
  try {
    await tf.io.removeModel(MODEL_STORE)
    status.textContent = 'modelo salvo removido; o atual continua em memória'
  } catch (erro) {
    console.error('Não foi possível remover o modelo:', erro)
    status.textContent = 'não foi possível remover o modelo salvo'
  }
})

// ── Gráfico de perda e acurácia por época (canvas simples) ──
// Perda em amarelo (escala própria, 0 a max) e acurácia em branco (escala 0 a 1).
function desenharGrafico(el, hist) {
  if (!el || hist.length === 0) return
  const ctx = el.getContext('2d')
  const w = el.width
  const h = el.height
  const pad = 28
  const cores = { loss: '#c8f135', acc: '#f0f0f0', grade: '#2a2a2a', texto: '#666' }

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
]

sliders.forEach(({ id, out, fmt }) => {
  const el    = document.getElementById(id)
  const label = document.getElementById(out)
  el.addEventListener('input', () => { label.textContent = fmt(el.value) })
})

// ── Predição ao clicar no botão ────────────────────────────
btn.addEventListener('click', async () => {
  const pace    = parseFloat(document.getElementById('pace').value) / 10
  const dist    = parseFloat(document.getElementById('dist').value)
  const freq    = parseFloat(document.getElementById('freq').value)
  const cansaco = parseFloat(document.getElementById('cansaco').value)

  const input = tf.tensor2d([normalizar([pace, dist, freq, cansaco])])
  let probs
  try {
    const pred = model.predict(input)
    probs = await pred.array()
    pred.dispose() // libera o tensor de saída (evita vazamento de memória)
  } finally {
    input.dispose() // libera o tensor de entrada mesmo se a predição falhar
  }

  const sorted = probs[0]
    .map((prob, i) => ({ prob, label: LABELS[i] }))
    .sort((a, b) => b.prob - a.prob)

  // Exibe resultado principal
  document.getElementById('result-main').textContent = sorted[0].label.toUpperCase()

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

  document.getElementById('result').classList.add('show')
})

// ── Validação leave-one-out + baseline por regra ───────────
btnVal.addEventListener('click', async () => {
  btnVal.disabled = true
  btn.disabled = true
  validacao.innerHTML = '<p class="nota">Validando (21 treinos, aguarde)…</p>'

  const { acuracia, matriz } = await avaliarLeaveOneOut(tf, {
    epochs: 200,
    onProgress: (i, n) => { status.textContent = `validando ${i}/${n}…` },
  })
  const baseline = acuraciaDataset(regraBaseline)

  const linhas = matriz.map((linha, real) => `
    <tr>
      <th>${LABELS[real]}</th>
      ${linha.map((v, prev) => `<td class="${real === prev ? 'ok' : ''}">${v}</td>`).join('')}
    </tr>`).join('')

  validacao.innerHTML = `
    <p class="result-label">Validação leave-one-out (rede)</p>
    <p class="metric">Acurácia: <b>${(acuracia * 100).toFixed(1)}%</b></p>
    <table class="cm">
      <thead><tr><th>real \\ previsto</th>${LABELS.map(l => `<th>${l}</th>`).join('')}</tr></thead>
      <tbody>${linhas}</tbody>
    </table>
    <p class="result-label" style="margin-top:1rem">Baseline por regra (comparação)</p>
    <p class="metric">Acurácia: <b>${(baseline * 100).toFixed(1)}%</b> <span class="nota">(regra ajustada olhando o próprio dataset, então é um limite otimista)</span></p>
  `

  status.textContent = '✓ validação concluída'
  btn.disabled = false
  btnVal.disabled = false
})
