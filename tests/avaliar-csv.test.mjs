import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { avaliar, lerCsv } from '../scripts/avaliar-csv.mjs'

const fixture = new URL('./fixtures/avaliacao-sintetica.csv', import.meta.url)
const csv = await readFile(fixture, 'utf8')
const cabecalho = csv.split('\n')[0].trim()

test('avalia a rede e o baseline sobre o mesmo conjunto reservado', async () => {
  const resultado = await avaliar(lerCsv('\uFEFF' + csv.trim().split(/\r?\n/).join('\r\n')))
  assert.equal(resultado.total, 3)
  for (const metrica of [resultado.rede, resultado.baseline]) {
    assert.equal(metrica.acuracia, 1)
    assert.deepEqual(metrica.matriz, [[1, 0, 0], [0, 1, 0], [0, 0, 1]])
    assert.ok(metrica.classes.every(classe => classe.suporte === 1 && classe.f1 === 1))
  }
})

test('rejeita cabeçalho, arquivo vazio e valores inválidos com mensagens precisas', () => {
  assert.throws(() => lerCsv('classe,pace'), /Cabeçalho esperado/)
  assert.throws(() => lerCsv(cabecalho), /pelo menos uma sessão/)
  for (const [linha, erro] of [
    ['7,2,1,8', /Linha 3: esperadas cinco colunas/],
    ['7.0,,1,8,leve', /Linha 3: dist_km/],
    ['4.9,2,1,8,leve', /Linha 3: pace_min_km/],
    ['7,2,2.5,8,leve', /Linha 3: frequencia_semanal/],
    ['7,2,1,11,leve', /Linha 3: cansaco/],
    ['7,2,1,8,forte', /Linha 3: classe/],
  ]) {
    assert.throws(() => lerCsv(`${cabecalho}\n\n${linha}`), erro)
  }
})
