# dsh self-improvement adapter (deprecated)

> [!WARNING]
> **This repository is deprecated. The maintained dsh adapter now lives at
> [abogartz/ocsi-dsh](https://github.com/abogartz/ocsi-dsh).**
>
> Use the maintainer's repository for the latest version, installation instructions,
> releases, issues, and pull requests. This original repository is retained for
> historical reference and contribution branches; it is no longer the authoritative
> source or distribution of the adapter.

## Historical prototype documentation

The instructions, dependency pins, and validation results below describe the old
prototype. For current installation and usage, follow the
[maintained README](https://github.com/abogartz/ocsi-dsh#readme).

An experimental, independently maintained adapter connecting
[DeepSeek Harness (dsh)](https://github.com/deepseek-ai/deepseek-harness) to
[opencode-self-improvement](https://github.com/abogartz/opencode-self-improvement).

**Experimental: tools, system-context injection, and background automatic capture
work through the native dsh interfaces.** Capture enables by default only when the
pinned CLI's installed shutdown implementation verifies. An unknown or modified
launcher leaves capture disabled, with a warning and evidence receipt; manual
tools and context remain available. Memory anchors are supplied to native model
compaction; other integration gaps remain listed below.
This is not yet a complete replacement for the OpenCode, Pi, or oh-my-pi integrations.

**Maintainer trial:** start with the [integration guide](docs/maintainer-trial.md).
It includes a reproducible, no-credentials installed-profile check, an isolated
manual evaluation path, and the remaining integration limits.

The engine is accessed only through its experimental public `/host` entry point.
No other adapter's implementation is imported or copied. The engine retains
ownership of storage, write gates, recall, scope, and memory policy.

Tracking: [upstream issue #621](https://github.com/abogartz/opencode-self-improvement/issues/621).
The experimental public API shipped in `opencode-self-improvement@0.42.0` through
[#601](https://github.com/abogartz/opencode-self-improvement/pull/601). The ownership
decision in [#641](https://github.com/abogartz/opencode-self-improvement/issues/641)
moved ongoing development and releases to
[abogartz/ocsi-dsh](https://github.com/abogartz/ocsi-dsh).

## Development baseline

| Component | Pinned baseline |
| --- | --- |
| dsh and its SDK packages | `0.2.2-rc.5` |
| Cordis | `4.1.0` |
| Engine | npm `opencode-self-improvement@0.42.0` |
| Adapter API | exact `0.1.0` |
| Node | dsh requires `>=24.9.0`; locally tested with `24.15.0` |

The engine is an explicit peer pinned to the published npm release `0.42.0`.
Development and installed consumers use that same registry artifact; no engine
source archive is required. Older releases such as `0.41.1` do not export `/host`
and cannot activate this adapter.
See [DEVELOPMENT.md](DEVELOPMENT.md) for source references, test coverage, and gaps.
The [registry validation record](docs/validation-2026-12-02.md) documents the
Windows npm and pnpm checks against `0.42.0` and their limits.

### Version checks and engine upgrades

The adapter owns its exact expected API version. Startup checks it before reading
host services or capture configuration, registering tools, or setting up the store.
A mismatch refuses activation; it does not silently fall back to tools-only mode.
If `/host` cannot load, the error directs users to the tested engine artifact in
this README. An npm package version alone does not establish API compatibility.

The packed-consumer test changes only the disposable engine's advertised API to
`0.0.9`, `0.1.1` and `0.2.0`, and proves rejection without host access or store
creation, with capture both enabled and disabled. It also checks the actual
published `0.41.1` package, which lacks `/host`. A fast test prevents adopting the
engine's version as the adapter's expectation. Matching-version behavior is
covered by the native, packaged and installed CLI tests below.

For an engine upgrade, deliberately update the exact peer, development dependency
pin and lockfile, then run `npm run check` and `npm run test:profile`. Keep the
adapter API expectation unchanged unless deliberately adopting a new contract.
Even with the same API version, every candidate engine must pass those behavioral
tests. Both clean npm installation and the pnpm-backed profile installation must
use that registry artifact. The npm test checks the resolved tarball and integrity;
the profile test checks its installed engine version before running scenarios.
These checks do not establish in-place upgrades of an existing profile or
compatibility between different engine versions sharing a store.

## Build and verify

Install **Node >=24.9.0** (tested: **24.15.0**, pinned in `.nvmrc`) and Git, then:

```sh
git clone https://github.com/WhollyMindless/dsh-self-improvement.git
cd dsh-self-improvement
node --version
npm ci
npm run check
npm run test:profile
npm pack
```

With nvm, run `nvm install` / `nvm use` in the checkout first. Build and test
commands reject older Node versions with the required version before loading
dependencies. Passing some tests on Node 22 does not establish dsh compatibility.

`npm run check` typechecks both the adapter and its tests, then exercises real
Cordis/session/system-prompt/tool-executor packages and the real dsh agent loop.
It asserts what reaches a scripted provider, not just an intermediate prompt.
It also installs the packed adapter outside the checkout and repeats native
tools, agent-loop and capture scenarios under plain Node, without a global TS loader. A separate public-API host
reads dsh's project memory and writes a global preference that a restarted dsh
process injects, while a foreign project cannot read the project memory.
The tests use temporary memory stores and scripted tool results; no inference
service or API key is used.

`npm run test:profile` installs the complete pinned CLI and pnpm `11.28.5` in
`.artifacts/profile-runtime`, then installs the packed bundle through dsh's real
plugin manager into a temporary SDK profile. It checks native and PTC execution,
automatic capture, context and tool recall after restart, repository isolation,
and cancellation of an outstanding capture during normal shutdown. It also checks
two native compactions, failed-summary retry, prefix preservation and scoped anchors.
Its provider
is scripted; no inference endpoint is contacted. CI runs both commands on Windows
and Linux. The larger CLI dependency installation is cached for local reruns.

The engine currently distributes TypeScript. The adapter loads its public entry
point using a scoped `tsx` import. Bun and Bun declarations are not needed to run
or typecheck this adapter. Its `NodeNext` build and test typechecks use only Node
declarations against the pinned engine. npm may warn about the
engine's OpenTUI dependency requiring a newer Node; this prototype does not load
the OpenCode TUI. These packaging details need resolution before a stable release.

## Experimental installation

Use **dsh `0.2.2-rc.5`**, **pnpm `11.28.5` on PATH**, and an isolated profile and
memory store for evaluation. From the built checkout, initialize a profile and
install both the released engine and packed adapter directly:

```sh
dsh --profile osi-eval --from-default-profile web --dump-config
dsh plugin --profile osi-eval add --ignore-scripts opencode-self-improvement@0.42.0 ./whollymindless-dsh-self-improvement-0.0.1.tgz
dsh --profile osi-eval --dump-config
dsh --profile osi-eval
```

The tarball includes `cordis.patch.yml` and `dsh.bundle` metadata so the profile
loader can activate the plugin. The first command initializes a dedicated profile
from the shipped web template; run it only when creating/resetting this evaluation
profile. Configure a provider/model in that profile using dsh's normal settings.
The automated and live checks use the shipped **SDK** template with the standard
CLI entry point, not the interactive web UI.

Installing the engine explicitly selects the exact tested peer. `--ignore-scripts`
avoids an unapproved transitive esbuild build hook; the tested paths work with the
installed platform binaries. pnpm's default security policy remains enabled. If an earlier
failed install saved the adapter in the profile manifest without activating its
bundle, remove it with `dsh plugin --profile osi-eval remove
@whollymindless/dsh-self-improvement`, then rerun the add command. Verify that the
config dump contains `id: osi-memory` before starting a session.

A live self-hosted-provider evaluation passed automatic capture in native and
PTC mode, plus context delivery after restart and repository isolation in native
mode. See [the validation record](docs/validation-2026-11-29.md) for the exact
scope and timing. These checks do not establish compatibility with every profile.

Set `OPENCODE_MEMORY_DIR` before starting dsh to choose the store. For example in
PowerShell, `$env:OPENCODE_MEMORY_DIR = Join-Path $env:TEMP 'dsh-memory-eval'`.
Leave it unset to use the engine's normal store, or point each harness to the same
chosen store when intentionally sharing memory. Project ownership comes from the
dsh session's working directory and the engine's repository identity rules;
the harness name does not partition memories. Explicit global memories are shared
across projects. Project memories remain limited to their repository.

There is no `config.directory` option. Legacy profiles containing that field are
ignored for ownership. A session without a known `header.cwd` cannot write project
memory; setting a storage directory does not give that session a repository owner.

Try an ordinary repository read followed by a model call to `memory_remember`,
then `memory_recall` from a new session in the same repository. The write gates
still apply. The next request's system prompt can include relevant memories.
In a verified CLI session, completed turns also become eligible for automatic
extraction. The engine applies its ordinary cooldown, transcript-size checks and
write gates, so a completed turn does not necessarily produce a memory.

### Capture configuration and exit behavior

The adapter row accepts the engine's options under `config.options`. For example:

```yaml
- id: osi-memory
  name: '@whollymindless/dsh-self-improvement'
  config:
    options:
      autoCapture: true
      captureModel: 'your-configured-provider/your-model'
      captureRequestTimeoutMs: 60000
```

Use a provider/model already configured in dsh; authentication stays with dsh.
Omit `captureModel` to use the model recorded for the captured turn. Set
`autoCapture: false` to disable extraction while keeping manual tools and recall.
Each admitted extraction adds a separate, tool-free inference request. The engine
owns cooldowns, request deadlines and capture-cost evidence; the adapter does not
add a retry policy or switch models on its own.

Call the native **`memory_status`** tool to check this running adapter's capture
availability. Its first line distinguishes enabled eligibility, explicitly disabled
configuration, and an unverified launcher, including the corrective action. This
is current adapter state, not a claim that an eligible capture produced a memory.
An unverified launcher also emits an `auto_capture_disabled` evidence receipt
before engine setup, so a later setup failure does not skip reporting. Receipt
persistence is best-effort if the store itself is unwritable; the fixed startup
warning remains available. No transcript, memory content, credentials or raw
provider errors are included in that diagnostic.

For a slow local model, increase `captureRequestTimeoutMs` and the dsh provider's
request/stream-idle budgets as appropriate. The live evaluation used a 30-minute
request budget and a 10-minute idle budget. Provider inference time is distinct
from adapter processing and from the host's shutdown allowance.

Capture starts from a committed, successfully completed `turn/end`, not the
non-final `agent/turn-stopping` callback. It runs in the background and snapshots
public conversation text and session ownership at that boundary. Thinking, tool
results, synthetic summaries and injected instructions are excluded from that
transcript. Compaction does not renumber its capture cursor.

### Compaction

When the native compaction service is present at activation, the adapter supplies
the engine's repository-scoped durable-memory anchor to requests tagged
`compaction`. It appends a final instruction after dsh's replayed conversation and
summary directive; it leaves the cached prefix, model selection, credentials,
request cancellation and native checkpoint framing with dsh. This applies to the
pinned basic backend's manual `/compact` and automatic summary path. Custom
backends that bypass the native LLM request seam are not covered.

Only a successful native `compaction/end` completes engine bookkeeping. Failure
does not invalidate the memory context epoch; the next attempt obtains anchors
again. The next context assembly waits for successful completion bookkeeping.
Anchors add no inference request. Compaction-triggered extraction (`captureOnCompact`)
is not wired in this adapter; regular background turn-end capture continues.

### Shutdown

The pinned CLI allows at most five seconds for **all** application cleanup and
can exit immediately on a repeated interrupt. Shutdown stops admission, cancels
unfinished inference, reports skipped queued work, and joins admitted local
writes. There is no added cleanup timer. A provider may ignore cancellation and
continue remote work or billing; its late answer cannot be saved. Forced exit can
bypass cleanup. In particular, an immediate-exit or single-shot session cannot
rely on a final automatic capture. Use an awaited manual memory write when that
guarantee is needed.

There is **no guaranteed local-write duration** within the host's five-second
whole-application limit. Once the adapter receives shutdown it rejects an
unfinished provider response, even if that response later arrives at 4.9 seconds.
An answer already accepted by the engine is different: its admitted write is
joined until it finishes, but filesystem contention, slow storage or other
plugins can consume the host's remaining time. Forced exit can still interrupt
it. Tests pause a real post-answer filesystem publication and verify that disposal
waits and the memory is readable afterward; they do not certify a 100 ms write
budget or persistence under forced termination. No adapter teardown timer is added.

Lifetime verification checks the exact published CLI artifacts against the audited
release and requires the standard CLI entry point. Custom SDK launchers and new
dsh releases are deliberately unverified until supported. This is a pinned-source
audit, not a probe of every plugin in a running profile; a plugin that calls
`process.exit()` can still bypass cleanup. The full-profile regression boots the
published CLI and exercises cancellation during exit in native and PTC mode;
it does not certify every plugin combination or forced termination.

To remove the adapter from the evaluation profile:

```sh
dsh plugin --profile osi-eval remove @whollymindless/dsh-self-improvement
```

## Current scope

- Fourteen engine memory tools, through dsh's native registry and executor.
- Session identity, explicit project/global memory writes, recall, and system
  context injection. No process-directory fallback for an unidentified tool caller.
- Successful tool evidence; failed reads do not satisfy write grounding.
- Tracked handler cleanup on cooperative plugin disposal, with no extra deadline.
- Background capture through native transcript projections and model preparation,
  including timeout/cancellation and safe fixed provider-error diagnostics.
- Scoped anchors in native model compaction, preserving dsh's own checkpoint flow.
- No tool-result pulls, native memory slash commands, or usage
  receipts yet. No guarantee of cleanup after forced termination.

The next implementation is the remaining delivery interfaces, alongside broader
lifecycle and shared-store validation.
Automatic capture now has native, package, full-profile and live-model coverage; this repository
does not claim everyday-use readiness or a published npm release.
