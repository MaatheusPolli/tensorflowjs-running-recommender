import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const codigo = readFileSync(new URL('../src/core.js', import.meta.url), 'utf8')
// O navegador carrega um script clássico para permitir abertura direta do HTML.
export default runInNewContext(codigo + `
  ;({ norm, dados, LABELS, criarModelo, ajustarModelo, preverProbabilidades,
      regraBaseline, acuraciaDataset, avaliarLeaveOneOut })
`)
