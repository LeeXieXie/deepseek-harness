# DeepSeek Harness 0.3.0-rc.2.20261215.49453355917001

Unofficial, unsigned Windows x64 portable community build of DeepSeek Harness Desktop.
Not an official DeepSeek distribution. No signing certificate or official update service is used.
This Release is marked latest only so Scoop can find it; the code may still be an upstream
release candidate.

## Build provenance

| Field | Value |
| --- | --- |
| Community version | `0.3.0-rc.2.20261215.49453355917001` |
| Upstream repository | `https://github.com/deepseek-ai/deepseek-harness.git` |
| Upstream commit | `5cbf6b8d614020bb10f4c1343b0f26c61a40767f` |
| Upstream product version | `0.3.0-rc.2` |
| Built at | `2026-12-15T03:29:19.044Z` |
| Node / pnpm | `24.23.0` / `11.28.5` |
| Community patch | `community-unsigned-no-policy-official-brand-v2` |
| App ID | `com.leexiexie.dshdesktop` |

The patch makes unsigned packaging skip the upstream mandatory update-policy metadata and build
the official client branding profile. It also passes Visual Studio 2026’s legacy-coroutine deprecation gate for the C++17 app-cast helper without changing its runtime behavior. Authentication, sandbox, runtime inventory, artifact hashing and packaging smoke
checks are unchanged, and the binary stays unsigned and community-built.

## Download

| Asset | Size | SHA256 |
| --- | --- | --- |
| `dshdesktop-0.3.0-rc.2.20261215.49453355917001-windows-x64.zip` | 430,356,255 bytes | `18b326a6277305c24c7f4604adb15a6f04cec9194a58907607b685a3499bef4b` |

Download: https://github.com/LeeXieXie/deepseek-harness/releases/download/v0.3.0-rc.2.20261215.49453355917001/dshdesktop-0.3.0-rc.2.20261215.49453355917001-windows-x64.zip

## Verify

```powershell
Get-FileHash .\dshdesktop-0.3.0-rc.2.20261215.49453355917001-windows-x64.zip -Algorithm SHA256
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
