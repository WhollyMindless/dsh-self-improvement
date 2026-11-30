# Installed CLI and live-provider validation

Evaluation date: 2026-11-29 America/Denver (2026-11-30 UTC).

## Environment

- Windows, Node `24.15.0`, npm `11.13.0`, pnpm `11.28.5`.
- Published dsh CLI and SDK client `0.2.2-rc.5`, standard CLI entry point.
- Adapter packed and installed using dsh's plugin manager, in an isolated SDK
  profile. The engine peer was installed directly from the documented
  `9a90973f5d5688401f19f0a0398168b84c567bc3` source archive.
- Separate temporary repositories, dsh home, sessions and engine store.
- User-authorized self-hosted OpenAI-compatible provider from the existing
  OpenCode configuration, model `nvidia/Qwen3.8-Flash-Next-NVFP4`.
- Instruct route: dsh reasoning `off`, mapped to wire effort `none`; conversation
  output cap 2,048 tokens. Provider credentials stayed in the child environment.
- Request budget 1,800,000 ms; provider idle budget 600,000 ms. Capture used the
  same request budget. Slow inference was allowed; no adapter timeout was added.

## Observed results

The synthetic repository fixture declared a durable package-manager convention.
The user prompt requested a file read and explanation, explicitly without manual
memory-tool calls. After the turn, the harness stayed open for background capture.

| Check | Native execution | PTC execution |
| --- | --- | --- |
| Full profile boot and memory interface exposure | Passed: 14 function tools | Passed: generated SDK declarations |
| Real repository read | Passed | Passed through nested PTC dispatch |
| Background extraction and promotion | Passed | Passed |
| Conversation model requests | 2 | 2 |
| Additional capture requests | 1, tool-free | 1, tool-free |
| Conversation turn elapsed | 15.69 s | 21.19 s |
| Capture inference elapsed | 2.85 s | 3.54 s |
| SDK close after capture receipt | 54 ms | 56 ms |

These are two sample turns, not an overhead benchmark or a latency guarantee.
Provider waiting/generation dominates the reported request times. Local writes
completed after the response, before the observed capture-finish receipt.

In native mode, a fresh CLI process using the same repository/store received the
saved fact in its **first outgoing system context**, without reading files or
calling recall tools. A fresh CLI process in a different repository received
neither that fact nor the persistent-memory digest. These checks inspected the
outgoing context; a model mentioning a common package-manager name alone would
not establish either memory delivery or a privacy failure. Capture was disabled
for these recall/isolation probes to avoid adding unrelated extraction requests.

An evaluation-only LLM observer retained request purpose/counts, timestamps,
finish categories and boolean context checks. It did not log prompts, responses,
memory bodies, headers or credentials. Session transcripts and the synthetic
memory fixture remained only in the ignored, isolated evaluation directories.

## Regression coverage added

Run `npm run check` and `npm run test:profile`. The latter reproduces the full
plugin-manager install and SDK-profile lifecycle using scripted inference,
without a live account or secrets. It tests native and PTC mode independently:

1. Read the real fixture through the native file tool and auto-capture its fact.
2. Restart, assert first-request context, and dispatch `memory_recall` through the
   selected executor (nested PTC when enabled).
3. Start in a foreign repository and assert absence from outgoing context.
4. Hold capture in flight, close the real CLI, and require both cancellation and
   a `host_shutdown` evidence receipt.

The six smaller native/package tests and all eight full-profile scenarios passed
locally on Windows. CI runs both suites on Windows and Linux.

## Follow-up: native compaction

The next implementation added anchor preparation and completion through dsh's
native compaction path. A live `/compact` on the same isolated local-provider
profile completed successfully. The outgoing summary request carried the durable
memory anchor as a trailing instruction. There was one native summary request,
no extra capture request, one committed summary and no compaction failure. The
summary inference took 11.23 seconds; the SDK close afterward took 70 ms. The
30-minute request budget remained in place.

Regression coverage now includes seven smaller tests and twelve full-profile
scenarios. The new native/PTC scenarios run two consecutive `/compact` commands,
preserve earlier file details through the native checkpoint, reject foreign-project
anchors, and retry after a scripted failure. Failure produces no core compaction
completion receipt; success produces one. Removing anchor delivery fails the
translation test. The earlier six/eight counts above describe the initial trial.

## Limits

The live trial exercised manual compaction. Automatic compaction uses the same
native summary request seam, but a live context-pressure trigger was not exercised.

This validates the pinned SDK profile and selected provider route. It does not
validate the interactive web UI, every thinking configuration, every provider,
forced process termination, or arbitrary profile/plugin combinations. Missing
adapter capabilities remain listed in DEVELOPMENT.md. No user configuration or
normal memory store was changed.
