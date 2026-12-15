import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const source = resolve(process.argv[2] ?? (() => { throw new Error('Pass the owned upstream checkout path') })())
const patches = [
  ['apps/desktop/scripts/electron-builder-config.mjs',
    [
      "const policy = !packagesWindows && unsigned ? undefined : resolveDesktopPolicyEnvironment(env)",
      "const policy = packagesMacOS && unsigned ? undefined : resolveDesktopPolicyEnvironment(env)",
    ],
    "const policy = unsigned ? undefined : resolveDesktopPolicyEnvironment(env)"],
  ['apps/desktop/scripts/desktop-package-environment.mjs',
    "if (target.platform !== 'darwin' || !options.unsigned) resolveDesktopPolicyEnvironment(environment)",
    "if (!options.unsigned) resolveDesktopPolicyEnvironment(environment)"],
  ['apps/desktop/scripts/package-target.ts',
    "await execute(invocation.unsigned ? ['run', 'build', '--profile', 'local'] : ['run', 'build:official'], buildEnv, REPOSITORY_ROOT)",
    "await execute(invocation.unsigned ? ['run', 'build', '--profile', 'official'] : ['run', 'build:official'], buildEnv, REPOSITORY_ROOT)"],
  ['apps/desktop/scripts/pack-local-packages.ts',
    "const environment = resolveClientBuildEnvironment(repositoryClientBuildEnvironment(root), 'local')",
    "const environment = resolveClientBuildEnvironment(repositoryClientBuildEnvironment(root), 'official')"],
  ['apps/desktop/tests/package-target-stages.spec.ts',
    `    expect(stages.filter(stage => stage.startsWith('run build'))).toEqual([
      mode === '--unsigned' ? 'run build --profile local' : 'run build:official', native,
    ])`,
    `    expect(stages.filter(stage => stage.startsWith('run build'))).toEqual([
      mode === '--unsigned' ? 'run build --profile official' : 'run build:official', native,
    ])`],
  ['apps/desktop/tests/package-target-stages.spec.ts',
    "  expect(stages[0]).toBe(mode === '--unsigned' ? 'run build --profile local' : 'run build:official')",
    "  expect(stages[0]).toBe(mode === '--unsigned' ? 'run build --profile official' : 'run build:official')"],
  ['apps/desktop/tests/package-target-stages.spec.ts',
    "    expect(build).toBe(unsigned ? 'run build --profile local' : 'run build:official')",
    "    expect(build).toBe(unsigned ? 'run build --profile official' : 'run build:official')"],
  ['apps/desktop/tests/package-target-stages.spec.ts',
    `it.each([
  ['mac-arm64', 'run build --profile local'],
  ['win-x64', 'run build --profile local'],
  ['mac-arm64', 'run build:native --arch arm64'],`,
    `it.each([
  ['mac-arm64', 'run build --profile official'],
  ['win-x64', 'run build --profile official'],
  ['mac-arm64', 'run build:native --arch arm64'],`],
  ['apps/desktop/tests/pack-local-packages.spec.ts',
    "const root = mkdtempSync(join(tmpdir(), 'dsh-local-desktop-pack-'))",
    "const root = mkdtempSync(join(tmpdir(), 'dsh-desktop-pack-'))"],
  ['apps/desktop/tests/pack-local-packages.spec.ts',
    "function fixture(profile: 'local' | 'official' = 'local'): string {",
    "function fixture(profile: 'local' | 'official' = 'official'): string {"],
  ['apps/desktop/tests/pack-local-packages.spec.ts',
    `it('packs local client artifacts without a release publication record', async () => {`,
    `it('packs official-branded client artifacts without a release publication record', async () => {`],
  ['apps/desktop/tests/pack-local-packages.spec.ts',
    `it.each(['official', 'stale', 'missing'] as const)('rejects %s client artifacts before replacing local packages', async (kind) => {
  const root = fixture(kind === 'official' ? 'official' : 'local')`,
    `it.each(['local', 'stale', 'missing'] as const)('rejects %s client artifacts before replacing local packages', async (kind) => {
  const root = fixture(kind === 'local' ? 'local' : 'official')`],
  ['apps/desktop/tests/pack-local-packages.spec.ts',
    `  expect(result.output).toMatch(kind === 'official' ? /DSH_CLIENT_BUILD_PROFILE/ : kind === 'stale' ? /artifacts differ/ : /client build record/)`,
    `  expect(result.output).toMatch(kind === 'local' ? /DSH_CLIENT_BUILD_PROFILE/ : kind === 'stale' ? /artifacts differ/ : /client build record/)`],
  ['apps/desktop/tests/pack-local-packages.spec.ts',
    `it('rejects local client artifacts in the release packing command', async () => {
  const root = fixture()`,
    `it('rejects local client artifacts in the release packing command', async () => {
  const root = fixture('local')`],
  ['packages/computer-use/app-cast/native/build.mjs',
    "    '/nologo', '/std:c++17', '/EHsc', '/MD', '/O2', '/utf-8', '/D_WIN32_WINNT=0x0A00',",
    "    '/nologo', '/std:c++17', '/EHsc', '/MD', '/O2', '/utf-8', '/D_WIN32_WINNT=0x0A00',\n    '/D_SILENCE_EXPERIMENTAL_COROUTINE_DEPRECATION_WARNINGS',"],
]
// Validate every exact preimage before writing any file. Signed builds keep upstream policy.
// Patches are applied in order per file so several exact edits can share one source file.
const edits = new Map()
for (const [file, before, after] of patches) {
  const path = resolve(source, file)
  const text = edits.get(path) ?? readFileSync(path, 'utf8')
  const candidates = Array.isArray(before) ? before : [before]
  const matches = candidates.filter(candidate => text.split(candidate).length === 2)
  if (matches.length === 0) throw new Error(`Patch preimage mismatch: ${file}`)
  edits.set(path, text.replace(matches[0], after))
}
if (!process.argv.includes('--check')) {
  for (const [path, text] of edits) writeFileSync(path, text)
}
console.log(`${process.argv.includes('--check') ? 'Validated' : 'Applied'} community-unsigned-no-policy-official-brand-v2: unsigned only, official profile branding, Windows SDK coroutine compatibility, no authentication or integrity changes`)
