# Development notes

## Revisions used

Initial work used dsh tag
[`dsh-v0.2.2-rc.5`](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.5),
commit `9c2670d3bce5275e0d1610272958121af87787bb`, and the corresponding npm SDK
packages. Cordis is `4.1.0`.

The memory engine pin is
[`9a90973f`](https://github.com/WhollyMindless/opencode-self-improvement/commit/9a90973f5d5688401f19f0a0398168b84c567bc3),
the experimental public API branch after merging upstream main `d7521e6f`.
`assertAdapterApiVersion('0.1.0')` runs before registration or store setup.
Any change to the engine or host pin requires rerunning native and package tests.

## Implemented boundary

`src/index.ts` maps native dsh services/events to the public `MemoryHost` ports.
The engine handles memory decisions; this adapter supplies identity and delivery.

| Engine port | Native dsh surface | Current limit |
| --- | --- | --- |
| Tool registration | `ctx.tools.register` | JSON schemas cloned to lossless plain JSON |
| Tool execution | native executor's `ToolExecution` | Session required; pre-aborted calls rejected |
| Identity | `agent.id`, `agent.session.header.cwd`, `ctx.sessions.list()` | No fallback to adapter/process directory for an unknown session |
| Prompt observation | `agent/pre-step` | Only actual user-source text messages |
| Context | `system-prompt/assemble` | Appends a non-interpolated section; later assembly transforms may change delivery |
| Evidence | `tools/execute` wrapper | Observes this dispatch result; final-result transformations and native shell metadata need more coverage |
| Cleanup | Cordis effect disposer | Stops admission, unregisters, joins tracked work, then engine disposal |
| Capture | No subscriptions or model binding | Disabled and reported as unavailable |
| Compaction / usage | Unavailable | Not implemented |

The capability declaration deliberately promises only best-effort cooperative
shutdown and no forced-exit cleanup. Joining this plugin's work does not establish
that every dsh application profile will await it before exiting.

Reference documents from the pinned dsh tree:

- [Plugin packaging and peer resolution](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/user/develop/basic/publish.md)
- [Extension points](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/cookbook/extension-cookbook.md)
- [Native tool execution](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/cookbook/adding-a-tool.md)

## Tests and their limits

`test/fixtures/native.ts` uses real Cordis, session storage, system-prompt assembly,
tool registration, native dispatch, and scoped event routing. It creates a minimal
agent-shaped object with a real session; it does not run the full agent driver or
make an inference request.

Assertions cover tool registration, lossless schemas, native dispatch, successful
gated writes, failed-read grounding rejection, ownerless-call rejection,
project/global visibility in another session, context injection, explicit capture
enablement rejection, and hook/tool removal on disposal.

`test/package.test.ts` packs this adapter, installs the tarball and pinned engine
into a temporary directory, and repeats that scenario under plain Node. This
guards against checkout-only imports, missing package files, and reliance on a
global TypeScript loader. SDK peers resolve from the installed dependencies.

Test subprocesses isolate engine state and close the engine's process-lifetime
SQLite lock handles before removing temporary files on Windows. No user store,
credentials, or live model is involved. CI runs on Windows and Linux.

## Work remaining before product readiness

1. Run an installed bundle through dsh's real profile loader and agent driver,
   including any PTC/native-tool modes and outgoing-request context preservation.
2. Add a reference public-API consumer round trip and native OpenCode/Pi shared-store
   checks. Current sharing assertions involve two dsh sessions and two repositories.
3. Bind the transcript and configured model/auth through public dsh services.
   Confirm which awaited event is truly settled: `agent/turn-stopping` can steer
   another step, while `session/event` notification alone is not an awaited capture
   lifetime. Preserve turn cursors through long sessions and compaction.
4. Verify lifecycle guarantees before enabling capture. Test queued capture,
   cancellation, shutdown joins, and unavailable-provider behavior; no invented
   shutdown grace interval or raw provider-error logging.
5. Add native compaction anchors, tool-result delivery/observation, shell failure
   evidence, and usage receipts where dsh supplies the necessary guarantees.
6. Settle release packaging after upstream #601 is accepted and the API is
   published. Replace the source archive pin with an exact released package, then
   test upgrades and incompatibility failures from a genuinely separate release.

This repository establishes a place to do that work. It does not claim those
remaining behaviors are implemented or that the public API is stable.
