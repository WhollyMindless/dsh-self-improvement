# dsh self-improvement adapter

An experimental, independently maintained adapter connecting
[DeepSeek Harness (dsh)](https://github.com/deepseek-ai/deepseek-harness) to
[opencode-self-improvement](https://github.com/abogartz/opencode-self-improvement).

**Experimental: tools, system-context injection, and background automatic capture
work through the native dsh interfaces.** Capture enables by default only when the
pinned CLI's installed shutdown implementation verifies. An unknown or modified
launcher leaves capture disabled, with a warning and evidence receipt; manual
tools and context remain available. Native compaction integration is still missing.
This is not yet a complete replacement for the OpenCode, Pi, or oh-my-pi integrations.

The engine is accessed only through its experimental public `/host` entry point.
No other adapter's implementation is imported or copied. The engine retains
ownership of storage, write gates, recall, scope, and memory policy.

Tracking: [upstream issue #621](https://github.com/abogartz/opencode-self-improvement/issues/621).
The public API is under review in
[#601](https://github.com/abogartz/opencode-self-improvement/pull/601); this repository
does not imply upstream acceptance of an external-adapter distribution model.

## Development baseline

| Component | Pinned baseline |
| --- | --- |
| dsh and its SDK packages | `0.2.2-rc.5` |
| Cordis | `4.1.0` |
| Engine | commit `9a90973f5d5688401f19f0a0398168b84c567bc3` from #601 |
| Adapter API | exact `0.1.0` |
| Node | dsh requires `>=24.9.0`; locally tested with `24.15.0` |

The engine dependency is a pinned public source archive, not a local checkout or
an unpublished file on the author's machine. Its package version is `0.41.1`, but
the npm release with that number does **not** provide this experimental API.
Do not replace the dependency with `opencode-self-improvement@0.41.1`.
See [DEVELOPMENT.md](DEVELOPMENT.md) for source references, test coverage, and gaps.

## Build and verify

Install Node and Git, then:

```sh
git clone https://github.com/WhollyMindless/dsh-self-improvement.git
cd dsh-self-improvement
npm ci
npm run check
npm pack
```

`npm run check` typechecks both the adapter and its tests, then exercises real
Cordis/session/system-prompt/tool-executor packages and the real dsh agent loop.
It asserts what reaches a scripted provider, not just an intermediate prompt.
It also installs the packed adapter outside the checkout and repeats native
tools, agent-loop and capture scenarios under plain Node, without a global TS loader. A separate public-API host
reads dsh's project memory and writes a global preference that a restarted dsh
process injects, while a foreign project cannot read the project memory.
The tests use temporary memory stores and scripted tool results; no inference
service or API key is used.

The engine currently distributes TypeScript. The adapter loads its public entry
point using a scoped `tsx` import. Bun is not needed to run this adapter. The
development typecheck still needs Bun declarations because the engine's public
TypeScript export reaches source containing Bun types. npm may warn about the
engine's OpenTUI dependency requiring a newer Node; this prototype does not load
the OpenCode TUI. These packaging details need resolution before a stable release.

## Experimental installation

Use **dsh `0.2.2-rc.5`** and an isolated profile and memory store for evaluation.
From the built checkout, dsh's documented bundle installation flow is:

```sh
dsh --profile osi-eval --from-default-profile web --dump-config
dsh plugin --profile osi-eval add ./whollymindless-dsh-self-improvement-0.0.1.tgz
dsh --profile osi-eval --dump-config
dsh --profile osi-eval
```

The tarball includes `cordis.patch.yml` and `dsh.bundle` metadata so the profile
loader can activate the plugin. The first command initializes a dedicated profile
from the shipped web template; run it only when creating/resetting this evaluation
profile. Plain package installation does not itself test a full dsh CLI session:
automated coverage exercises native components, the real agent loop, and the
installed package with a scripted provider. Live-provider and profile-composition
validation are still required before recommending this for everyday use.

Set `OPENCODE_MEMORY_DIR` before starting dsh to choose the store. For example in
PowerShell, `$env:OPENCODE_MEMORY_DIR = Join-Path $env:TEMP 'dsh-memory-eval'`.
Leave it unset to use the engine's normal store, or point each harness to the same
chosen store when intentionally sharing memory. Project ownership comes from the
dsh session's working directory and the engine's repository identity rules;
the harness name does not partition memories. Explicit global memories are shared
across projects. Project memories remain limited to their repository.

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

Capture starts from a committed, successfully completed `turn/end`, not the
non-final `agent/turn-stopping` callback. It runs in the background and snapshots
public conversation text and session ownership at that boundary. Thinking, tool
results, synthetic summaries and injected instructions are excluded from that
transcript. Compaction does not renumber its capture cursor.

The pinned CLI allows at most five seconds for **all** application cleanup and
can exit immediately on a repeated interrupt. Shutdown stops admission, cancels
unfinished inference, reports skipped queued work, and joins admitted local
writes. There is no added cleanup timer. A provider may ignore cancellation and
continue remote work or billing; its late answer cannot be saved. Forced exit can
bypass cleanup. In particular, an immediate-exit or single-shot session cannot
rely on a final automatic capture. Use an awaited manual memory write when that
guarantee is needed.

Lifetime verification checks the exact published CLI artifacts against the audited
release and requires the standard CLI entry point. Custom SDK launchers and new
dsh releases are deliberately unverified until supported. This is a pinned-source
audit, not a probe of every plugin in a running profile; a plugin that calls
`process.exit()` can still bypass cleanup. The capture tests use the real native
loop and published CLI artifacts without booting a complete CLI profile or using
live credentials.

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
- No compaction anchors, tool-result pulls, native slash commands, or usage
  receipts yet. No guarantee of cleanup after forced termination.

The next validation is a complete installed CLI profile with a live provider,
followed by native compaction anchors and the remaining delivery interfaces.
Automatic capture now has native and package regression coverage; this repository
does not claim everyday-use readiness or a published npm release.
