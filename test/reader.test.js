'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { readFile } = require('node:fs/promises')
const { readProject, countWords, readRTF } = require('..')
const { openWryte } = require('../src/project')

const example = join(__dirname, '../examples/The Crossing.wryte')
const book = () => readProject(example)
const rtf = value => readRTF(Buffer.from(value, 'latin1'))
const id = n => '023C922E-E799-4A11-91AA-' + String(n).padStart(12, '0')

async function modified(change, files = []) {
  const raw = JSON.parse(await readFile(join(example, 'project.json')))
  change(raw, raw.roots[0].children[0])
  return openWryte([['project.json', () => Buffer.from(JSON.stringify(raw))], ...files])
}

test('the manuscript follows saved order, with RTF and RTFD bodies only', async () => {
  const p = await book()
  assert.equal(p.version, 1)
  assert.equal(p.items.length, 9)
  const result = await p.extract()
  assert.equal(result.text, 'The Crossing\n\nThe ferry\n\nDeparture\n\nThe ferry left at six.\nMira held her ticket.\n\nAcross the river\n\nAt seven, the café opened.\n')
  assert.equal(result.wordCount, 14)
  assert.equal(result.documents, 2)
  assert.deepEqual(result.warnings, [])
})

test('include-excluded stays within the chosen section', async () => {
  const result = await (await book()).extract({ includeExcluded: true })
  assert.match(result.text, /stayed on the boat/)
  assert.doesNotMatch(result.text, /Sunday|empty|five|Check the time/)
})

test('chapters, individual scenes, an excluded text and a checkpoint are addressable', async () => {
  const p = await book()
  const chapter = await p.extract({ item: id(2), format: 'markdown' })
  assert.match(chapter.text, /^# The ferry\n\n## Departure/)
  assert.match(chapter.text, /## Across the river/)
  assert.equal((await p.extract({ item: id(4).toLowerCase() })).text, 'Across the river\n\nAt seven, the café opened.\n')
  assert.match((await p.extract({ item: id(5) })).text, /stayed/)
  assert.equal((await p.extract({ checkpoint: id(7) })).text, 'First pass\n\nThe ferry left at five.\n')
  assert.match((await p.extract({ item: id(8) })).text, /Sunday/)
  assert.match((await p.extract({ item: id(10) })).text, /empty/)
})

test('selection errors do not fall back to the entire project', async () => {
  const p = await book()
  await assert.rejects(p.extract({ checkpoint: id(3) }), /Unknown checkpoint/)
  await assert.rejects(p.extract({ item: '../bad' }), /Choose a text/)
  await assert.rejects(p.extract({ item: id(2), checkpoint: id(7) }), /Choose one/)
  await assert.rejects(p.extract({ format: 'html' }), /Choose text/)
})

test('version 2 boards stay outside the manuscript', async () => {
  const p = await readProject(join(__dirname, '../examples/Night Watch.wryte'))
  assert.equal(p.version, 2)
  assert.equal((await p.extract()).text, 'Night Watch\n\nMidnight\n\nThe last light went out. 🌚\n')
  await assert.rejects(p.extract({ item: id(25) }), /Choose a text/)
})

test('old projects, renamed roots and unknown fields work without reading excluded branches', async () => {
  const p = await modified((raw, chapter) => {
    delete raw.formatVersion
    raw.extra = true
    raw.roots[0].title = 'Roman'
    chapter.includeInCompile = false
    raw.roots[0].children[1].includeInCompile = true
  }, [['content/' + id(5).toLowerCase() + '.RTF', () => Buffer.from('{\\rtf1 Here}')]])
  assert.equal((await p.extract()).documents, 1)
  assert.equal(p.items.find(i => i.id === id(4)).included, false)
})

test('RTFD checkpoints use the snapshot ID', async () => {
  const p = await modified(() => {}, [['Snapshots/' + id(7) + '.rtfd/TXT.rtf', () => Buffer.from('{\\rtf1 Saved}')]])
  assert.equal((await p.extract({ checkpoint: id(7) })).text, 'First pass\n\nSaved\n')
})

test('reject newer versions, ambiguous trees, invalid file IDs and duplicate checkpoints', async () => {
  for (const change of [
    raw => { raw.formatVersion = 99 },
    raw => { raw.roots.push({ ...raw.roots[0] }) },
    raw => { raw.roots[1].role = 'draft' },
    (_, c) => { c.id = '../../secrets' },
    (_, c) => { c.children[0].id = c.id.toLowerCase() },
    (_, c) => { c.children[1].snapshots = c.children[0].snapshots },
    (_, c) => { c.children[0].role = 'trash' },
    (_, c) => { c.includeInCompile = 'false' }
  ]) await assert.rejects(modified(change))
  await assert.rejects(openWryte([['project.json', () => Buffer.from('invalid')]]), /Cannot read/)
  await assert.rejects(openWryte([]), /project folder/)
})

test('Markdown escapes literal HTML, headings, links and paragraph breaks', async () => {
  const p = await modified((_, c) => { c.children[0].title = '# A <tag>' }, [
    ['Content/' + id(3) + '.rtf', () => Buffer.from('{\\rtf1 [click](x)\\par <script>bad</script>}')]
  ])
  const result = await p.extract({ item: id(3), format: 'markdown' })
  assert.equal(result.text, '# \\# A \\<tag\\>\n\n\\[click\\](x)\n\n\\<script\\>bad\\</script\\>\n')
})

test('word counts ignore isolated punctuation and recognise Unicode words', () => {
  assert.equal(countWords('one-two — ***  42\n你好\té 🌊 𐐀'), 5)
})

test('RTF groups, soft lines, escaped punctuation, fields, bytes, and surrogate pairs', () => {
  const decoded = rtf(String.raw`{\rtf1\ansi\ansicpg1252{\fonttbl Skip;}{\*\private secret}{\field{\*\fldinst HYPERLINK "file:///bad"}{\fldrslt link}} caf\'e9 \emdash  \u-10179?\u-8704?\line \{a\}\\\tab b\par \uc0\u955}`)
  assert.equal(decoded.text, 'link café — 😀\n{a}\\\tb\nλ')
  assert.equal(rtf('{\\rtf1 a\\\r\nb}').text, 'a\nb')
  assert.equal(rtf("{\\rtf1\\uc1\\u233\\'e9x}").text, 'éx')
  assert.equal(rtf("{\\rtf1\\ansicpg932\\'82\\'a0}").text, 'あ')
  assert.equal(rtf('{\\rtf1 a{\\pict\\bin3 }{{}b}').text, 'a[Attachment]b')
})

test('attachments stay inert, with a warning', () => {
  const decoded = rtf("{\\rtf1 a{\\NeXTGraphic x.png}\\'ac b}")
  assert.equal(decoded.text, 'a[Attachment] b')
  assert.equal(decoded.warnings.length, 1)
})

test('corrupt, malformed and truncated input never looks like a good export', () => {
  for (const source of ['plain', '{\\rtf1 text', '{\\rtf1 }more', "{\\rtf1 \\'zz}", '{\\rtf1\\bin99 x}', '{\\rtf1\\u55357?}', '{\\rtf1\\uc-1 x}']) {
    assert.throws(() => rtf(source))
  }
})

test('a multibyte character split across decoder buffers stays intact', () => {
  const prefix = 'a'.repeat(8191)
  const bytes = Buffer.from('{\\rtf1\\ansicpg65001 ' + prefix + '🌊}')
  assert.equal(readRTF(bytes).text, prefix + '🌊')
})

test('preview headings point to complete strings even after Unicode and newlines', async () => {
  const result = await (await book()).extract()
  assert.deepEqual(result.headings.map(h => result.text.slice(h.start, h.end)),
    ['The Crossing', 'The ferry', 'Departure', 'Across the river'])
})
