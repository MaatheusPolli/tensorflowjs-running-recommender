// =============================================================
// RECOMENDAÇÃO DE TREINO DE CORRIDA - Rede Neural com TensorFlow.js
// =============================================================
// Entradas: pace (min/km), distância (km), frequência semanal, cansaço (1-10)
// Saídas:   leve | moderado | intenso
// =============================================================

// ── Normalização (min-max) ──────────────────────────────────
// Transforma cada valor para o intervalo [0, 1]
// para que a rede neural consiga comparar features de escalas diferentes
const norm = {
  pace: v => (v - 5.0) / (8.0 - 5.0), // range: 5.0 a 8.0 min/km
  dist: v => (v - 1)   / (5   - 1),   // range: 1 a 5 km
  freq: v => (v - 1)   / (7   - 1),   // range: 1 a 7 dias/semana
  canc: v => (v - 1)   / (10  - 1),   // range: 1 a 10
}

// ── Dataset de treino ───────────────────────────────────────
// Cada entrada: [pace, distância, frequência, cansaço]
// Cada saída (one-hot): [leve, moderado, intenso]
const dados = [
  // LEVE — cansado, pace lento, pouca frequência
  { e: [7.5, 2, 1, 9], s: [1, 0, 0] },
  { e: [7.8, 1, 2, 8], s: [1, 0, 0] },
  { e: [7.0, 2, 1, 7], s: [1, 0, 0] },
  { e: [7.5, 1, 1, 9], s: [1, 0, 0] },
  { e: [8.0, 2, 2, 8], s: [1, 0, 0] },
  { e: [7.2, 3, 1, 7], s: [1, 0, 0] },
  { e: [7.8, 2, 2, 9], s: [1, 0, 0] },

  // MODERADO — equilíbrio entre esforço e recuperação
  { e: [6.5, 3, 3, 5], s: [0, 1, 0] },
  { e: [6.8, 3, 3, 4], s: [0, 1, 0] },
  { e: [7.0, 4, 3, 5], s: [0, 1, 0] },
  { e: [6.5, 3, 4, 6], s: [0, 1, 0] },
  { e: [6.8, 4, 3, 4], s: [0, 1, 0] },
  { e: [6.0, 3, 3, 5], s: [0, 1, 0] },
  { e: [7.0, 3, 4, 5], s: [0, 1, 0] },

  // INTENSO — descansado, boa frequência, pace melhor
  { e: [5.5, 5, 5, 2], s: [0, 0, 1] },
  { e: [5.8, 5, 4, 1], s: [0, 0, 1] },
  { e: [6.0, 5, 5, 2], s: [0, 0, 1] },
  { e: [5.5, 4, 5, 3], s: [0, 0, 1] },
  { e: [5.8, 5, 6, 2], s: [0, 0, 1] },
  { e: [6.0, 4, 5, 1], s: [0, 0, 1] },
  { e: [5.5, 5, 7, 3], s: [0, 0, 1] },
]

// Converte o dataset para tensores (formato que o TensorFlow entende)
const xs = tf.tensor2d(dados.map(d => [
  norm.pace(d.e[0]),
  norm.dist(d.e[1]),
  norm.freq(d.e[2]),
  norm.canc(d.e[3]),
]))
const ys = tf.tensor2d(dados.map(d => d.s))

// ── Modelo da rede neural ───────────────────────────────────
const model = tf.sequential()

// Camada 1: 4 entradas → 64 neurônios com ReLU
// ReLU filtra sinais negativos, deixando passar só o que é relevante
model.add(tf.layers.dense({ inputShape: [4], units: 64, activation: 'relu' }))

// Camada 2: aprende combinações mais complexas entre as features
// Ex: pace lento + cansaço alto → definitivamente leve
model.add(tf.layers.dense({ units: 32, activation: 'relu' }))

// Camada de saída: 3 neurônios (leve, moderado, intenso)
// Softmax converte os scores em probabilidades que somam 100%
model.add(tf.layers.dense({ units: 3, activation: 'softmax' }))

model.compile({
  optimizer: 'adam',               // ajusta pesos de forma eficiente
  loss: 'categoricalCrossentropy', // mede erro em classificações múltiplas
  metrics: ['accuracy'],
})

// ── Elementos da interface ──────────────────────────────────
const btn    = document.getElementById('btn')
const status = document.getElementById('status')
const labels = ['leve', 'moderado', 'intenso']

// ── Treinamento ao carregar a página ───────────────────────
model.fit(xs, ys, { epochs: 200, shuffle: true, verbose: 0 }).then(() => {
  btn.disabled = false
  btn.textContent = 'RECOMENDAR TREINO'
  status.textContent = '✓ modelo pronto'
})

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

  const input = tf.tensor2d([[
    norm.pace(pace),
    norm.dist(dist),
    norm.freq(freq),
    norm.canc(cansaco),
  ]])

  const pred  = model.predict(input)
  const probs = await pred.array()

  const sorted = probs[0]
    .map((prob, i) => ({ prob, label: labels[i] }))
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