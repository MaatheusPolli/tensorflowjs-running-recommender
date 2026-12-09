import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const arquivo = caminho => new URL(`../${caminho}`, import.meta.url)
const pacote = JSON.parse(await readFile(arquivo('package.json'), 'utf8'))
const versao = pacote.dependencies['@tensorflow/tfjs']
const cdn = `https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@${versao}/dist/tf.min.js`
const html = await readFile(arquivo('index.html'), 'utf8')
const biblioteca = await readFile(arquivo('node_modules/@tensorflow/tfjs/dist/tf.min.js'))
const hash = createHash('sha384').update(biblioteca).digest('base64')
if (!html.includes(`src="${cdn}" integrity="sha384-${hash}"`)) {
  throw new Error('Atualize a URL e a integridade do TensorFlow.js em index.html.')
}

const arquivos = ['index.html', 'app.js', 'src/core.js', 'LICENSE']
const permitidos = new Set([...arquivos, 'src'])
const destino = fileURLToPath(arquivo('dist'))
await mkdir(destino, { recursive: true })
const existentes = await readdir(destino, { recursive: true, withFileTypes: true })
for (const item of existentes) {
  const caminho = relative(destino, join(item.parentPath, item.name)).split(sep).join('/')
  if (!permitidos.has(caminho) || (caminho === 'src' ? !item.isDirectory() : !item.isFile())) {
    throw new Error(`Arquivo inesperado na saída de build: ${caminho}`)
  }
}
await mkdir(arquivo('dist/src'), { recursive: true })
await Promise.all(arquivos.map(
  caminho => copyFile(arquivo(caminho), arquivo(`dist/${caminho}`)),
))
