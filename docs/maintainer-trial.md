# Maintainer integration trial

This repository is ready for an **experimental integration trial** of dsh's
native memory tools, context injection, background automatic capture and
compaction anchors. It is independently maintained and uses only the engine's
public `/host` API. It does not require copying an adapter into the engine repo.

The experimental engine API shipped in `opencode-self-improvement@0.42.0` through
[upstream PR #601](https://github.com/abogartz/opencode-self-improvement/pull/601).
Use that exact registry release below. `private: true` in `package.json`
intentionally prevents accidental npm publication of this adapter. There is no
published adapter package yet; publication and long-term ownership are tracked in
[#641](https://github.com/abogartz/opencode-self-improvement/issues/641).

## Reproduce the installed integration without credentials

Install Git and Node `24.15.0`, then run:

```sh
git clone https://github.com/WhollyMindless/dsh-self-improvement.git
cd dsh-self-improvement
npm ci
npm run check
npm run test:profile
```

The first command suite builds and typechecks the code, then runs nine test
cases covering native dispatch, the real agent loop, capture, transcript
projection, version rejection, provider completion, compaction and installation
outside the checkout.
The profile suite installs dsh and pnpm itself, packs the adapter, and installs it
with the real plugin manager into a fresh SDK profile. It runs twelve scenarios:
six each with native tools and PTC. A successful run prints `PASS full CLI` for
each scenario.

The profile checks cover automatic persistence, context and tool recall after
restart, project isolation, cancellation on exit, repeated compaction and a
failed summary followed by a successful retry. The provider is scripted. No
inference service, API key, existing dsh home or normal memory store is used.
Dependency downloads require network access; the full CLI install can take a few
minutes. Host dependencies are cached in `.artifacts/profile-runtime`; test
profiles and stores are temporary.

CI runs these commands on Windows and Linux:
[Adapter checks](https://github.com/WhollyMindless/dsh-self-improvement/actions/workflows/ci.yml).
See the [live-provider validation record](validation-2026-11-29.md) for the
separate installed-CLI trial with real inference, including its limits.
The [registry validation record](validation-2026-12-02.md) covers fresh npm and
pnpm installations against engine `0.42.0` using scripted providers on Windows.

## Pins for an independent installation

| Component | Required trial revision |
| --- | --- |
| dsh CLI and SDK | `0.2.2-rc.5` |
| Node | `>=24.9.0`; tested on `24.15.0` |
| pnpm | `11.28.5` |
| Engine | npm `opencode-self-improvement@0.42.0` |
| Adapter API | exact `0.1.0` |

Install the registry engine explicitly alongside the packed adapter. No engine
source checkout or archive is needed. The adapter checks API `0.1.0` before
registration or store setup; older releases without `/host`, including `0.41.1`,
are rejected.

## Manual evaluation with a configured model

Build the tarball from this checkout:

```sh
npm pack
```

Use the pinned dsh CLI and pnpm on PATH. If they are not already installed:

```sh
npm install --global @deepseek-ai/dsh@0.2.2-rc.5 pnpm@11.28.5
```

Choose isolated directories **before any dsh command**. Keep the same environment
for installation and every trial session. From this checkout, in PowerShell:

```powershell
$trialRoot = Join-Path (Get-Location) '.artifacts/maintainer-trial'
$env:DSH_HOME = Join-Path $trialRoot 'dsh'
$env:OPENCODE_MEMORY_DIR = Join-Path $trialRoot 'memory'
```

Or in a POSIX shell:

```sh
export DSH_HOME="$PWD/.artifacts/maintainer-trial/dsh"
export OPENCODE_MEMORY_DIR="$PWD/.artifacts/maintainer-trial/memory"
```

For an interactive evaluation, initialize a dedicated web profile and install
the engine and packed adapter:

```sh
dsh --profile osi-eval --from-default-profile web --dump-config
dsh plugin --profile osi-eval add --ignore-scripts opencode-self-improvement@0.42.0 ./whollymindless-dsh-self-improvement-0.0.1.tgz
dsh --profile osi-eval --dump-config
dsh --profile osi-eval
```

Run the initialization command only when creating the evaluation profile.
Confirm that the config dump includes `id: osi-memory`. Configure a provider/model
using dsh's normal settings in this isolated profile; credentials are owned by
dsh, not the adapter. The web UI is an **additional evaluation surface**: automated
and live validation so far used the shipped SDK profile and standard CLI, not
the interactive web profile. The no-credentials suite above reproduces the
verified installation and lifecycle path.

See [installation details](../README.md#experimental-installation) for peer
resolution, recovering a failed install, selecting a shared store and removal.
See [capture configuration](../README.md#capture-configuration-and-exit-behavior)
for model selection and request budgets. Slow inference needs suitable provider
and capture budgets; it does not by itself indicate an adapter failure.

Suggested checks in a disposable repository containing synthetic facts:

1. Have the agent read and discuss a documented, durable project convention.
   Do not request a manual memory write when evaluating automatic capture.
   Keep the session running while extraction completes. The engine applies
   transcript-size, cooldown and write gates; an individual turn may be skipped.
   The isolated store's evidence records distinguish skipped, completed and
   promoted captures. Do not infer success merely from a plausible model answer.
2. Start a new session in the same repository and check `memory_recall` and
   relevant context. Restarting the process should retain saved project memories.
3. Open a different repository with the same chosen store. Project memories must
   stay scoped to their repository; explicitly global memories can be shared.
4. Exercise `/compact` twice in a session with saved memories. The adapter adds
   scoped anchors to native summarization, while dsh owns checkpoint framing and
   file tracking. The scripted suite checks the actual request and checkpoint.

An immediate exit can cancel background extraction. The pinned CLI has a
five-second whole-application shutdown ceiling; an awaited manual memory write
is the appropriate path when persistence must complete before exit. Custom
launchers or modified CLI artifacts disable automatic capture with a diagnostic
until their lifetime guarantees have been verified.

## What remains, and useful feedback

- Tool-result memory pulls, native memory slash commands, usage receipts and
  compaction-triggered extraction are not implemented. Normal turn-end capture
  and compaction anchors are implemented.
- Broader interactive, resumed-session, interrupt and custom-profile coverage
  remains. Native and PTC SDK-profile paths are tested; arbitrary plugin
  combinations and forced termination are not certified.
- The cross-host store test uses an independent public-API reference host.
  A live OpenCode/Pi-to-dsh round trip is still useful integration evidence.
- Only the pinned host/engine/API combination is tested. The API remains
  experimental. Adapter publication and ownership are undecided; existing-profile
  upgrades and mixed-engine-version stores are not covered by fresh-install tests.

For review, the main questions are whether the public interface is sufficient,
whether installation into the intended profile works, and whether ownership,
context delivery and capture behave as expected. The exact native-to-engine
mapping and remaining gaps are in [DEVELOPMENT.md](../DEVELOPMENT.md).

Report findings in the [adapter repository](https://github.com/WhollyMindless/dsh-self-improvement/issues).
Include the adapter commit, dsh/Node versions, profile template, executor mode,
operation and safe outcome/error category. Use synthetic reproductions. Do not
attach raw memories, transcripts, provider headers, credentials or an unreviewed
configuration dump. Upstream coordination is tracked in
[issue #621](https://github.com/abogartz/opencode-self-improvement/issues/621).
