# Adapter boundaries

This repository is an experimental, independent dsh adapter for
opencode-self-improvement. Read README.md and DEVELOPMENT.md before changes.

- Import the memory engine only through its public /host or /status exports.
- Never import another harness adapter or private engine source paths. Do not
  share implementation code between adapters; memory policy stays in the engine.
- Pin tested engine and dsh revisions. The adapter owns its expected API version.
- Do not describe tools-only support as complete. Context injection and automatic
  capture are required for product readiness. Report unavailable capabilities.
- Test native Cordis dispatch and the installed package, not just stub callbacks.
- Never log memory contents, transcripts, credentials, or raw provider errors.
- No teardown timers. Verify host lifecycle guarantees before enabling capture.
- Do not publish to npm or claim stable compatibility without explicit approval.
