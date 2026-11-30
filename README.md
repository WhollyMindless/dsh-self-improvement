# dsh self-improvement adapter

An experimental, independently maintained adapter connecting
[DeepSeek Harness (dsh)](https://github.com/deepseek-ai/deepseek-harness) to
[opencode-self-improvement](https://github.com/abogartz/opencode-self-improvement).

**Prototype: tools and system-context injection work through the real dsh agent loop.
Automatic capture and compaction integration are not implemented.** This is not
yet a complete replacement for the OpenCode, Pi, or oh-my-pi integrations.
Setting `options.autoCapture: true` fails explicitly instead of pretending capture
is enabled. The default in this prototype is disabled.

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
It also installs the packed adapter outside the checkout and repeats both native
scenarios under plain Node, without a global TS loader. A separate public-API host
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
This does not imply automatic extraction from conversation is running.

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
- No automatic capture, compaction anchors, tool-result pulls, native slash
  commands, usage receipts, or verified shutdown guarantee yet.

The next step is to verify dsh's settled-turn, transcript, model/auth, compaction,
and shutdown contracts, then implement capture with native lifecycle tests.
The pinned CLI has a five-second application shutdown ceiling; an awaited Cordis
disposer alone does not prove an inference request can finish within that grant.
Automatic capture is required for product readiness; it is not an optional final
polish item. No npm release is published by this repository.
