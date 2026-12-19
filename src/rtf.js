'use strict'

// A text-only adaptation of Wryte's RTF reader. No rendering, embedded
// resources, field instructions, attachments or links are executed.
function readRTF(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('Expected RTF bytes.')
  const parts = []
  for (let i = 0; i < bytes.length; i += 8192) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 8192)))
  }
  const source = parts.join('')
  if (!/^\{\\rtf1(?!\d)/.test(source)) throw new Error('Expected an RTF document.')
  const hidden = new Set([
    'fonttbl', 'colortbl', 'expandedcolortbl', 'stylesheet', 'info', 'listtable',
    'listoverridetable', 'object', 'header', 'footer', 'headerl', 'headerr',
    'footerl', 'footerr', 'themedata', 'colorschememapping', 'latentstyles',
    'datastore', 'rsidtbl', 'generator', 'xmlnstbl', 'mmathPr', 'pgdsctbl',
    'revtbl', 'filetbl', 'fldinst', 'fldtype', 'bkmkstart', 'bkmkend',
    'shppict', 'nonshppict', 'annotation', 'listtext', 'pntext', 'deleted'
  ])
  const symbols = {
    emdash: '—', endash: '–', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”',
    bullet: '•', emspace: '\u2003', enspace: '\u2002', qmspace: '\u2005',
    zwj: '\u200d', zwnj: '\u200c', line: '\n', par: '\n', tab: '\t',
    row: '\n', cell: '\t', page: '\n', section: '\n'
  }
  const warnings = new Set()
  const output = []
  const stack = []
  let state = { skip: false, uc: 1, decoder: new TextDecoder('windows-1252') }
  let fallback = 0
  let attachment = false
  const pending = new Uint8Array(8192)
  let used = 0
  let streaming = false

  function emit(text) {
    if (state.skip || !text) return
    if (attachment) {
      // Apple follows a NeXTGraphic group with a single marker.
      attachment = false
      if (text.startsWith('\u00ac') || text.startsWith('\ufffc')) text = text.slice(1)
    }
    output.push(text)
  }

  function flush(stream = false) {
    if (!used && !streaming) return
    const text = state.decoder.decode(pending.subarray(0, used), { stream })
    if (text.includes('\ufffd')) warnings.add('An encoded character could not be read.')
    emit(text)
    used = 0
    streaming = stream
  }

  function byte(value) {
    if (state.skip) return
    pending[used++] = value
    if (used === pending.length) flush(true)
  }

  function control(word, n) {
    if (state.skip) return
    if (hidden.has(word)) state.skip = true
    else if (word === 'NeXTGraphic' || word === 'pict') {
      emit('[Attachment]')
      attachment = word === 'NeXTGraphic'
      state.skip = true
      warnings.add('Pictures and attachments are represented by placeholders.')
    } else if (word === 'footnote') {
      state.skip = true
      warnings.add('Embedded RTF footnotes are omitted.')
    } else if (word === 'trowd') {
      warnings.add('Table layout is reduced to tabs and lines.')
    } else if (word === 'ansicpg' || word === 'mac') {
      const labels = { 932: 'shift_jis', 936: 'gbk', 949: 'euc-kr', 950: 'big5', 10000: 'macintosh', 65001: 'utf-8' }
      try {
        state.decoder = new TextDecoder(word === 'mac' ? 'macintosh' : labels[n] || 'windows-' + n)
      } catch {
        throw new Error('Unsupported RTF code page.')
      }
    } else if (word === 'uc') {
      if (n === null || n < 0 || n > 255) throw new Error('Invalid RTF fallback length.')
      state.uc = n
    } else if (word === 'u') {
      if (n === null || n < -32768 || n > 65535) throw new Error('Invalid Unicode escape.')
      emit(String.fromCharCode(n))
      fallback = state.uc
    } else if (Object.hasOwn(symbols, word)) emit(symbols[word])
  }

  // Keep the input byte offsets intact, including across \bin payloads.
  const command = /([A-Za-z]+)(-?\d+)? ?/y
  for (let i = 0; i < source.length;) {
    const char = source[i++]
    if (char === '\n' || char === '\r') continue
    if (char === '{' || char === '}') {
      flush()
      fallback = 0
      if (char === '{') {
        if (stack.length >= 512) throw new Error('Too many nested RTF groups.')
        stack.push(state)
        state = { ...state }
      } else {
        state = stack.pop()
        if (!state) throw new Error('Unexpected end of an RTF group.')
        if (!stack.length && source.slice(i).trim()) throw new Error('Unexpected data after RTF.')
      }
      continue
    }
    if (char !== '\\') {
      if (fallback) { fallback--; continue }
      byte(char.charCodeAt(0))
      continue
    }
    const next = source[i]
    if (next === "'") {
      const hex = source.slice(i + 1, i + 3)
      if (!/^[\da-f]{2}$/i.test(hex)) throw new Error('Invalid RTF byte.')
      i += 3
      if (fallback) fallback--
      else byte(parseInt(hex, 16))
      continue
    }
    flush()
    command.lastIndex = i
    const match = command.exec(source)
    if (match) {
      i = command.lastIndex
      const n = match[2] === undefined ? null : Number(match[2])
      if (match[1] === 'bin') {
        if (n === null || n < 0 || n > source.length - i) throw new Error('Invalid binary payload.')
        i += n
      }
      if (fallback) fallback--
      else control(match[1], n)
      continue
    }
    i++
    if (fallback) { fallback--; continue }
    if (next === '*') state.skip = true
    else if (next === '\n' || next === '\r') emit('\n')
    else if (next === '\\' || next === '{' || next === '}' || next === '\t') emit(next)
    else if (next === '~') emit('\u00a0')
    else if (next === '-') emit('\u00ad')
    else if (next === '_') emit('\u2011')
  }
  if (stack.length) throw new Error('Incomplete RTF. A closing brace is missing.')
  const text = output.join('')
  if (/[\ud800-\udfff]/u.test(text)) throw new Error('Incomplete Unicode character.')
  return { text, warnings: [...warnings] }
}

if (typeof module !== 'undefined') module.exports = { readRTF }
