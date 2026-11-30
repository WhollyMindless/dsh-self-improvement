import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { transform } from 'esbuild';

test('adapter API expectation is an owned literal, independent of the installed engine', async () => {
  // Compile away comments and type-only imports before inspecting the declaration.
  // The behavioral package test independently checks rejection by the real engine.
  for (const file of readdirSync('src').filter(name => name.endsWith('.ts'))) {
    const { code } = await transform(readFileSync(`src/${file}`, 'utf8'), { loader: 'ts', format: 'esm' });
    assert.doesNotMatch(code, /\bADAPTER_API_VERSION\b/, `${file} must not adopt the engine's advertised version`);
    if (file === 'index.ts') {
      assert.match(code, /\bconst EXPECTED_API_VERSION = "0\.1\.0";/,
        'the expected contract must be a literal owned by this adapter');
    }
  }
  const adapter = await import('../dist/index.js');
  assert.equal(adapter.EXPECTED_API_VERSION, '0.1.0');
  assert.match(readFileSync('README.md', 'utf8'), /\| Adapter API \| exact `0\.1\.0` \|/);
});
