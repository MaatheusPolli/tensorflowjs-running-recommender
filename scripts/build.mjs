import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const arquivo = caminho => new URL(`../${caminho}`, import.meta.url)
const fontes = ['index.html', 'app.js', 'src/core.js', 'LICENSE']
const entradas = await Promise.all([...fontes, 'package.json', 'package-lock.json', 'scripts/build.mjs'].map(
  async caminho => [caminho, await readFile(arquivo(caminho))],
))
const conteudo = new Map(entradas)
const pacote = JSON.parse(conteudo.get('package.json'))
const lock = JSON.parse(conteudo.get('package-lock.json'))
const release = pacote.version
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(release) ||
    release !== lock.version || release !== lock.packages?.['']?.version) {
  throw new Error('A versão do projeto precisa ser válida e coincidir no package.json e no package-lock.json.')
}

const versao = pacote.dependencies['@tensorflow/tfjs']
const cdn = `https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@${versao}/dist/tf.min.js`
const html = conteudo.get('index.html').toString('utf8')
const marcador = '<!-- build-info -->'
const biblioteca = await readFile(arquivo('node_modules/@tensorflow/tfjs/dist/tf.min.js'))
const hash = createHash('sha384').update(biblioteca).digest('base64')
if (!html.includes(`src="${cdn}" integrity="sha384-${hash}"`)) {
  throw new Error('Atualize a URL e a integridade do TensorFlow.js em index.html.')
}
if (!html.includes(marcador)) throw new Error('Marcador de versão ausente no HTML.')

function git(...args) {
  try {
    return execFileSync('git', ['--no-optional-locks', ...args], {
      cwd: fileURLToPath(arquivo('')),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return null
  }
}

const commit = git('rev-parse', '--show-prefix') === '' ? git('rev-parse', '--verify', 'HEAD') : null
const historicoCompleto = git('rev-parse', '--is-shallow-repository') === 'false'
const contagem = commit && historicoCompleto ? git('rev-list', '--count', '--first-parent', commit) : null
const build = contagem === null ? null : Number(contagem)
const status = commit ? git('status', '--porcelain', '--untracked-files=no') : null
const local = status === null || status.length > 0
if (process.env.GITHUB_ACTIONS === 'true' && (build === null || local)) {
  throw new Error('O CI precisa do histórico Git completo e de uma árvore limpa para identificar o artefato.')
}
const fonteHash = createHash('sha256')
for (const [caminho, dados] of entradas) {
  fonteHash.update(JSON.stringify([caminho, dados.length])).update(dados)
}
const fonte = fonteHash.digest('hex').slice(0, 12)
const origem = build === null ? `archive.${fonte}` : `${build}.g${commit.slice(0, 12)}`
const id = `${release}${release.includes('+') ? '.' : '+'}${origem}${local && build !== null ? `.local.${fonte}` : ''}`
const identificacao = { id, release, build, commit, local, fonte }
const htmlVersionado = html.replace(marcador, `<footer class="build-version"><a href="build-info.json">Versão ${id}</a></footer>`)

const saidas = new Map(fontes.map(caminho => [caminho, conteudo.get(caminho)]))
saidas.set('index.html', htmlVersionado)
saidas.set('build-info.json', `${JSON.stringify(identificacao, null, 2)}\n`)
const permitidos = new Set([...saidas.keys(), 'src'])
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
await Promise.all([...saidas].map(
  ([caminho, dados]) => writeFile(arquivo(`dist/${caminho}`), dados),
))
console.log(`Build ${id}`)
if (process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Build estático\n\n\`${id}\`\n\n`)
}
