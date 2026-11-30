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
| Prompt observation | `agent/inbox/claimed`, joined before context delivery | Only actual user-source text messages; `agent/pre-step` is too late for that request's system assembly |
| Context | `system-prompt/assemble` | Appends a non-interpolated section; later assembly transforms may change delivery |
| Evidence | `tools/execute` wrapper | Observes this dispatch result; final-result transformations and native shell metadata need more coverage |
| Cleanup | Cordis effect disposer | Stops admission, unregisters, joins tracked work, then engine disposal |
| Capture | No subscriptions or model binding | Disabled and reported as unavailable |
| Compaction / usage | Unavailable | Not implemented |

The capability declaration deliberately promises only best-effort cooperative
shutdown and no forced-exit cleanup. Joining this plugin's work does not establish
that every dsh application profile will await it before exiting.

The first real-agent test exposed a semantic error in the original prototype:
the loop assembles its system prompt before emitting `agent/pre-step`. Updating
the engine's prompt query there meant the first request received the memory
instructions but not the matching fact. Inbox claims occur before assembly. The
adapter now queues their asynchronous prompt updates per session and awaits that
queue before asking the engine for context. This preserves synchronous notification
semantics without sending the request ahead of the update.

Two lifecycle facts constrain the next capture implementation:

- The pinned CLI's
  [`process-shutdown.ts`](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/apps/cli/src/process-shutdown.ts)
  enforces a **5,000 ms whole-application shutdown ceiling** and escalates a repeated
  interrupt immediately. This is an observed host limit, not an adapter timeout.
  The pinned memory engine defaults its capture request budget to 60,000 ms.
  We cannot advertise unlimited cleanup merely because Cordis awaits disposers.
- `agent/turn-stopping` is awaited but is not the final turn boundary. Another
  listener can steer a second step. The regression test sees two stopping events
  and one durable `turn/end`. Conversely, `session/event` is a synchronous
  notification and cannot by itself hold the host open for asynchronous capture.

These are source-verified constraints, with the stopping-event behavior exercised
through the native loop. There is not yet an install-time CLI lifetime verifier.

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

`test/fixtures/agent-loop.ts` uses the real agent registry, agent loop, and LLM
service with a scripted provider. The model requests and tool calls follow dsh's
normal route. Assertions cover memory tools presented to the model, a gated write
made by the model, matching memory in the next session's first outgoing request,
foreign-project isolation, the non-final stopping notification, and disposal
waiting for an in-flight read. Omitting the adapter's cleanup join was tested as
a mutation and fails the disposal assertion. The original late prompt hook fails
the outgoing-request assertion.

`test/agent-loop.test.ts` also runs a second independent public-API host in another
process: it reads the dsh-written project memory, confirms foreign-project denial,
and writes a global preference. A fresh real dsh loop then injects that preference.
This is a shared-store round trip across different host implementations and
processes; it is not a live OpenCode or Pi integration run.

Test subprocesses isolate engine state and close the engine's process-lifetime
SQLite lock handles before removing temporary files on Windows. No user store,
credentials, or live model is involved. CI runs on Windows and Linux.

## Work remaining before product readiness

1. Run an installed bundle through dsh's real profile loader, including PTC mode
   and a live provider. Native agent-loop and outgoing-request tests now pass in
   both the checkout and an independently installed package.
2. Add native OpenCode/Pi shared-store checks. The independent public-API reference
   host round trip now passes, including restart and repository isolation.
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
