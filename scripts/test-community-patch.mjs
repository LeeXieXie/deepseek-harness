import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./apply-community-patch.mjs', import.meta.url))
const root = mkdtempSync(join(tmpdir(), 'dsh-community-patch-'))
const files = new Map([
  ['apps/desktop/scripts/electron-builder-config.mjs', []],
  ['apps/desktop/scripts/desktop-package-environment.mjs', []],
  ['apps/desktop/scripts/package-target.ts', []],
  ['apps/desktop/scripts/pack-local-packages.ts', []],
  ['apps/desktop/tests/package-target-stages.spec.ts', []],
  ['apps/desktop/tests/pack-local-packages.spec.ts', []],
  ['packages/computer-use/app-cast/native/build.mjs', []],
])
files.get('apps/desktop/scripts/electron-builder-config.mjs').push(
    'const policy = !packagesWindows && unsigned ? undefined : resolveDesktopPolicyEnvironment(env)')
files.get('apps/desktop/scripts/desktop-package-environment.mjs').push(
    "if (target.platform !== 'darwin' || !options.unsigned) resolveDesktopPolicyEnvironment(environment)")
files.get('apps/desktop/scripts/package-target.ts').push(
    "await execute(invocation.unsigned ? ['run', 'build', '--profile', 'local'] : ['run', 'build:official'], buildEnv, REPOSITORY_ROOT)")
files.get('apps/desktop/scripts/pack-local-packages.ts').push(
    "const environment = resolveClientBuildEnvironment(repositoryClientBuildEnvironment(root), 'local')")
files.get('apps/desktop/tests/package-target-stages.spec.ts').push(`it('builds', async () => {
    expect(stages.filter(stage => stage.startsWith('run build'))).toEqual([
      mode === '--unsigned' ? 'run build --profile local' : 'run build:official', native,
    ])
})
it('records', async () => {
  expect(stages[0]).toBe(mode === '--unsigned' ? 'run build --profile local' : 'run build:official')
})
it('brands', async () => {
    expect(build).toBe(unsigned ? 'run build --profile local' : 'run build:official')
})
it.each([
  ['mac-arm64', 'run build --profile local'],
  ['win-x64', 'run build --profile local'],
  ['mac-arm64', 'run build:native --arch arm64'],
] as const)('stops', async () => {})`)
files.get('apps/desktop/tests/pack-local-packages.spec.ts').push(`const root = mkdtempSync(join(tmpdir(), 'dsh-local-desktop-pack-'))
function fixture(profile: 'local' | 'official' = 'local'): string {
it('packs local client artifacts without a release publication record', async () => {
it.each(['official', 'stale', 'missing'] as const)('rejects %s client artifacts before replacing local packages', async (kind) => {
  const root = fixture(kind === 'official' ? 'official' : 'local')
  expect(result.output).toMatch(kind === 'official' ? /DSH_CLIENT_BUILD_PROFILE/ : kind === 'stale' ? /artifacts differ/ : /client build record/)
it('rejects local client artifacts in the release packing command', async () => {
  const root = fixture()`)
files.get('packages/computer-use/app-cast/native/build.mjs').push(
    "    '/nologo', '/std:c++17', '/EHsc', '/MD', '/O2', '/utf-8', '/D_WIN32_WINNT=0x0A00',")

function writeFixture(directory, policy) {
  for (const [name, lines] of files) {
    const path = join(directory, name)
    mkdirSync(dirname(path), { recursive: true })
    const content = name === 'apps/desktop/scripts/electron-builder-config.mjs' ? [policy] : lines
    writeFileSync(path, content.join('\n') + '\n')
  }
}

writeFixture(root, 'const policy = !packagesWindows && unsigned ? undefined : resolveDesktopPolicyEnvironment(env)')
execFileSync(process.execPath, [script, root, '--check'])
assert.equal(readFileSync(join(root, [...files.keys()][0]), 'utf8'), files.get('apps/desktop/scripts/electron-builder-config.mjs')[0] + '\n')
assert.equal(readFileSync(join(root, 'packages/computer-use/app-cast/native/build.mjs'), 'utf8'),
  files.get('packages/computer-use/app-cast/native/build.mjs')[0] + '\n')
execFileSync(process.execPath, [script, root])
assert.match(readFileSync(join(root, 'apps/desktop/scripts/electron-builder-config.mjs'), 'utf8'), /const policy = unsigned \? undefined : resolveDesktopPolicyEnvironment\(env\)/)
assert.match(readFileSync(join(root, 'apps/desktop/scripts/desktop-package-environment.mjs'), 'utf8'), /if \(!options.unsigned\) resolveDesktopPolicyEnvironment\(environment\)/)
assert.match(readFileSync(join(root, 'apps/desktop/scripts/package-target.ts'), 'utf8'), /'build', '--profile', 'official'/)
assert.match(readFileSync(join(root, 'apps/desktop/scripts/pack-local-packages.ts'), 'utf8'), /repositoryClientBuildEnvironment\(root\), 'official'\)/)
const stages = readFileSync(join(root, 'apps/desktop/tests/package-target-stages.spec.ts'), 'utf8')
assert.match(stages, /mode === '--unsigned' \? 'run build --profile official' : 'run build:official', native,/u)
assert.match(stages, /expect\(stages\[0\]\)\.toBe\(mode === '--unsigned' \? 'run build --profile official' : 'run build:official'\)/u)
assert.match(stages, /expect\(build\)\.toBe\(unsigned \? 'run build --profile official' : 'run build:official'\)/u)
assert.match(stages, /\['mac-arm64', 'run build --profile official'\],\n  \['win-x64', 'run build --profile official'\],/u)
assert.doesNotMatch(stages, /run build --profile local/u)
assert.doesNotMatch(stages, /toEqual\(\['run build:official', native\]\)/u)
const packer = readFileSync(join(root, 'apps/desktop/tests/pack-local-packages.spec.ts'), 'utf8')
assert.match(packer, /dsh-desktop-pack-/u)
assert.match(packer, /fixture\(profile: 'local' \| 'official' = 'official'\)/u)
assert.match(packer, /it\.each\(\['local', 'stale', 'missing'\]/u)
assert.match(packer, /fixture\('local'\)/u)
assert.match(readFileSync(join(root, 'packages/computer-use/app-cast/native/build.mjs'), 'utf8'),
  /'\/D_SILENCE_EXPERIMENTAL_COROUTINE_DEPRECATION_WARNINGS',/u)
assert.throws(() => execFileSync(process.execPath, [script, root], { stdio: 'pipe' }))
const legacy = join(root, 'legacy')
writeFixture(legacy, 'const policy = packagesMacOS && unsigned ? undefined : resolveDesktopPolicyEnvironment(env)')
execFileSync(process.execPath, [script, legacy])
assert.match(readFileSync(join(legacy, 'apps/desktop/scripts/electron-builder-config.mjs'), 'utf8'), /const policy = unsigned \? undefined : resolveDesktopPolicyEnvironment\(env\)/)
const unknown = join(root, 'unknown')
writeFixture(unknown, 'const policy = changedUpstream()')
assert.throws(() => execFileSync(process.execPath, [script, unknown], { stdio: 'pipe' }))
assert.equal(readFileSync(join(unknown, 'apps/desktop/scripts/electron-builder-config.mjs'), 'utf8'), 'const policy = changedUpstream()\n')
const marker = join(root, 'marker')
writeFixture(marker, 'const policy = changedMacOSAndWindows()')
assert.throws(() => execFileSync(process.execPath, [script, marker], { stdio: 'pipe' }))
assert.equal(readFileSync(join(marker, 'apps/desktop/scripts/package-target.ts'), 'utf8'), `${files.get('apps/desktop/scripts/package-target.ts')[0] + ('\n')}`)
assert.equal(readFileSync(join(marker, 'apps/desktop/scripts/pack-local-packages.ts'), 'utf8'), `${files.get('apps/desktop/scripts/pack-local-packages.ts')[0] + ('\n')}`)
assert.equal(readFileSync(join(marker, 'packages/computer-use/app-cast/native/build.mjs'), 'utf8'),
  `${files.get('packages/computer-use/app-cast/native/build.mjs')[0]}\n`)
console.log('PASS: exact preimages validated before writes, unsigned-only policy and official branding, duplicate patch rejected')
