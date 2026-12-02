# Registry engine validation: 2026-12-02

The dsh adapter now pins the published `opencode-self-improvement@0.42.0`
package as both its engine peer and development dependency. This replaces the
experimental source archive. No adapter runtime code changed; its independently
owned API expectation remains `0.1.0`.

## Environment and provenance

- Windows, Node `24.15.0`, npm `11.13.0`, pnpm `11.28.5`.
- dsh CLI and SDK packages `0.2.2-rc.5`; Cordis `4.1.0`.
- Adapter source: base `972e611`, plus the registry-pin, installation assertions
  and documentation changes recorded with this validation.
- Engine: npm `0.42.0`, resolved from
  `https://registry.npmjs.org/opencode-self-improvement/-/opencode-self-improvement-0.42.0.tgz`.
- Engine integrity:
  `sha512-HpJZ6n6zJY8Q84hjaSVMWViNLGK2v3yaI1jikMXcMVEMBHBRLdDcUHijyJIyh1zIBgjGH5nQVsnqFos3K7tASA==`.

`npm ci --ignore-scripts --no-audit --no-fund` completed from the updated lockfile.
The package test separately installed the packed adapter into a new temporary
directory using npm. It verified the engine version, registry tarball URL and
integrity against that lockfile before running the installed adapter under plain
Node. No local engine checkout or source archive was used.

The profile suite installed the packed adapter and exact registry peer through
`dsh plugin add --ignore-scripts` into a fresh SDK profile, using pnpm's default
security policy. It verified the installed engine version before running the CLI.
The CLI runtime installation was reused; the profile, session directories and
memory stores were new. No personal store, inference service or credentials were
used; provider responses were scripted.

## Results

- `npm run check`: build and both typechecks passed; all **9 tests passed**.
  Coverage includes native dispatch, real agent-loop delivery, independent
  public-API host store sharing, capture, cancellation, compaction, projection,
  package installation and version rejection.
- Installed-package checks still reject advertised API versions `0.0.9`,
  `0.1.1` and `0.2.0` before host/store access, with capture enabled and disabled.
  The actual older npm `0.41.1` package still fails with the installation diagnostic
  because it lacks `/host`.
- `npm run test:profile`: all **12 CLI scenarios passed**. Each executor mode
  (native and PTC) passed capture, restart/recall, foreign-project isolation,
  shutdown cancellation, compaction with failed-summary retry and repeated
  successful compaction, and foreign-project compaction isolation.

These are local Windows results. The existing CI workflow runs the same checks
on Windows and Linux; this record does not claim a new remote CI run or Linux run.

## Limits

The engine API and adapter remain experimental, and the adapter remains
unpublished with `private: true`. Publication and long-term ownership are still
tracked in upstream #641.

This validates fresh installations against the registry release, not an in-place
upgrade of an existing profile or mixed-engine-version access to one store.
Interactive web profiles, broader interrupt/custom-profile behavior and live
OpenCode/Pi-to-dsh store sharing still need validation. Tool-result memory pulls,
usage receipts and compaction-triggered extraction remain unimplemented.

npm emitted the existing engine warning for its OpenTUI dependency, which declares
Node `>=26.4.0`. The tested dsh paths do not load the OpenCode TUI; these passing
tests do not establish compatibility for that separate surface. Forced shutdown
can still interrupt a local write under dsh's five-second application ceiling.
