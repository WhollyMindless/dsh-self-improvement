import type { Context } from '@deepseek-ai/cordis';
import type { Agent } from '@deepseek-ai/dsh-agent';
import type {} from '@deepseek-ai/dsh-tools';
import type {} from '@deepseek-ai/dsh-system-prompt';
import type {} from '@deepseek-ai/dsh-session';
import type { MemoryHost, LifecycleHandlers, MemorySetupOptions } from 'opencode-self-improvement/host';
import { tsImport } from 'tsx/esm/api';

export const name = 'dsh-self-improvement';
export const inject = ['tools', 'systemPrompt', 'sessions'];
export const EXPECTED_API_VERSION = '0.1.0';

export interface Config {
  directory?: string;
  options?: MemorySetupOptions['options'];
}

/** Initial tools/context slice. Capture remains explicitly unavailable. */
export async function apply(ctx: Context, config: Config = {}): Promise<void> {
  if (config.options?.autoCapture === true) {
    throw new Error('dsh adapter prototype does not support automatic capture yet');
  }
  // The engine ships TypeScript; scope transpilation to this import instead of
  // depending on the host launcher having installed a global TS loader.
  const engine: typeof import('opencode-self-improvement/host') =
    await tsImport('opencode-self-improvement/host', import.meta.url);
  engine.assertAdapterApiVersion(EXPECTED_API_VERSION);
  let handlers: LifecycleHandlers | undefined;
  let closing = false;
  const unregister: Array<() => void> = [];
  const active = new Set<Promise<unknown>>();
  function track<T>(work: Promise<T>): Promise<T> {
    active.add(work);
    void work.then(() => active.delete(work), () => active.delete(work));
    return work;
  }
  const identity = (agent: Agent) => handlers?.identity({
    sessionID: agent.id, directory: agent.session.header.cwd,
  });
  const host: MemoryHost = {
    apiVersion: EXPECTED_API_VERSION,
    harness: 'dsh',
    capabilities: {
      tools: true, identityEvents: true, usageReceipts: false,
      toolEvents: true, promptEvents: true,
      context: { system: true, toolResults: false, observedToolResults: false,
        promptDependentCache: 'unknown' },
      compaction: 'unavailable',
      shutdown: { cooperative: 'best-effort', forcedExit: 'no-cleanup' },
    },
    tools: {
      directories: { async fromSession(id) {
        // Never fall back to process.cwd() for an unidentified session.
        return ctx.sessions.list().find(session => session.id === id)?.header.cwd;
      } },
      async registerTools(register) {
        register({ add(tool) {
          unregister.push(ctx.tools.register({
            name: tool.name, description: tool.description,
            parameters: JSON.parse(JSON.stringify(tool.input)),
            output: { schema: { type: 'string' },
              render: (_args, value) => [{ type: 'text', text: String(value) }] },
            async execute(args, exec) {
              if (closing) throw new Error('Memory adapter is shutting down');
              exec.signal.throwIfAborted();
              if (!exec.agent) throw new Error('Memory tools require a dsh session');
              identity(exec.agent);
              return track(tool.execute(args, {
                sessionID: exec.agent.id, callID: exec.callId,
              }).then(result => result.content));
            },
          }));
        } });
      },
    },
    lifecycle: { async register(value) {
      handlers = value;
      unregister.push(ctx.on('tools/execute', async (exec, next) => {
        if (closing || !exec.agent) return next();
        return track((async () => {
          identity(exec.agent!);
          const event = { sessionID: exec.agent!.id, callID: exec.callId, tool: exec.name };
          await value.beforeTool(event);
          const result = await next();
          const output = result.value;
          const exitCode = exec.name === 'bash' && output && typeof output === 'object'
            && 'exitCode' in output && typeof output.exitCode === 'number'
            ? output.exitCode : undefined;
          // A failed read must not establish grounding. Failed shell results
          // still supply failure evidence to the engine's write gates.
          if (result.isError && !(exitCode !== undefined && exitCode !== 0)) return result;
          // This slice observes evidence only; it does not mutate native results.
          const text = result.content.filter(part => part.type === 'text')
            .map(part => part.text).join('\n');
          await value.afterTool({ ...event, args: exec.arguments, text,
            metadata: exitCode === undefined ? {} : { exitCode }, appendResult: () => false });
          return result;
        })());
      }));
      unregister.push(ctx.on('agent/pre-step', async (event, next) => {
        if (closing) return next();
        return track((async () => {
          identity(event.agent);
          for (const message of event.messages) {
            if (message.source.kind !== 'user') continue;
            const text = message.content.filter(part => part.type === 'text')
              .map(part => part.text).join('\n');
            await value.prompt({ sessionID: event.agent.id, text });
          }
          return next();
        })());
      }));
      unregister.push(ctx.on('system-prompt/assemble', async (_assembly, context, next) => {
        const assembly = await next();
        const agent = context.scope as Agent | undefined;
        if (closing || !agent?.session?.header || !agent.id) return assembly;
        return track((async () => {
          identity(agent);
          await value.context({ sessionID: agent.id, observedResults: [],
            appendSystem(text) {
              assembly.sections.push({ name: 'osi-memory', text, interpolate: false });
            },
          });
          return assembly;
        })());
      }));
      return { async dispose() {
        closing = true;
        for (const release of unregister.splice(0)) release();
        await Promise.allSettled([...active]);
        handlers = undefined;
      } };
    } },
    capture: { subscribedEvents: [] },
  };
  const runtime = await engine.setupMemory(host, {
    directory: config.directory,
    options: { ...config.options, autoCapture: false },
  });
  ctx.effect(() => () => runtime.dispose());
}
