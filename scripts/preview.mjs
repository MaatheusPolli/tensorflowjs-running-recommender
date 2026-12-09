import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const html = 'text/html; charset=utf-8'
const js = 'text/javascript; charset=utf-8'
const rotas = new Map([
  ['/', ['index.html', html]],
  ['/index.html', ['index.html', html]],
  ['/app.js', ['app.js', js]],
  ['/src/core.js', ['src/core.js', js]],
  ['/build-info.json', ['build-info.json', 'application/json; charset=utf-8']],
  ['/LICENSE', ['LICENSE', 'text/plain; charset=utf-8']],
])

createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const rota = rotas.get(req.url.split('?')[0])
  if (!rota) {
    res.writeHead(404).end()
    return
  }
  const [arquivo, tipo] = rota
  try {
    const conteudo = await readFile(new URL(`../dist/${arquivo}`, import.meta.url))
    res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-store' })
    res.end(req.method === 'HEAD' ? undefined : conteudo)
  } catch (erro) {
    console.error(erro)
    res.writeHead(500).end()
  }
}).listen(8080, '127.0.0.1', () => console.log('http://127.0.0.1:8080'))
