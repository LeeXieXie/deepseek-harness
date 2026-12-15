import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

export const SUMMARY_BEGIN = '<!-- release-summary:begin -->'
export const SUMMARY_END = '<!-- release-summary:end -->'

const SHA256_LINE = /^([0-9a-f]{64}) [ *](.+)$/iu
const COMMIT = /^[0-9a-f]{40}$/u
const SAFE_ASSET = /^[A-Za-z0-9][A-Za-z0-9._+-]*$/u

/**
 * Parse a `sha256sum` list into asset name to lowercase digest.
 * @param text - contents of SHA256SUMS.
 * @returns one digest per listed file.
 * @throws If any line is malformed, a name is unsafe, or a name repeats.
 */
export function parseSha256Sums(text) {
  const sums = new Map()
  for (const line of text.split(/\r?\n/u)) {
    if (line.trim() === '') continue
    const match = SHA256_LINE.exec(line)
    if (match === null) throw new Error(`SHA256SUMS has a malformed line: ${JSON.stringify(line)}`)
    const [, digest, name] = match
    if (!SAFE_ASSET.test(name)) throw new Error(`SHA256SUMS names an unsafe asset: ${JSON.stringify(name)}`)
    if (sums.has(name)) throw new Error(`SHA256SUMS lists ${name} twice`)
    sums.set(name, digest.toLowerCase())
  }
  if (sums.size === 0) throw new Error('SHA256SUMS lists no files')
  return sums
}

/**
 * Validate the build record and reduce it to the fields the documentation needs.
 * @param text - contents of build-source.json.
 * @returns the release identity and build environment.
 * @throws If a field is missing, malformed, or the build is not an unsigned community build.
 */
export function readBuildSource(text) {
  let value
  try { value = JSON.parse(text) } catch (error) { throw new Error(`build-source.json is not valid JSON: ${error.message}`) }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('build-source.json is not an object')
  const string = (name) => {
    const field = value[name]
    if (typeof field !== 'string' || field.trim() === '') throw new Error(`build-source.json lacks ${name}`)
    return field
  }
  const commit = string('commit')
  if (!COMMIT.test(commit)) throw new Error(`build-source.json has an invalid commit: ${JSON.stringify(commit)}`)
  if (value.unsigned !== true) throw new Error('build-source.json does not describe an unsigned build; refusing to publish documentation for it')
  const builtAt = new Date(string('builtAt'))
  if (Number.isNaN(builtAt.getTime())) throw new Error('build-source.json has an invalid builtAt timestamp')
  return {
    repository: string('repository'),
    commit,
    productVersion: string('productVersion'),
    version: string('version'),
    appId: string('appId'),
    communityPatch: string('communityPatch'),
    node: typeof value.node === 'string' ? value.node : 'unknown',
    pnpm: typeof value.pnpm === 'string' ? value.pnpm : 'unknown',
    verification: typeof value.verification === 'string' ? value.verification : 'Not recorded.',
    builtAt,
  }
}

/**
 * Resolve the Windows ZIP described by the record and prove its digest is published.
 * @param sums - parsed SHA256SUMS.
 * @param version - community version that the ZIP name embeds.
 * @returns asset name and digest.
 */
export function resolveZip(sums, version) {
  const expected = `dshdesktop-${version}-windows-x64.zip`
  const digest = sums.get(expected)
  if (digest === undefined) throw new Error(`SHA256SUMS does not list the expected asset ${expected}`)
  return { name: expected, sha256: digest }
}

/** Format a byte count with thousands separators. */
export function formatBytes(bytes) {
  return Number(bytes).toLocaleString('en-US')
}

/** Format a build timestamp as UTC to the minute. */
export function formatBuiltAt(date) {
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

/**
 * Render the marked README section.
 * @param input - release identity, ZIP facts, and release URL.
 * @returns the block body without markers.
 */
export function renderSummary({ record, zip, size, url }) {
  const readableSize = size === undefined ? '见 release-notes.md' : `${formatBytes(size)} 字节`
  return [
    `最近发布 [\`v${record.version}\`](${url})（${formatBuiltAt(record.builtAt)}）· 未签名、非官方社区构建 · ZIP ${readableSize}`,
    '',
    '| 项目 | 值 |',
    '| --- | --- |',
    `| 社区版本 | \`v${record.version}\` |`,
    `| 上游源码 | [\`${record.commit}\`](https://github.com/deepseek-ai/deepseek-harness/commit/${record.commit})（\`${record.productVersion}\`） |`,
    `| 构建时间 | \`${record.builtAt.toISOString()}\` |`,
    `| Windows x64 ZIP | \`${zip.name}\`，${readableSize} |`,
    `| ZIP SHA256 | \`${zip.sha256}\` |`,
    `| 社区补丁 | \`${record.communityPatch}\` |`,
    '| 分发性质 | 未签名社区构建，非 DeepSeek 官方发行；应用内无自动更新，更新由 Scoop 管理 |',
    '',
    '此区域由 `scripts/update-release-docs.mjs` 在每次发布后自动生成，请勿手工编辑；完整说明见 [release-notes.md](release-notes.md)。',
  ].join('\n')
}

/**
 * Replace the generated block in a README.
 * @param readme - current README text.
 * @param body - rendered block body.
 * @returns README text with exactly one regenerated block.
 * @throws If either marker is missing or repeated.
 */
export function applySummaryBlock(readme, body) {
  const starts = readme.split(SUMMARY_BEGIN).length - 1
  const ends = readme.split(SUMMARY_END).length - 1
  if (starts !== 1) throw new Error(`README must contain exactly one ${SUMMARY_BEGIN} marker, found ${String(starts)}`)
  if (ends !== 1) throw new Error(`README must contain exactly one ${SUMMARY_END} marker, found ${String(ends)}`)
  const start = readme.indexOf(SUMMARY_BEGIN) + SUMMARY_BEGIN.length
  const end = readme.indexOf(SUMMARY_END)
  if (end < start) throw new Error('README summary markers are out of order')
  return `${readme.slice(0, start)}\n${body}\n${readme.slice(end)}`
}

/**
 * Render the release page body.
 * @param input - release identity, ZIP facts, and release URL.
 * @returns Markdown for `gh release create --notes-file`.
 */
export function renderNotes({ record, zip, size, url, repository, bucket }) {
  const readableSize = size === undefined ? 'see SHA256SUMS' : `${formatBytes(size)} bytes`
  const branding = record.communityPatch.includes('official-brand')
    ? 'the official client branding profile'
    : 'the upstream local client branding profile'
  const coroutineCompatibility = record.communityPatch === 'community-unsigned-no-policy-official-brand-v2'
    ? ' It also passes Visual Studio 2026’s legacy-coroutine deprecation gate for the C++17 app-cast helper without changing its runtime behavior.'
    : ''
  return `# DeepSeek Harness ${record.version}

Unofficial, unsigned Windows x64 portable community build of DeepSeek Harness Desktop.
Not an official DeepSeek distribution. No signing certificate or official update service is used.
This Release is marked latest only so Scoop can find it; the code may still be an upstream
release candidate.

## Build provenance

| Field | Value |
| --- | --- |
| Community version | \`${record.version}\` |
| Upstream repository | \`${record.repository}\` |
| Upstream commit | \`${record.commit}\` |
| Upstream product version | \`${record.productVersion}\` |
| Built at | \`${record.builtAt.toISOString()}\` |
| Node / pnpm | \`${record.node}\` / \`${record.pnpm}\` |
| Community patch | \`${record.communityPatch}\` |
| App ID | \`${record.appId}\` |

The patch makes unsigned packaging skip the upstream mandatory update-policy metadata and build
${branding}.${coroutineCompatibility} Authentication, sandbox, runtime inventory, artifact hashing and packaging smoke
checks are unchanged, and the binary stays unsigned and community-built.

## Download

| Asset | Size | SHA256 |
| --- | --- | --- |
| \`${zip.name}\` | ${readableSize} | \`${zip.sha256}\` |

Download: https://github.com/${repository}/releases/download/v${record.version}/${zip.name}

## Verify

\`\`\`powershell
Get-FileHash .\\${zip.name} -Algorithm SHA256
\`\`\`

\`\`\`sh
sha256sum --check --strict SHA256SUMS
\`\`\`

## Install and update

\`\`\`powershell
scoop bucket add personal ${bucket}
scoop install personal/deepseek-harness
scoop update deepseek-harness
\`\`\`

The manifest tracks \`/releases/latest\` and matches the full tag, so the RC suffix and community
build number are preserved. Every version is unique; assets are never re-compressed.

## Validation and limits

${record.verification}

- Automated packaging integrity, runtime/ASAR/payload/Host smoke and \`build:check\` only.
- No GUI, account, model-session or Computer Use qualification is claimed.
- Unsigned binaries may trigger SmartScreen. Do not disable security protection.
- Bundled Node/Python runtime; no separate \`dsh\` CLI is installed or registered.
- User data stays in the upstream default locations. Do not run this build concurrently with an
  official installation sharing the same configuration.

See \`build-source.json\`, \`SHA256SUMS\`, \`LICENSE\` and \`THIRD_PARTY_NOTICES\` in this Release for
provenance and retained upstream licensing.
`
}

/**
 * Locate the directory that holds SHA256SUMS, descending into a single versioned subdirectory.
 * @param directory - artifact root or the directory holding one version directory.
 * @returns absolute path to the asset directory.
 */
export function resolveAssetDirectory(directory) {
  const root = resolve(directory)
  if (existsSync(join(root, 'SHA256SUMS'))) return root
  const children = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory())
  const candidates = children.filter(entry => existsSync(join(root, entry.name, 'SHA256SUMS')))
  if (candidates.length !== 1) throw new Error(`${root} must contain SHA256SUMS or exactly one version directory holding it`)
  return join(root, candidates[0].name)
}

/**
 * Build the generated documents from an asset directory.
 * @param options - asset directory, repository, optional ZIP size, and the current README.
 * @returns regenerated README and release notes.
 */
export function buildDocuments({ assets, repository, readme, zipSize }) {
  const directory = resolveAssetDirectory(assets)
  const sums = parseSha256Sums(readFileSync(join(directory, 'SHA256SUMS'), 'utf8'))
  const record = readBuildSource(readFileSync(join(directory, 'build-source.json'), 'utf8'))
  const zip = resolveZip(sums, record.version)
  const measured = existsSync(join(directory, zip.name)) ? statSync(join(directory, zip.name)).size : undefined
  if (zipSize !== undefined && measured !== undefined && zipSize !== measured) {
    throw new Error(`--zip-size ${String(zipSize)} disagrees with the packaged asset size ${String(measured)}`)
  }
  const size = measured ?? zipSize
  const url = `https://github.com/${repository}/releases/tag/v${record.version}`
  const bucket = `https://github.com/${repository.split('/')[0]}/scoop-personal`
  return {
    record,
    readme: applySummaryBlock(readme, renderSummary({ record, zip, size, url })),
    notes: renderNotes({ record, zip, size, url, repository, bucket }),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({
      options: {
        assets: { type: 'string', default: 'release-assets' },
        readme: { type: 'string', default: 'README.md' },
        notes: { type: 'string', default: 'release-notes.md' },
        repository: { type: 'string' },
        'zip-size': { type: 'string' },
        check: { type: 'boolean', default: false },
      },
      allowPositionals: false,
    })
    const repository = values.repository ?? process.env.GITHUB_REPOSITORY
    if (repository === undefined || !/^[\w.-]+\/[\w.-]+$/u.test(repository)) {
      throw new Error('Pass --repository owner/name (or set GITHUB_REPOSITORY)')
    }
    let zipSize
    if (values['zip-size'] !== undefined) {
      if (!/^\d+$/u.test(values['zip-size'])) throw new Error('--zip-size must be a byte count')
      zipSize = Number(values['zip-size'])
      if (!Number.isSafeInteger(zipSize)) throw new Error('--zip-size is out of range')
    }
    const readmePath = resolve(values.readme)
    const notesPath = resolve(values.notes)
    const documents = buildDocuments({
      assets: values.assets,
      repository,
      readme: readFileSync(readmePath, 'utf8'),
      zipSize,
    })
    const stale = []
    if (!existsSync(notesPath) || readFileSync(notesPath, 'utf8') !== documents.notes) stale.push(notesPath)
    if (readFileSync(readmePath, 'utf8') !== documents.readme) stale.push(readmePath)
    if (values.check) {
      if (stale.length > 0) {
        console.error(`Release documentation is stale: ${stale.join(', ')}. Run without --check to regenerate.`)
        process.exitCode = 1
      } else {
        console.log(`Release documentation matches ${documents.record.version}.`)
      }
    } else {
      writeFileSync(readmePath, documents.readme)
      writeFileSync(notesPath, documents.notes)
      console.log(`Wrote ${readmePath} and ${notesPath} for ${documents.record.version}.`)
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
