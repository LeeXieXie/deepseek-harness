# DeepSeek Harness 0.2.3-alpha.4.20261205.47553306036001

Unofficial, unsigned Windows x64 portable community build of DeepSeek Harness Desktop.
Not an official DeepSeek distribution. No signing certificate or official update service is used.
This Release is marked latest only so Scoop can find it; the code may still be an upstream
release candidate.

## Build provenance

| Field | Value |
| --- | --- |
| Community version | `0.2.3-alpha.4.20261205.47553306036001` |
| Upstream repository | `https://github.com/deepseek-ai/deepseek-harness.git` |
| Upstream commit | `da0d9842537f4ce472691d53ad9467eaa5a0b0a8` |
| Upstream product version | `0.2.3-alpha.4` |
| Built at | `2026-12-05T18:38:29.990Z` |
| Node / pnpm | `24.22.3` / `11.28.5` |
| Community patch | `community-unsigned-no-policy-v1` |
| App ID | `com.leexiexie.dshdesktop` |

The patch makes unsigned packaging skip the upstream mandatory update-policy metadata and build
the upstream local client branding profile. Authentication, sandbox, runtime inventory, artifact hashing and packaging smoke
checks are unchanged, and the binary stays unsigned and community-built.

## Download

| Asset | Size | SHA256 |
| --- | --- | --- |
| `dshdesktop-0.2.3-alpha.4.20261205.47553306036001-windows-x64.zip` | 422,507,870 bytes | `916791b1997b1aa50266059983ce5f6f329ee1cf5d8e0d5dca703bc56a61869d` |

Download: https://github.com/LeeXieXie/deepseek-harness/releases/download/v0.2.3-alpha.4.20261205.47553306036001/dshdesktop-0.2.3-alpha.4.20261205.47553306036001-windows-x64.zip

## Verify

```powershell
Get-FileHash .\dshdesktop-0.2.3-alpha.4.20261205.47553306036001-windows-x64.zip -Algorithm SHA256
```

```sh
sha256sum --check --strict SHA256SUMS
```

## Install and update

```powershell
scoop bucket add personal https://github.com/LeeXieXie/scoop-personal
scoop install personal/deepseek-harness
scoop update deepseek-harness
```

The manifest tracks `/releases/latest` and matches the full tag, so the RC suffix and community
build number are preserved. Every version is unique; assets are never re-compressed.

## Validation and limits

Upstream package-target runtime/ASAR/payload/Host smoke and build:check passed. GUI/policy service acceptance not tested.

- Automated packaging integrity, runtime/ASAR/payload/Host smoke and `build:check` only.
- No GUI, account, model-session or Computer Use qualification is claimed.
- Unsigned binaries may trigger SmartScreen. Do not disable security protection.
- Bundled Node/Python runtime; no separate `dsh` CLI is installed or registered.
- User data stays in the upstream default locations. Do not run this build concurrently with an
  official installation sharing the same configuration.

See `build-source.json`, `SHA256SUMS`, `LICENSE` and `THIRD_PARTY_NOTICES` in this Release for
provenance and retained upstream licensing.
