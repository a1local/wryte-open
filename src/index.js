'use strict'

const fs = require('node:fs/promises')
const path = require('node:path')
const { openWryte, countWords } = require('./project')
const { readRTF } = require('./rtf')

async function check(file, directory) {
  const stat = await fs.lstat(file)
  if (stat.isSymbolicLink()) throw new Error('Refusing a symbolic link: ' + file)
  if (directory ? !stat.isDirectory() : !stat.isFile()) throw new Error('Unexpected file type: ' + file)
  if (!directory && stat.size > 64 * 1024 * 1024) throw new Error('File exceeds 64 MiB: ' + file)
}

async function readProject(input) {
  const root = path.resolve(input)
  await check(root, true)
  const files = new Map()
  // Use names from the directory, never path components from project.json.
  function add(parts) {
    files.set(parts.join('/'), async () => {
      let current = root
      for (const part of parts.slice(0, -1)) {
        current = path.join(current, part)
        await check(current, true)
      }
      const file = path.join(current, parts.at(-1))
      await check(file, false)
      return fs.readFile(file)
    })
  }
  const entries = await fs.readdir(root)
  for (const area of entries) {
    if (/^project\.json$/i.test(area)) { add([area]); continue }
    if (!/^(Content|Snapshots)$/i.test(area)) continue
    const directory = path.join(root, area)
    await check(directory, true)
    for (const name of await fs.readdir(directory, { withFileTypes: true })) {
      if (!/^[\da-f-]+\.rtfd?$/i.test(name.name)) continue
      if (!name.isDirectory() || !/\.rtfd$/i.test(name.name)) { add([area, name.name]); continue }
      const folder = path.join(directory, name.name)
      await check(folder, true)
      for (const child of await fs.readdir(folder)) {
        if (/^TXT\.rtf$/i.test(child)) add([area, name.name, child])
      }
    }
  }
  return openWryte(files)
}

async function recoverText(file) {
  await check(file, false)
  return readRTF(await fs.readFile(file))
}

module.exports = { readProject, recoverText, readRTF, countWords }
