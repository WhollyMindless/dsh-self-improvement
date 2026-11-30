// Test-only provider at the native LLM waterfall. The profile still prepares
// its declared model and runs its real tools, projections and shutdown path.
import assert from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
export const name = 'profile-test-provider';
export const inject = ['llm'];
export const fact = 'For the azurite workspace, always use pnpm to install dependencies and run project scripts.';
const text = function* (value) {
  yield { type: 'block-start', index: 0, blockType: 'text' };
  yield { type: 'text-delta', index: 0, text: value };
  yield { type: 'block-end', index: 0, block: { type: 'text', text: value } };
  yield { type: 'finish', reason: { kind: 'stop' } };
};
export function apply(ctx, config) {
  const record = event => appendFileSync(config.records, JSON.stringify({ event }) + '\n');
  let calls = 0;
  ctx.on('llm/stream', async function* (request) {
    if (request.purpose === 'osi-memory-capture') {
      assert.equal(request.tools, undefined);
      assert.equal(request.system, undefined);
      assert.equal(request.messages.length, 1);
      assert.equal(request.messages[0].role, 'user');
      record('capture_started');
      if (config.scenario === 'shutdown') {
        await new Promise(resolve => {
          if (request.signal.aborted) resolve();
          else request.signal.addEventListener('abort', resolve, { once: true });
        });
        record('capture_cancelled');
        request.signal.throwIfAborted();
      }
      yield* text(JSON.stringify([{ type: 'preference', scope: 'build', content: fact, status: 'settled', kw: ['azurite', 'pnpm'] }]));
      return;
    }
    const system = JSON.stringify(request.messages.filter(m => m.role === 'system'));
    if (config.mode === 'native') {
      assert.equal(request.tools.filter(t => t.name.startsWith('memory_')).length, 14);
    } else {
      assert.deepEqual(request.tools.map(t => t.name), ['run_code']);
      assert.ok(system.includes('memory_remember'));
      assert.ok(system.includes('memory_recall'));
    }
    if (config.scenario === 'recall') {
      assert.ok(system.includes(fact), 'saved fact must reach the first outgoing request after restart');
      record('memory_in_system');
    } else if (config.scenario === 'foreign') {
      assert.ok(!system.includes(fact), 'foreign project must not receive the fact');
      assert.ok(!system.includes('Persistent memory (opencode-self-improvement)'));
      record('foreign_isolated');
    }
    if (calls++ === 0 && config.scenario !== 'foreign') {
      const name = config.scenario === 'recall' ? 'memory_recall' : 'read';
      const args = name === 'read' ? { file_path: 'README.md' } : { query: 'azurite pnpm', max: 20 };
      const call = { type: 'tool-call', id: 'profile-tool-call', name: config.mode === 'ptc' ? 'run_code' : name,
        arguments: JSON.stringify(config.mode === 'ptc'
          ? { description: 'Check project convention', code: `return await tools.${name}(${JSON.stringify(args)})` } : args) };
      yield { type: 'block-start', index: 0, blockType: 'tool-call' };
      yield { type: 'tool-call-delta', index: 0, id: call.id, name: call.name, argumentsDelta: call.arguments };
      yield { type: 'block-end', index: 0, block: call };
      yield { type: 'finish', reason: { kind: 'tool-calls' } };
      return;
    }
    if (config.scenario !== 'foreign') {
      assert.ok(JSON.stringify(request.messages.filter(m => m.role === 'tool')).includes(fact), 'real tool result must contain the fact');
      record(config.scenario === 'recall' ? 'recalled_via_tool' : 'read_grounded');
    }
    yield* text('The azurite repository uses pnpm for dependency installation and project scripts. '
      + 'This is a durable repository convention that applies to future work. '
      + 'I have read and understood the project documentation. No source files have been changed during this evaluation.');
  });
}
