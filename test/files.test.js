'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { mkdtemp, cp, rm, readFile, writeFile, symlink, rename, readdir } = require('node:fs/promises')
const { readProject } = require('..')

const sample = join(__dirname, '../examples/The Crossing.wryte')
const scene = '023C922E-E799-4A11-91AA-000000000003'
const checkpoint = '023C922E-E799-4A11-91AA-000000000007'
function run(...args) {
  return spawnSync(process.execPath, [join(__dirname, '../cli.js'), ...args], { encoding: 'utf8' })
}

async function copy(t) {
  const dir = await mkdtemp(join(tmpdir(), 'wryte-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const root = join(dir, 'Copy.wryte')
  await cp(sample, root, { recursive: true })
  return { dir, root, file: join(root, 'Content', scene + '.rtf') }
}

async function contents(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true })
  return Promise.all(entries.filter(e => e.isFile()).map(async e => {
    const name = join(e.parentPath, e.name)
    return [name, await readFile(name)]
  }))
}

test('CLI lists JSON and extracts without changing any package bytes', async t => {
  const { root, dir } = await copy(t)
  const original = await contents(root)
  const list = run('list', root, '--json')
  assert.equal(list.status, 0)
  assert.equal(JSON.parse(list.stdout).items[2].snapshots[0].id, checkpoint)
  const output = join(dir, 'copy.md')
  assert.equal(run('extract', root, '--output', output, '--format', 'markdown').status, 0)
  assert.equal(await readFile(output, 'utf8'), (await (await readProject(root)).extract({ format: 'markdown' })).text)
  assert.equal(run('extract', root, '--checkpoint', checkpoint).stdout, 'First pass\n\nThe ferry left at five.\n')
  assert.deepEqual(await contents(root), original)
})

test('output is exclusive and stays outside the package', async t => {
  const { root, dir, file } = await copy(t)
  const output = join(dir, 'existing')
  await writeFile(output, 'keep me')
  assert.equal(run('extract', root, '-o', output).status, 1)
  assert.equal(await readFile(output, 'utf8'), 'keep me')
  assert.match(run('extract', root, '-o', join(root, 'bad')).stderr, /outside/)
  assert.match(run('recover', file, '-o', join(root, 'bad')).stderr, /outside/)
  assert.equal(run('extract', root, '--item', scene, '--checkpoint', checkpoint).status, 1)
  assert.equal(run('list', root, '--partial').status, 1)
})

test('missing scenes fail closed and require an explicit partial export', async t => {
  const { root, file } = await copy(t)
  await rm(file)
  const result = run('extract', root)
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.match(result.stderr, /Missing text/)
  const partial = run('extract', root, '--partial')
  assert.equal(partial.status, 2)
  assert.match(partial.stderr, /Missing text/)
  assert.match(partial.stdout, /\[Missing text for /)
  assert.match(partial.stdout, /café/)
  assert.doesNotMatch(partial.stdout, /five/)
})

test('no silent choice between duplicate representations of a scene', async t => {
  const { root, file } = await copy(t)
  await writeFile(file + 'd', 'different')
  const p = await readProject(root)
  await assert.rejects(p.extract(), /Multiple files/)
  await rm(file)
  await assert.rejects((await readProject(root)).extract(), /Single-file RTFD/)
})

test('single-file recovery works even with a damaged index', async t => {
  const { root, file } = await copy(t)
  await writeFile(join(root, 'project.json'), '{')
  assert.equal(run('extract', root).status, 1)
  assert.equal(run('recover', file).stdout, 'The ferry left at six.\nMira held her ticket.')
})

test('links inside the project and output aliases are refused', { skip: process.platform === 'win32' }, async t => {
  const { root, dir, file } = await copy(t)
  const outside = join(dir, 'outside.rtf')
  await rename(file, outside)
  await symlink(outside, file)
  const p = await readProject(root)
  await assert.rejects(p.extract(), /symbolic link/)
  await rm(file)
  await rename(outside, file)
  const alias = join(dir, 'alias')
  await symlink(root, alias)
  assert.match(run('extract', root, '--output', join(alias, 'bad')).stderr, /outside/)
  await rename(join(root, 'Content'), join(dir, 'saved'))
  await symlink(join(dir, 'saved'), join(root, 'Content'))
  await assert.rejects(readProject(root), /symbolic link/)
})
