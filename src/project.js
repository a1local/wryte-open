'use strict'

// Shared between the offline page and Node. The reader receives only names
// and a byte loader. It has no write capability and opens no research files.
function countWords(text) {
  let total = 0
  for (const match of text.matchAll(/\S+/gu)) {
    if (/[\p{L}\p{N}]/u.test(match[0])) total++
  }
  return total
}

function cleanTitle(value) {
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').trim() || 'Untitled'
}

function markdown(text) {
  // Treat the author's punctuation and HTML as literal text.
  return text.replace(/[\\`*_[\]<>#~!|&]/g, '\\$&')
    .replace(/^([ \t]*)([-+=]|[0-9]+[.)])(?=\s|$)/gm, (_, space, token) =>
      space + token.slice(0, -1) + '\\' + token.at(-1))
    .replaceAll('\n', '\n\n')
}

async function openWryte(files) {
  const decode = typeof module === 'undefined' ? readRTF : require('./rtf').readRTF
  const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
  const paths = new Map()
  for (const [name, read] of files) {
    if (!/^(project\.json|(?:Content|Snapshots)\/[\da-f-]+\.rtf(?:d(?:\/TXT\.rtf)?)?)$/i.test(name)) continue
    const key = name.toLowerCase()
    if (paths.has(key)) throw new Error('Duplicate package path: ' + name)
    paths.set(key, read)
  }
  async function bytes(key) {
    const data = await paths.get(key)()
    if (!(data instanceof Uint8Array) || data.length > 64 * 1024 * 1024) throw new Error('Expected a file of at most 64 MiB.')
    return data
  }
  if (!paths.has('project.json')) throw new Error('Choose the project folder containing project.json.')
  const json = await bytes('project.json')
  let raw
  try { raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json)) }
  catch { throw new Error('Cannot read project.json. Recover an individual RTF file instead.') }
  const version = raw?.formatVersion === undefined ? 1 : raw.formatVersion
  if (version !== 1 && version !== 2) throw new Error('Unsupported project version. Recover an individual RTF file instead.')
  if (!Array.isArray(raw?.roots) || raw.roots.filter(r => r?.role === 'draft').length !== 1) {
    throw new Error('Expected one manuscript root.')
  }
  const items = []
  const byID = new Map()
  const checkpoints = new Map()
  const roles = new Set()
  function register(record, map) {
    if (typeof record?.id !== 'string' || !idPattern.test(record.id) || typeof record.title !== 'string') {
      throw new Error('Invalid item or checkpoint ID or title.')
    }
    const key = record.id.toLowerCase()
    if (map.has(key)) throw new Error('Duplicate ID: ' + record.id)
    map.set(key, record)
  }
  function visit(node, depth, role, included) {
    if (depth > 256 || !['text', 'folder', 'board', 'file'].includes(node?.kind)) throw new Error('Invalid project tree.')
    if (depth && node.role != null) throw new Error('A root section cannot occur inside another section.')
    if (node.includeInCompile != null && typeof node.includeInCompile !== 'boolean') throw new Error('Invalid inclusion flag.')
    const entry = {
      id: node.id, kind: node.kind, title: node.title, role, depth,
      included: included && (!depth || node.includeInCompile !== false), snapshots: []
    }
    register(entry, byID)
    items.push(entry)
    if (!Array.isArray(node.snapshots ?? []) || !Array.isArray(node.children ?? [])) throw new Error('Invalid children or checkpoints.')
    for (const snapshot of node.snapshots ?? []) {
      const saved = { id: snapshot?.id, title: snapshot?.title, date: snapshot?.date, wordCount: snapshot?.wordCount }
      register(saved, checkpoints)
      entry.snapshots.push(saved)
    }
    for (const child of node.children ?? []) visit(child, depth + 1, role, entry.included)
  }
  for (const root of raw.roots) {
    if (root?.kind !== 'folder' || !['draft', 'research', 'trash', 'boards'].includes(root.role) || roles.has(root.role)) {
      throw new Error('Invalid or duplicate root section.')
    }
    roles.add(root.role)
    visit(root, 0, root.role, true)
  }

  async function readBody(area, id) {
    const prefix = area + '/' + id.toLowerCase()
    const names = ['.rtf', '.rtfd/txt.rtf', '.rtfd'].map(suffix => prefix + suffix).filter(p => paths.has(p))
    if (!names.length) throw new Error('Missing text for ' + id + '. Check the local copy.')
    if (names.length > 1) throw new Error('Multiple files for ' + id + '. Check each copy separately.')
    if (names[0].endsWith('.rtfd')) throw new Error('Single-file RTFD is unsupported. Open it with a compatible editor.')
    return decode(await bytes(names[0]))
  }

  const title = cleanTitle(typeof raw.title === 'string' ? raw.title : '')
  async function extract({ format = 'text', item, checkpoint, includeExcluded = false, partial = false } = {}) {
    if (!['text', 'markdown'].includes(format)) throw new Error('Choose text or markdown.')
    if (item !== undefined && checkpoint !== undefined) throw new Error('Choose one item or checkpoint.')
    const md = format === 'markdown'
    const warnings = []
    const sections = []
    const headings = []
    let wordCount = 0
    let documents = 0
    let missing = 0
    function heading(value, level) {
      const label = cleanTitle(value)
      headings.push({ index: sections.length, level })
      sections.push(md ? '#'.repeat(Math.min(level, 6)) + ' ' + markdown(label) : label)
    }
    async function body(entry, area) {
      try {
        const result = await readBody(area, entry.id)
        for (const warning of result.warnings) warnings.push(entry.id + ': ' + warning)
        wordCount += countWords(result.text)
        documents++
        sections.push(md ? markdown(result.text) : result.text)
      } catch (error) {
        const message = cleanTitle(entry.title) + ': ' + error.message
        if (!partial) throw new Error(message, { cause: error })
        warnings.push(message)
        sections.push('[Missing text for ' + entry.id + ']')
        missing++
      }
    }
    if (checkpoint !== undefined) {
      const saved = checkpoints.get(checkpoint.toLowerCase())
      if (!saved) throw new Error('Unknown checkpoint ID.')
      heading(saved.title, 1)
      await body(saved, 'snapshots')
    } else {
      const root = item === undefined ? items.find(i => i.role === 'draft' && !i.depth) : byID.get(item.toLowerCase())
      if (!root || !['text', 'folder'].includes(root.kind)) throw new Error('Choose a text or folder ID.')
      heading(item === undefined ? title : root.title, 1)
      if (root.kind === 'text') await body(root, 'content')
      else {
        const start = items.indexOf(root)
        for (let i = start + 1; i < items.length && items[i].depth > root.depth; i++) {
          const entry = items[i]
          if ((!entry.included && !includeExcluded) || !['text', 'folder'].includes(entry.kind)) continue
          heading(entry.title, 1 + entry.depth - root.depth)
          if (entry.kind === 'text') await body(entry, 'content')
        }
      }
    }
    if (!documents) throw new Error('No readable documents in this selection. Check excluded items or choose a different item.')
    // Keep the exact same text in downloads and previews, including newlines.
    let offset = 0
    let next = 0
    for (const [index, section] of sections.entries()) {
      if (headings[next]?.index === index) {
        headings[next] = { start: offset, end: offset + section.length, level: headings[next].level }
        next++
      }
      offset += section.length + 2
    }
    return { text: sections.join('\n\n') + '\n', headings, documents, wordCount, missing, warnings }
  }
  return { title, version, items, extract }
}

if (typeof module !== 'undefined') module.exports = { openWryte, countWords }
