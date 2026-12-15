import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  SUMMARY_BEGIN, SUMMARY_END, applySummaryBlock, buildDocuments, parseSha256Sums,
} from './update-release-docs.mjs'

const script = fileURLToPath(new URL('./update-release-docs.mjs', import.meta.url))
const version = '0.2.3-alpha.4.20261205.47553306036001'
const zipName = `dshdesktop-${version}-windows-x64.zip`
const digest = '916791b1997b1aa50266059983ce5f6f329ee1cf5d8e0d5dca703bc56a61869d'
const record = {
  schemaVersion: 1,
  repository: 'https://github.com/deepseek-ai/deepseek-harness.git',
  commit: 'da0d9842537f4ce472691d53ad9467eaa5a0b0a8',
  productVersion: '0.2.3-alpha.4',
  version,
  appId: 'com.leexiexie.dshdesktop',
  unsigned: true,
  communityPatch: 'community-unsigned-no-policy-official-brand-v2',
  node: '24.22.3',
  pnpm: '11.28.5',
  builtAt: '2026-12-05T18:38:29.9907076Z',
  verification: 'Packaging smoke and build:check passed.',
}
const sums = `${digest}  ${zipName}\n${'a'.repeat(64)}  build-source.json\n`
const readme = `# Recipe\n\n${SUMMARY_BEGIN}\nold\n${SUMMARY_END}\n\nBody.\n`

function fixture({ recordValue = record, sumsValue = sums, readmeValue = readme } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'dsh-release-docs-'))
  const assets = join(root, 'release-assets', version)
  mkdirSync(assets, { recursive: true })
  writeFileSync(join(assets, 'SHA256SUMS'), sumsValue)
  writeFileSync(join(assets, 'build-source.json'), `${JSON.stringify(recordValue, null, 2)}\n`)
  writeFileSync(join(assets, zipName), 'zip bytes')
  writeFileSync(join(root, 'README.md'), readmeValue)
  writeFileSync(join(root, 'release-notes.md'), 'stale\n')
  return { root, assets, readmePath: join(root, 'README.md'), notesPath: join(root, 'release-notes.md') }
}

test('generates README summary and release notes, then is idempotent', () => {
  const { root, assets, readmePath, notesPath } = fixture()
  execFileSync(process.execPath, [script, '--assets', assets, '--readme', readmePath, '--notes', notesPath, '--repository', 'LeeXieXie/deepseek-harness'])
  const firstReadme = readFileSync(readmePath, 'utf8')
  const firstNotes = readFileSync(notesPath, 'utf8')
  assert.match(firstReadme, new RegExp(`v${version.replaceAll('.', '\\.')}`))
  assert.match(firstReadme, /9 字节|9 bytes|9,|9 字节/u)
  assert.match(firstReadme, new RegExp(digest))
  assert.match(firstNotes, /Unofficial, unsigned Windows x64/u)
  assert.match(firstNotes, /official client branding profile/u)
  assert.match(firstNotes, /legacy-coroutine deprecation gate/u)
  assert.match(firstNotes, /scoop update deepseek-harness/u)
  assert.match(firstNotes, /https:\/\/github\.com\/LeeXieXie\/deepseek-harness\/releases\/download\//u)
  assert.match(firstNotes, /scoop bucket add personal https:\/\/github\.com\/LeeXieXie\/scoop-personal/u)
  assert.doesNotMatch(firstReadme, /\nold\n/u)
  execFileSync(process.execPath, [script, '--assets', assets, '--readme', readmePath, '--notes', notesPath, '--repository', 'LeeXieXie/deepseek-harness', '--check'])
  assert.equal(readFileSync(readmePath, 'utf8'), firstReadme)
  assert.equal(readFileSync(notesPath, 'utf8'), firstNotes)
  assert.ok(root)
})

test('accepts the artifact root that holds one version directory', () => {
  const { root, notesPath, readmePath } = fixture()
  execFileSync(process.execPath, [
    script, '--assets', join(root, 'release-assets'), '--readme', readmePath,
    '--notes', notesPath, '--repository', 'LeeXieXie/deepseek-harness', '--zip-size', '9',
  ])
  assert.match(readFileSync(notesPath, 'utf8'), /9 bytes/u)
})

test('buildDocuments rejects a missing ZIP hash and missing or repeated markers', () => {
  const { root, assets, readmePath } = fixture({ sumsValue: `${'a'.repeat(64)}  other.zip\n` })
  assert.throws(() => buildDocuments({
    assets, repository: 'LeeXieXie/deepseek-harness', readme: readFileSync(readmePath, 'utf8'),
  }), /does not list the expected asset/u)
  const current = readFileSync(readmePath, 'utf8')
  assert.throws(() => applySummaryBlock(current.replace(SUMMARY_END, ''), 'x'), /release-summary:end/u)
  assert.throws(() => applySummaryBlock(`${current}${SUMMARY_BEGIN}\n${SUMMARY_END}\n`, 'x'), /exactly one/u)
  assert.ok(root)
})

test('rejects malformed or duplicate SHA256SUMS and unsigned=false', () => {
  assert.throws(() => parseSha256Sums('not a hash  file.zip\n'), /malformed/u)
  assert.throws(() => parseSha256Sums(`${'a'.repeat(64)}  same.zip\n${'b'.repeat(64)}  same.zip\n`), /twice/u)
  assert.throws(() => parseSha256Sums(`${'a'.repeat(64)}  ../escape.zip\n`), /unsafe/u)
  const { assets, readmePath } = fixture({ recordValue: { ...record, unsigned: false } })
  assert.throws(() => buildDocuments({
    assets, repository: 'LeeXieXie/deepseek-harness', readme: readFileSync(readmePath, 'utf8'),
  }), /unsigned/u)
})

test('--check fails closed on stale documents', () => {
  const { assets, readmePath, notesPath } = fixture()
  assert.throws(() => execFileSync(process.execPath, [
    script, '--assets', assets, '--readme', readmePath, '--notes', notesPath,
    '--repository', 'LeeXieXie/deepseek-harness', '--check',
  ], { stdio: 'pipe' }))
})

test('refuses a ZIP size that disagrees with the packaged asset', () => {
  const { assets, readmePath } = fixture()
  assert.throws(() => buildDocuments({
    assets, repository: 'LeeXieXie/deepseek-harness', readme: readFileSync(readmePath, 'utf8'), zipSize: 10,
  }), /disagrees/u)
})

test('describes the old local branding for a legacy patch record', () => {
  const { assets, readmePath } = fixture({ recordValue: { ...record, communityPatch: 'community-unsigned-no-policy-v1' } })
  const documents = buildDocuments({
    assets, repository: 'LeeXieXie/deepseek-harness', readme: readFileSync(readmePath, 'utf8'),
  })
  assert.match(documents.notes, /upstream local client branding profile/u)
  assert.doesNotMatch(documents.notes, /the official client branding profile/u)
  assert.doesNotMatch(documents.notes, /legacy-coroutine deprecation gate/u)
})

test('rejects a missing build record', () => {
  const { root, readmePath } = fixture()
  const assets = join(root, 'missing')
  mkdirSync(assets)
  writeFileSync(join(assets, 'SHA256SUMS'), sums)
  assert.throws(() => buildDocuments({
    assets, repository: 'LeeXieXie/deepseek-harness', readme: readFileSync(readmePath, 'utf8'),
  }), /build-source\.json/u)
  assert.ok(dirname(readmePath))
})
