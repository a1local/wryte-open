'use strict'

const view = id => document.getElementById(id)
let generation = 0
let selection
let download

async function readLocal(file) {
  if (file.size > 64 * 1024 * 1024) throw new Error('File exceeds 64 MiB.')
  return new Uint8Array(await file.arrayBuffer())
}

function clearPreview() {
  view('download').disabled = true
  view('preview').textContent = ''
  view('warnings').hidden = true
  view('warnings').textContent = ''
  view('stats').textContent = ''
  download = null
}

function reset() {
  generation++
  clearPreview()
  selection = null
  view('items').replaceChildren()
  view('error').hidden = view('desk').hidden = view('close').hidden = true
  view('start').hidden = false
  view('include').checked = false
  view('format').value = 'text'
  for (const id of ['book', 'selection', 'error']) view(id).textContent = ''
  for (const id of ['single', 'folder']) view(id).value = ''
}

async function preview(partial = false) {
  const current = ++generation
  clearPreview()
  const { load, button, title, folder } = selection
  const format = view('format').value
  view('selection').textContent = title
  view('items').querySelector('[aria-current]')?.removeAttribute('aria-current')
  button.setAttribute('aria-current', 'true')
  view('stats').textContent = 'Reading…'
  try {
    const result = await load({ format, includeExcluded: view('include').checked, partial })
    if (current !== generation) return
    view('stats').textContent = result.wordCount.toLocaleString('en-AU') + (result.wordCount === 1 ? ' word' : ' words')
    view('preview').classList.toggle('markdown', format === 'markdown')
    const fragment = document.createDocumentFragment()
    let start = 0
    for (const heading of result.headings ?? []) {
      fragment.append(result.text.slice(start, heading.start))
      const label = document.createElement('strong')
      label.className = heading.level === 1 ? 'title' : heading.level === 2 ? 'chapter' : 'scene'
      label.textContent = result.text.slice(heading.start, heading.end)
      fragment.append(label)
      start = heading.end
    }
    fragment.append(result.text.slice(start))
    view('preview').replaceChildren(fragment)
    if (result.warnings.length) {
      view('warnings').hidden = false
      view('warnings').textContent = (result.missing ? 'Incomplete copy. Missing sections are marked.\n' : '') + result.warnings.join('\n')
    }
    const ext = format === 'markdown' ? '.md' : '.txt'
    download = { text: result.text, name: (result.missing ? 'Partial' : 'Wryte') + ' - ' +
      title.replace(/[\\/:*?"<>|\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '_').slice(0, 90) + ext }
    view('download').disabled = false
  } catch (error) {
    if (current !== generation) return
    view('stats').textContent = 'No download prepared'
    view('warnings').hidden = false
    view('warnings').textContent = error.message
    if (folder && !partial) {
      const recover = document.createElement('button')
      recover.textContent = 'Recover available texts and mark gaps'
      recover.onclick = () => preview(true)
      view('warnings').append(document.createElement('br'), recover)
    }
  }
}

function addChoice(title, label, kind, load) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = kind
  button.textContent = label
  const choice = { title, button, load, folder: kind === 'folder' }
  button.onclick = () => {
    selection = choice
    preview()
  }
  view('items').append(button)
  return choice
}

async function openFiles(list, single) {
  reset()
  const current = generation
  try {
    view('format').hidden = view('include-label').hidden = single
    if (single) {
      const decoded = readRTF(await readLocal(list[0]))
      if (current !== generation) return
      view('book').textContent = 'Recovered text'
      selection = addChoice(list[0].name, list[0].name, 'text', () => ({ ...decoded, wordCount: countWords(decoded.text) }))
    } else {
      const files = list.map(file => {
        const name = file.webkitRelativePath.split('/').slice(1).join('/')
        return [name, () => readLocal(file)]
      })
      const project = await openWryte(files)
      if (current !== generation) return
      view('book').textContent = project.title
      selection = addChoice(project.title, 'Whole manuscript', 'folder', options => project.extract(options))
      for (const entry of project.items) {
        if (!entry.depth && entry.role === 'draft') continue
        if (!['folder', 'text'].includes(entry.kind) || entry.role === 'boards') continue
        const indent = '\u2003'.repeat(Math.min(4, Math.max(0, entry.depth - (entry.role === 'draft' ? 1 : 0))))
        const title = cleanTitle(entry.title)
        const label = indent + title + (entry.included ? '' : ' (excluded)')
        addChoice(title, label, entry.kind, options => project.extract({ ...options, item: entry.id }))
        for (const saved of entry.snapshots) {
          const name = cleanTitle(saved.title)
          addChoice(name, indent + '↳ Checkpoint · ' + name, 'snapshot',
            options => project.extract({ ...options, checkpoint: saved.id }))
        }
      }
    }
    view('desk').hidden = view('close').hidden = false
    view('start').hidden = true
    preview()
    selection.button.focus({ preventScroll: true })
  } catch (error) {
    if (current !== generation) return
    view('error').hidden = false
    view('error').textContent = error.message
  }
}

for (const [button, id] of [['choose', 'folder'], ['recover', 'single']]) {
  view(button).onclick = () => view(id).click()
  view(id).onchange = event => {
    const list = Array.from(event.target.files)
    if (list.length) openFiles(list, id === 'single')
  }
}
view('format').onchange = view('include').onchange = () => preview()
view('close').onclick = () => { reset(); view('choose').focus() }
view('download').onclick = () => {
  if (!download) return
  const link = document.createElement('a')
  link.download = download.name
  link.href = URL.createObjectURL(new Blob([download.text], { type: 'text/plain;charset=utf-8' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
reset()
