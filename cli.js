#!/usr/bin/env node
'use strict'

const { parseArgs } = require('node:util')
const fs = require('node:fs/promises')
const path = require('node:path')
const { readProject, recoverText } = require('./src')

const help = `Wryte Open

  node cli.js list PROJECT [--json]
  node cli.js extract PROJECT [--item UUID | --checkpoint UUID]
      [--include-excluded] [--partial] [--format text|markdown] [--output FILE]
  node cli.js recover FILE.rtf [--output FILE]

Choose a .wryte directory or an individual RTF file. By default extract reads
the included manuscript in order. Only an explicit selection reads other
sections. --partial marks gaps and returns status 2. Output defaults to
standard output. A named output must be a new file outside the project.
`
function safeConsole(text) {
  return text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '')
}

async function save(file, input, isProject, text) {
  if (file === undefined) {
    process.stdout.write(process.stdout.isTTY ? safeConsole(text) : text)
    return
  }
  const parent = await fs.realpath(path.dirname(path.resolve(file)))
  const root = await fs.realpath(isProject ? input : path.dirname(input))
  for (let dir = parent; ; dir = path.dirname(dir)) {
    if ((isProject && dir === root) || /\.(wryte|quire|rtfd)$/i.test(dir)) {
      throw new Error('Choose an output file outside the project.')
    }
    if (path.dirname(dir) === dir) break
  }
  await fs.writeFile(path.join(parent, path.basename(file)), text, { flag: 'wx', mode: 0o600 })
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' }, json: { type: 'boolean' },
      item: { type: 'string' }, checkpoint: { type: 'string' },
      'include-excluded': { type: 'boolean' }, partial: { type: 'boolean' },
      format: { type: 'string' }, output: { type: 'string', short: 'o' }
    }
  })
  if (values.help || !process.argv.slice(2).length) return console.log(help)
  const [command, input] = positionals
  if (positionals.length !== 2 || !['list', 'extract', 'recover'].includes(command)) throw new Error(help)
  const allowed = {
    list: ['json'], recover: ['output'],
    extract: ['item', 'checkpoint', 'include-excluded', 'partial', 'format', 'output']
  }
  for (const key of Object.keys(values)) {
    if (!allowed[command].includes(key)) throw new Error('Unexpected option for ' + command + ': --' + key)
  }
  const project = command === 'recover' ? null : await readProject(input)
  if (command === 'list') {
    if (values.json) return console.log(JSON.stringify(project, null, 2))
    console.log(project.title + ' (format ' + project.version + ')')
    for (const entry of project.items) {
      const indent = '  '.repeat(entry.depth)
      const label = entry.depth ? entry.kind : entry.role
      const excluded = entry.included ? '' : ' [excluded]'
      console.log(indent + label + ' ' + entry.id + '  ' + safeConsole(entry.title).replaceAll('\n', ' ') + excluded)
      for (const snapshot of entry.snapshots) {
        console.log(indent + '  checkpoint ' + snapshot.id + '  ' + safeConsole(snapshot.title).replaceAll('\n', ' '))
      }
    }
    return
  }
  const result = project
    ? await project.extract({ ...values, includeExcluded: values['include-excluded'] })
    : await recoverText(input)
  for (const message of result.warnings) console.error('Warning: ' + safeConsole(message))
  await save(values.output, input, !!project, result.text)
  if (result.missing) process.exitCode = 2
}

main().catch(error => {
  console.error('Wryte Open: ' + safeConsole(error.message))
  process.exitCode = 1
})
