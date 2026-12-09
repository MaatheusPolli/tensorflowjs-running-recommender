// =============================================================
// NÚCLEO DO PROJETO - sem DOM, reutilizável no navegador e em Node
// =============================================================
// Carregado no navegador por <script src="src/core.js"> (antes de app.js)
// e, nos testes, avaliado pelo Node em scripts/sanity.mjs.
// Precisa receber o objeto `tf` (TensorFlow.js) como argumento em criarModelo()
// e avaliarLeaveOneOut(), para funcionar tanto na CDN quanto no pacote npm.
// =============================================================

// ── Clamp ───────────────────────────────────────────────────
// Limita um valor ao intervalo [0, 1]. Entradas fora da faixa de treino
// (ex.: pace 4:30 ou 9:00) não podem gerar valores negativos ou maiores que 1.
function clamp01(x) {
  return Math.min(1, Math.max(0, x))
}

// ── Normalização (min-max) ──────────────────────────────────
// Transforma cada valor para o intervalo [0, 1]
// para que a rede neural consiga comparar features de escalas diferentes
const norm = {
  pace: v => clamp01((v - 5.0) / (8.0 - 5.0)), // range: 5.0 a 8.0 min/km
  dist: v => clamp01((v - 1)   / (5   - 1)),   // range: 1 a 5 km
  freq: v => clamp01((v - 1)   / (7   - 1)),   // range: 1 a 7 dias/semana
  canc: v => clamp01((v - 1)   / (10  - 1)),   // range: 1 a 10
}

// Converte [pace, distância, frequência, cansaço] em vetor normalizado
function normalizar(e) {
  return [norm.pace(e[0]), norm.dist(e[1]), norm.freq(e[2]), norm.canc(e[3])]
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

const LABELS = ['leve', 'moderado', 'intenso']
const EPOCAS = 200

// ── Modelo da rede neural ───────────────────────────────────
// Cria uma MLP nova (sem treino): 4 → 64 ReLU → 32 ReLU → 3 Softmax
function criarModelo(tf) {
  const model = tf.sequential()

  // Camada 1: 4 entradas → 64 neurônios com ReLU
  // ReLU filtra sinais negativos, deixando passar só o que é relevante
  model.add(tf.layers.dense({
    inputShape: [4], units: 64, activation: 'relu',
    kernelInitializer: tf.initializers.glorotUniform({ seed: 42 }),
  }))

  // Camada 2: aprende combinações mais complexas entre as features
  // Ex: pace lento + cansaço alto → definitivamente leve
  model.add(tf.layers.dense({
    units: 32, activation: 'relu',
    kernelInitializer: tf.initializers.glorotUniform({ seed: 43 }),
  }))

  // Camada de saída: 3 neurônios (leve, moderado, intenso)
  // Softmax converte os scores em probabilidades que somam 100%
  model.add(tf.layers.dense({
    units: LABELS.length, activation: 'softmax',
    kernelInitializer: tf.initializers.glorotUniform({ seed: 44 }),
  }))

  model.compile({
    optimizer: 'adam',               // ajusta pesos de forma eficiente
    loss: 'categoricalCrossentropy', // mede erro em classificações múltiplas
    metrics: ['accuracy'],
  })
  return model
}

async function ajustarModelo(tf, modelo, amostras, { epochs = EPOCAS, callbacks } = {}) {
  const [xs, ys] = tf.tidy(() => [
    tf.tensor2d(amostras.map(d => normalizar(d.e))),
    tf.tensor2d(amostras.map(d => d.s)),
  ])
  try {
    return await modelo.fit(xs, ys, { epochs, callbacks, shuffle: false, verbose: 0 })
  } finally {
    tf.dispose([xs, ys])
  }
}

async function preverProbabilidades(tf, modelo, entrada) {
  const saida = tf.tidy(() => modelo.predict(tf.tensor2d([normalizar(entrada)])))
  try {
    const [probs] = await saida.array()
    const soma = probs.reduce((total, p) => total + p, 0)
    if (probs.length !== LABELS.length || !probs.every(p => p >= 0 && p <= 1) ||
        Math.abs(soma - 1) > 1e-5) {
      throw new Error('Saída inválida do modelo')
    }
    return probs
  } finally {
    tf.dispose(saida)
  }
}

// ── Baseline por regra (sem aprendizado) ────────────────────
// Regra simples para comparar com a rede:
//   cansaço >= 7                 → leve
//   cansaço <= 3 e frequência >= 4 → intenso
//   demais casos                 → moderado
// Retorna o índice da classe (0 = leve, 1 = moderado, 2 = intenso).
function regraBaseline(e) {
  const [, , freq, cansaco] = e
  if (cansaco >= 7) return 0
  if (cansaco <= 3 && freq >= 4) return 2
  return 1
}

// Acurácia de uma função de previsão sobre o dataset
function acuraciaDataset(prever) {
  let acertos = 0
  for (const d of dados) {
    if (prever(d.e) === d.s.indexOf(1)) acertos++
  }
  return acertos / dados.length
}

// ── Validação leave-one-out ─────────────────────────────────
// Para cada um dos 21 exemplos: treina com os outros 20 e prevê o que ficou de fora.
// Retorna acurácia global e matriz de confusão [real][previsto].
// Cada modelo é descartado (dispose) para não acumular memória.
async function avaliarLeaveOneOut(tf, opts = {}) {
  const epochs = opts.epochs ?? EPOCAS
  const onProgress = opts.onProgress ?? (() => {})
  const n = dados.length
  const matriz = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  let acertos = 0

  for (let i = 0; i < n; i++) {
    const treino = dados.filter((_, j) => j !== i)
    const modelo = criarModelo(tf)
    try {
      await ajustarModelo(tf, modelo, treino, { epochs })
      const probs = await preverProbabilidades(tf, modelo, dados[i].e)
      const previsto = probs.indexOf(Math.max(...probs))
      const real = dados[i].s.indexOf(1)
      matriz[real][previsto]++
      if (previsto === real) acertos++
    } finally {
      modelo.dispose()
    }
    onProgress(i + 1, n)
  }

  return { acuracia: acertos / n, matriz }
}
