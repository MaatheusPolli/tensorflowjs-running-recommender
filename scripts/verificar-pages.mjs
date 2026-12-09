import { readFile } from 'node:fs/promises'
import { setTimeout } from 'node:timers/promises'

const esperado = JSON.parse(await readFile(new URL('../dist/build-info.json', import.meta.url)))
const publicado = new URL(process.argv[2])
if (!publicado.pathname.endsWith('/')) publicado.pathname += '/'

async function obter(caminho, tentativa) {
  const url = new URL(caminho, publicado)
  url.searchParams.set('verificar-build', `${esperado.id}-${tentativa}`)
  const resposta = await fetch(url, { signal: AbortSignal.timeout(5000) })
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${url.pathname}`)
  return resposta
}

let ultimaFalha
for (let tentativa = 1; tentativa <= 8; tentativa++) {
  try {
    const manifesto = await (await obter('build-info.json', tentativa)).json()
    const html = await (await obter('./', tentativa)).text()
    if (manifesto.id !== esperado.id || !html.includes(`Versão ${esperado.id}</a>`)) {
      throw new Error(`Build esperado: ${esperado.id}; encontrado: ${manifesto.id}`)
    }
    console.log(`Publicação verificada: ${manifesto.id}`)
    ultimaFalha = undefined
    break
  } catch (erro) {
    ultimaFalha = erro
    if (tentativa < 8) await setTimeout(3000)
  }
}
if (ultimaFalha) throw ultimaFalha
