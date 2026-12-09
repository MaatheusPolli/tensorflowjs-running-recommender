import { executar } from './avaliar-csv.mjs'

try {
  await executar(process.argv.slice(2))
} catch (erro) {
  console.error(erro.message)
  process.exitCode = 1
}
