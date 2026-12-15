# DeepSeek Harness community builds

独立构建配方，不是 DeepSeek 官方发行或上游源码 fork。CI 自动跟踪 canonical `deepseek-ai/deepseek-harness` 的 `master`，每次构建固定解析得到的完整 SHA。仓库内 `upstream.json` 只是最近一次本地复现快照，实际已发布版本以上方发布摘要为准；App ID 固定为 `com.leexiexie.dshdesktop`。

<!-- release-summary:begin -->
最近发布 [`v0.3.0-rc.2.20261215.49453355917001`](https://github.com/LeeXieXie/deepseek-harness/releases/tag/v0.3.0-rc.2.20261215.49453355917001)（2026-12-15 03:29 UTC）· 未签名、非官方社区构建 · ZIP 430,356,255 字节

| 项目 | 值 |
| --- | --- |
| 社区版本 | `v0.3.0-rc.2.20261215.49453355917001` |
| 上游源码 | [`5cbf6b8d614020bb10f4c1343b0f26c61a40767f`](https://github.com/deepseek-ai/deepseek-harness/commit/5cbf6b8d614020bb10f4c1343b0f26c61a40767f)（`0.3.0-rc.2`） |
| 构建时间 | `2026-12-15T03:29:19.044Z` |
| Windows x64 ZIP | `dshdesktop-0.3.0-rc.2.20261215.49453355917001-windows-x64.zip`，430,356,255 字节 |
| ZIP SHA256 | `18b326a6277305c24c7f4604adb15a6f04cec9194a58907607b685a3499bef4b` |
| 社区补丁 | `community-unsigned-no-policy-official-brand-v2` |
| 分发性质 | 未签名社区构建，非 DeepSeek 官方发行；应用内无自动更新，更新由 Scoop 管理 |

此区域由 `scripts/update-release-docs.mjs` 在每次发布后自动生成，请勿手工编辑；完整说明见 [release-notes.md](release-notes.md)。
<!-- release-summary:end -->

## 更新行为与显式社区补丁

上游 unsigned 已省略普通 electron-updater feed，但 Windows 没有公开配置关闭 mandatory update policy；上游 unsigned 打包还固定选择 `local` 客户端 profile，因此侧栏显示 `DSH 本地构建` 和完整社区版本徽标。经明确决定，本配方在自己的临时副本应用 `scripts/apply-community-patch.mjs`，标识 `community-unsigned-no-policy-official-brand-v2`。它在七个文件中包含十五处精确原文补丁（新增十七行、删除十六行）：

1. `electron-builder-config.mjs` 的 policy 选择改为 `unsigned ? undefined : resolveDesktopPolicyEnvironment(env)`，兼容上游 `packagesMacOS && unsigned` 与 `!packagesWindows && unsigned` 两种原文；
2. `desktop-package-environment.mjs` 的 policy 预检改为仅非 unsigned 执行；
3. `package-target.ts` 的 unsigned 构建由 `--profile local` 改为 `--profile official`；
4. `pack-local-packages.ts` 读取构建记录时同样期望 `official`，否则 unsigned 打包会在验证阶段失败；
5. 上游 `package-target-stages.spec.ts` 中四处对应的 stage 断言和失败注入用例改为 unsigned 执行 `run build --profile official`、signed 仍执行 `run build:official`，否则 `build:check` 因旧断言失败；
6. 上游 `pack-local-packages.spec.ts` 的六处夹具改为默认 `official`，并把 `local` 记录作为应被本地打包拒绝的反例，同时保留发布打包命令对 `local` 的拒绝测试；
7. `packages/computer-use/app-cast/native/build.mjs` 的 Windows `cl` 参数增加 `/D_SILENCE_EXPERIMENTAL_COROUTINE_DEPRECATION_WARNINGS`，使使用 `/std:c++17` 的 app-cast helper 通过 Visual Studio 2026 的旧版协程弃用检查（`STL1011`），不改变其运行时行为。

十五处原文必须各出现一次，先验证全部再写入，版本变化或重复执行都失败。`official` profile 只把 `DSH_CLIENT_BUILD_PROFILE` 设为 `official`、标题设为 `DeepSeek Harness`，不再注入 dirty 标记，使官方品牌插件注册侧栏标志和名称、隐藏本地版本徽标；它不会把社区构建变成官方发行，也不改变签名状态或更新行为。

上游 runtime 的 `resolveDesktopPolicyConfig(undefined)` 支持不查询政策，builder 的 beforePack 已对 undefined 提前返回。补丁使社区 unsigned 包没有 mandatory-policy 元数据，不填假 origin，不伪造服务响应，不修改认证、sandbox、签名验证、runtime inventory 或 smoke。signed 模式仍执行上游政策并使用官方打包路径。构建记录明确标记补丁和 upstreamDirty，临时源码变更不是原始上游提交本身。包更新由 Scoop 管理。本配方不改动原始 `C:\code\deepseek-harness-build`；Scoop 清单在独立的 [scoop-personal](https://github.com/LeeXieXie/scoop-personal/blob/master/bucket/deepseek-harness.json) 中维护。

## 本地入口

需要 Windows x64、PowerShell 7、Node 24.9+（major 24）、pnpm **11.28.5**、Git、tar、Python 3、Rust MSVC、Visual C++ Build Tools 和 Windows SDK。上游目录模式仍编译 installer UI helper DLL，但 `--dir` 不运行 NSIS 编译器或生成安装器。下载需要 npm、GitHub release assets 和 nodejs.org。

```powershell
cd C:\code\community-builds\deepseek-harness
pwsh -NoProfile -File ./scripts/build.ps1 -CheckOnly
pwsh -NoProfile -File ./scripts/build.ps1
```

`-CheckOnly` 仍会下载固定源和安装依赖。每次在当前盘符根目录建立 `dsh-build/<8位随机标识>/source`，以避开 Windows ConPTY DLL 路径限制，并保留失败目录用于诊断。完整入口执行 frozen install、配置/工具预检、`pnpm --dir apps/desktop run package:win:x64 --dir --unsigned --build-version VERSION`、上游 runtime/ASAR/payload/Host smoke、`build:check`，再读取 `.dsh-build/client-build-environment.json` 并拒绝非 `official` profile、错误标题或残留 dirty 标记，最后制作 ZIP。失败立即停止，不绕过 smoke，不读取官方签名凭据或上传 COS。临时配置置于独立 config 目录，unsigned 不读取签名 secrets。

## CI 与交付

入口 `.github/workflows/windows.yml`：`schedule` 每 5 分钟（`*/5`，GitHub 最小周期）、默认分支构建配方变更后的 `push` 及 `workflow_dispatch`。GitHub 定时任务不是准时服务，可能延迟或丢弃，只在默认分支执行，长期无活动也可能被禁用。真正 3 分钟轮询需另外配置外部定时器调用 workflow_dispatch，本仓库未部署外部定时器。

轻量 Linux resolve job 先读取 canonical master SHA，再在该 SHA 读取 desktop/root package.json，校验 stable/prerelease 产品版本及 pnpm 精确版本。仅比较最后公开 latest Release 的 `build-source.json` source commit，未变化即跳过 Windows 和发布。API/元数据错误失败关闭，不视为无更新。上游源码变化会触发重建；解析后的 upstream.json 作为 artifact 交给 Windows，repo/App ID 不变，pnpm 动态安装，完整 SHA 固定本次构建而非永久冻结。

`version` 留空时，prerelease 产品生成 `PRODUCTVERSION.YYYYMMDD.RUNID+ATTEMPT`，stable 产品生成 `PRODUCTVERSION-test.YYYYMMDD.RUNID+ATTEMPT`（例如 `1.2.3-test.20261024.12345002`，符合上游 desktop-build-version 约束，不生成非法 `1.2.3.DATE.SEQ`）。最后一段为 run ID 与至少三位 attempt 拼接的纯数字，保留现有 RC 后缀。手填版本必须使用对应 `PRODUCTVERSION.YYYYMMDD.SEQUENCE` 或 stable 的 `PRODUCTVERSION-test.YYYYMMDD.SEQUENCE`，但不强制重建。`force_build` 默认 false，仅明确设置才重建相同 SHA。`publish_draft` 保留，现含义为成功后只保留 draft，默认 false 会自动发布。全流程 concurrency 串行、不取消正在构建的流程，重复版本/tag 失败而非覆盖。

Windows 保留原有 fail-closed 精确补丁、完整性与 smoke 检查。release job 仅构建成功后获得 contents:write，下载产物并严格验证 SHA256SUMS，再由 `scripts/update-release-docs.mjs` 从 `build-source.json`、`SHA256SUMS` 和实际 ZIP 自动重写 README 发布块与 `release-notes.md`，用该文件作为 release notes，并以全部资产创建 draft。上传成功后才转公开 non-draft、non-prerelease、latest，供 Scoop `/releases/latest` 读取；只有自动发布成功时，才会把两个生成文档提交回 `master`，推送前先 rebase 远端变化。文档提交不匹配 workflow 的 `paths`，不会触发新构建。若仓库规则只允许 Release API 而不允许 Actions token 推送，文档已生成并在 workflow 中保留改动，但不会提交到 `master`，会输出警告。GitHub non-prerelease 只是社区分发约定，不代表上游非 RC。说明明确 unsigned、可能 RC、仅自动检查，无 GUI/账号/模型/Computer Use 验收。失败可能遗留 draft，需要人工处理，不覆盖既有资产。成功产物保存 14 天，失败打包日志保存 7 天。

离线回归：`node --test scripts/test-resolve-upstream.mjs`、`node scripts/test-community-patch.mjs`、`node --test scripts/test-update-release-docs.mjs`。文档脚本也支持 `--check`，可用 `--zip-size` 在没有 422 MB ZIP 时重算说明；缺标记、重复标记、缺 ZIP hash 或 `unsigned` 不为 true 都会失败关闭。

历史记录：首轮打包的 ConPTY 烟测曾因 Windows 过长 DLL 路径报错 206。改用盘符根目录短路径、保留全部烟测后，[40065258134 的 Windows build job](https://github.com/LeeXieXie/deepseek-harness/actions/runs/40065258134/job/120787040274) 成功完成 runtime inventory、ASAR/payload、ConPTY/Host smoke 和 `build:check`。该次流程的 Release job 因上传目录路径失败，不将整次流程称为成功；[恢复流程 40066861865](https://github.com/LeeXieXie/deepseek-harness/actions/runs/40066861865) 对原始产物执行全部 SHA256 校验并上传，未重新压缩 ZIP。后续版本以上方发布摘要和对应 Release 的 `build-source.json` 为准。

早期 [v0.2.1-rc.3.20261024.1](https://github.com/LeeXieXie/deepseek-harness/releases/tag/v0.2.1-rc.3.20261024.1) 的 401,996,208 字节 ZIP、独立下载/哈希/Scoop 原生解压校验及隔离启动记录保留为历史证据；它使用旧的 `community-unsigned-no-policy-v1` 补丁和本地构建品牌，不代表当前版本的品牌或补丁状态。启动曾出现非致命 mandatory-status IPC handler 警告，见当时 Release 说明。所有社区发布均明确 unsigned、可能包含上游 RC 代码，不代表稳定性保证。

`dist/VERSION/` 输出 `dshdesktop-VERSION-windows-x64.zip`、`SHA256SUMS`、`build-source.json`、`LICENSE`、`THIRD_PARTY_NOTICES`。ZIP 根直接是完整 win-unpacked，入口 `DeepSeek Harness.exe`，不需要 extract_dir。这是免安装 ZIP，不承诺用户数据也在该目录。完整保留 Electron、ASAR、app.asar.unpacked、primary-runtime、Node/Python、所有嵌套许可，不瘦身。额外许可与记录不改动封存 resources。

脚本检查关键文件、Python、无 app-update.yml 和 ZIP 文件数，上游 smoke 检查 runtime inventory、ASAR 和 Office 转换。发布前仍需检查实际启动及更新行为，任何未覆盖的 GUI、网络行为或功能必须如实披露，不把进程存在当作完整验收。unsigned 自有 EXE 可能触发 SmartScreen，不得冒充官方签名或要求关闭安全防护。

## Scoop 发布约定

真实构建后，维护者核查原始 ZIP、SHA256SUMS 和记录，审核启动情况并如实记录未验证项，自动校验通过后发布 `vVERSION` GitHub Release（手动可选择只保留 draft），禁止重新压缩 ZIP。Scoop 在社区仓库的 `/releases/latest` 页面显式匹配完整 tag，保留 RC、日期和社区构建号，不使用会截断后缀的 GitHub 默认版本正则。hash 使用 SHA256SUMS 中 ZIP 的 SHA256，不是 Actions 外层下载包。每版唯一，不复用已有版本或官方 desktop-v tag。脚本拒绝覆盖本地已有版本目录。

```powershell
scoop bucket add personal https://github.com/LeeXieXie/scoop-personal
scoop install personal/deepseek-harness
scoop update deepseek-harness
```

开始菜单入口为 `DeepSeek Harness`，与官方 Windows `productName` 一致，名称不再追加 `Desktop` 或 `Community`；Scoop 包 ID 为 `deepseek-harness`。

已安装旧包 ID `dshdesktop` 的用户，请先关闭应用，再依次执行以下命令迁移到新包 ID。包名变更不会被普通 `scoop update` 自动迁移：

```powershell
scoop update
scoop uninstall dshdesktop
scoop install personal/deepseek-harness
```

卸载时不要加 `--purge`；上述操作保留上游默认用户目录中的配置，不迁移或删除现有数据。不要同时安装新旧两个包，它们共享同名开始菜单快捷方式和用户配置。

便携包自带运行时，不另装或覆盖 `dsh` CLI，不迁移或删除用户配置。勿与共享默认数据目录的官方版同时运行。Scoop 仅跟踪此仓库今后公开的社区 Release，CI 会自动解析上游变化并构建发布，不必手动更新本地复现快照 pin。

新包 ID 的实际迁移验收（2026-10-24）：使用未修改的真实 Scoop Core 和独立根目录，先安装旧 `dshdesktop`；模拟更新桶后旧清单已删除，普通 `scoop uninstall dshdesktop` 仍能依据已安装记录成功卸载。再从最终远端清单执行 `scoop install personal/deepseek-harness`，`info` 报告新包 ID、`personal` 来源与原完整版本，实际快捷方式目标和工作目录均指向 `apps/deepseek-harness/current`；`status --local` 健康、`update deepseek-harness` 识别已是最新版，最后正常卸载清理测试包。21 项断言通过，独立预置的配置标记哈希、用户/系统 PATH 和既有 Scoop 配置哈希全程不变。最终清单未被本地改写，原 ZIP、App ID 和二进制不变。双 Shell CI 与线上 10 包监听通过，其中实际下载验收使用新包名。

以下为当时使用旧包 ID `dshdesktop` 的实际验收记录，保留为历史证据：

2026-10-24 另以未修改的真实 Scoop Core 和独立临时根目录完成用户路径验收：从远端 `scoop-personal` 执行 `bucket add personal`，使用已独立下载并验证的原始公开 ZIP 作为缓存，保留 Scoop 自身哈希检查，实际 `install personal/dshdesktop` 成功。安装记录与 `info` 均保留完整版本 `0.2.1-rc.3.20261024.1`、`personal` 来源及 x64 架构，`current` 指向真实 EXE/运行时；真实生成的开始菜单快捷方式目标和工作目录正确。`status --local` 返回 `Everything is ok!`，`update dshdesktop` 返回已是最新版，未生成 `dsh` CLI shim。随后真实 `uninstall dshdesktop` 成功，测试应用与快捷方式均移除，用户和系统 PATH、既有 Scoop 配置哈希均未变化。此验收证明 Scoop 安装/管理闭环，不扩展为账号、模型会话或完整 GUI 功能通过。

2026-10-24 的名称调整另做真实 Scoop 同版本迁移验收：先安装原清单并观察旧 `DeepSeek Harness Desktop (Community).lnk`，普通卸载后旧链接消失，再安装更新清单，观察仅生成 `DeepSeek Harness.lnk`，目标和工作目录正确，EXE `ProductName` 与 `scoop info` 均为 `DeepSeek Harness`。22 项生命周期断言通过，卸载后无新旧测试链接，既有 Scoop 配置哈希与用户/系统 PATH 不变。此调整没有重压缩或替换原始 ZIP。

## 许可与复现限制

根依赖安装锁定，但上游 runtime preparation 生成新 runtime lockfile，不保证不同日期构建字节可复现。记录包含实际 Node/pnpm、上游提交、版本、unsigned 和社区补丁。更新 pin 时重新审核补丁、资源布局和许可。

LICENSE 保留上游 MIT 全文，产物再从固定提交复制许可。第三方许可保留原路径，THIRD_PARTY_NOTICES 索引物理可见许可文件，ASAR 内原始许可仍保留，不将该索引宣称为完整法律清单。发布者负责审核再分发条款，名称和图标归各自权利人，MIT 不代表官方背书。
