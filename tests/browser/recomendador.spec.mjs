import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const pacote = JSON.parse(await readFile(new URL('../../package.json', import.meta.url)))
const versao = pacote.dependencies['@tensorflow/tfjs']
const cdn = `https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@${versao}/dist/tf.min.js`
const biblioteca = await readFile(new URL('../../node_modules/@tensorflow/tfjs/dist/tf.min.js', import.meta.url))
const modeloSalvo = 'indexeddb://running-recommender-model-v1'

test.beforeEach(async ({ page }) => {
  // A mesma versão protegida por SRI, servida localmente para evitar falhas da CDN no CI.
  await page.route(cdn, route => route.fulfill({
    body: biblioteca,
    contentType: 'application/javascript',
    headers: { 'access-control-allow-origin': '*' },
  }))
  await page.route('https://fonts.googleapis.com/**', route => route.abort())
})

test('treina, compara cenários, valida e recupera o histórico após recarregar', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#status')).toContainText('modelo salvo neste navegador')
  await page.selectOption('#cenario', { label: 'Ritmo rápido e cansaço alto' })
  await expect(page.locator('#pace')).toHaveAttribute('aria-valuetext', '5:24')
  await page.locator('#btn').click()
  await expect(page.locator('#result')).toBeVisible()
  await expect(page.locator('#result-baseline')).toHaveText('LEVE')
  await expect(page.locator('.bar-pct')).toHaveCount(3)
  await page.selectOption('#cenario', { label: 'Ritmo lento e cansaço baixo' })
  await expect(page.locator('#result')).toBeHidden()
  await page.locator('#btn').click()
  await expect(page.locator('#result-baseline')).toHaveText('INTENSO')
  await page.reload()
  await expect(page.locator('#status')).toContainText('modelo salvo carregado')
  await expect(page.locator('#grafico-resumo')).toContainText('200 épocas')
  await page.locator('#btn-val').click()
  await expect(page.locator('.cm tbody tr')).toHaveCount(3)
  await page.locator('#btn-clear').click()
  await expect(page.locator('#status')).toContainText('modelo sem cópia salva')
  const chaves = await page.evaluate(async () => Object.keys(await window.tf.io.listModels()))
  expect(chaves).not.toContain(modeloSalvo)
  await page.locator('#btn').click()
  await expect(page.locator('#result')).toBeVisible()
})

test('substitui um cache incompatível por um modelo treinado', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#status')).toContainText('modelo salvo neste navegador')
  await page.evaluate(async chave => {
    const { tf } = window
    const modelo = tf.sequential()
    modelo.add(tf.layers.dense({ inputShape: [2], units: 2 }))
    try {
      await modelo.save(chave)
    } finally {
      modelo.dispose()
    }
  }, modeloSalvo)
  await page.reload()
  await expect(page.locator('#status')).toContainText('modelo salvo neste navegador')
  await page.reload()
  await expect(page.locator('#status')).toContainText('modelo salvo carregado')
  await page.locator('#btn').click()
  await expect(page.locator('.bar-pct')).toHaveCount(3)
})

test('faz previsões em memória quando o IndexedDB está bloqueado', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined })
  })
  await page.goto('/')
  await expect(page.locator('#status')).toContainText('não foi possível salvar')
  await page.locator('#btn').click()
  await expect(page.locator('#result')).toBeVisible()
})
