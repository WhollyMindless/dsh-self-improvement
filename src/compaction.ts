import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-compaction';
import type { GenerateOptions } from '@deepseek-ai/dsh-llm';
import type { LifecycleHandlers } from 'opencode-self-improvement/host';

/** Preserve dsh's summarizer and cached prefix; add only a trailing instruction. */
export function registerCompaction(ctx: Context, handlers: LifecycleHandlers,
  closing: () => boolean, track: <T>(work: Promise<T>) => Promise<T>) {
  const prepared = new Set<string>();
  const pending = new Map<string, Promise<void>>();
  const release = [ctx.on('llm/stream', async function* (request: GenerateOptions<string>, next) {
    if (request.purpose !== 'compaction' || closing()) { yield* next(); return; }
    const session = ctx.sessions.list().find(s => s.id === request.sessionId);
    // No process-directory fallback: an unidentified request receives no anchors.
    if (!session?.header.cwd) { yield* next(); return; }
    request.signal?.throwIfAborted();
    await pending.get(session.id);
    handlers.identity({ sessionID: session.id, directory: session.header.cwd });
    const anchors: string[] = [];
    await track(handlers.compact({ sessionID: session.id, phase: 'prepare',
      capture: false, transcript: undefined, appendSystem: text => anchors.push(text) }));
    request.signal?.throwIfAborted();
    if (closing()) throw new Error('Memory adapter is shutting down');
    prepared.add(session.id);
    // The native backend owns this mutable envelope. Its history entries can be
    // frozen/reused: never mutate them or prepend to the cache-aligned prefix.
    if (anchors.length) request.messages = [...request.messages,
      { role: 'user', content: [{ type: 'text', text: anchors.join('\n\n') }] }];
    yield* next();
  }, { prepend: true }), ctx.on('session/event', (session, event) => {
    if (event.type !== 'compaction/end' || !prepared.delete(session.id) || closing()) return;
    // A model answer alone is not a committed summary. Failed native compactions
    // must not complete core bookkeeping or invalidate its context epoch.
    if (event.data.error !== undefined) return;
    handlers.identity({ sessionID: session.id, directory: session.header.cwd });
    const prior = pending.get(session.id) ?? Promise.resolve();
    const work = track(prior.then(() => handlers.compact({ sessionID: session.id,
      phase: 'complete', capture: false, transcript: undefined })));
    pending.set(session.id, work);
    const clear = () => { if (pending.get(session.id) === work) pending.delete(session.id); };
    void work.then(clear, clear);
  })];
  return {
    async settled(sessionID: string) { await pending.get(sessionID); },
    dispose() { for (const off of release) off(); prepared.clear(); },
  };
}
