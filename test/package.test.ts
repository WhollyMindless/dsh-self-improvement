import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { cliFixture } from './helpers/cli.js';

test('packed adapter installs outside checkout and runs under plain Node', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-package-'));
  const npmCli = process.env.npm_execpath;
  assert.ok(npmCli, 'Run with npm test so the native npm CLI entry point is available');
  const npm = (args: string[], cwd: string) => execFileSync(process.execPath, [npmCli, ...args], {
    cwd, encoding: 'utf8', timeout: 180_000, stdio: 'pipe',
  });
  try {
    const packed = JSON.parse(npm(['pack', '--ignore-scripts', '--json', '--pack-destination', root], process.cwd()))[0];
    assert.ok(packed.files.some((f: { path: string }) => f.path === 'cordis.patch.yml'));
    assert.ok(!packed.files.some((f: { path: string }) => /(^|\/)(test|node_modules|\.artifacts)\//.test(f.path)));
    const source = JSON.parse(readFileSync('package.json', 'utf8'));
    // The experimental API is not in the same-version npm release. Install
    // this direct peer explicitly; pnpm rejects transitive source archives.
    assert.equal(source.dependencies['opencode-self-improvement'], undefined);
    assert.equal(source.peerDependencies['opencode-self-improvement'], '0.41.1');
    const engine = `opencode-self-improvement@${source.devDependencies['opencode-self-improvement']}`;
    writeFileSync(join(root, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
    npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', join(root, packed.filename),
      engine,
      '@deepseek-ai/dsh-tool-executor-native@0.2.2-rc.5', '@deepseek-ai/dsh-agent-loop@0.2.2-rc.5',
      '@deepseek-ai/dsh-session-projection@0.2.2-rc.5'], root);
    const manifest = JSON.parse(readFileSync(join(root, 'node_modules/@whollymindless/dsh-self-improvement/package.json'), 'utf8'));
    assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml');
    // Compile only the test driver. The installed adapter loads its TS engine
    // itself: no global --import tsx or source-checkout aliases in this process.
    await build({ entryPoints: ['test/fixtures/native.ts'], outfile: join(root, 'scenario.mjs'), format: 'esm', platform: 'node', packages: 'external' });
    execFileSync(process.execPath, [join(root, 'scenario.mjs')], {
      cwd: root, timeout: 60_000, stdio: 'pipe',
      env: { ...process.env, DSH_ADAPTER_TEST_ROOT: root, OPENCODE_MEMORY_DIR: join(root, 'memory'),
        DSH_ADAPTER_MODULE: '@whollymindless/dsh-self-improvement' },
    });
    const loopRoot = join(root, 'agent-loop');
    mkdirSync(loopRoot);
    await build({ entryPoints: ['test/fixtures/agent-loop.ts'], outfile: join(root, 'agent-loop.mjs'), format: 'esm', platform: 'node', packages: 'external' });
    execFileSync(process.execPath, [join(root, 'agent-loop.mjs')], {
      cwd: root, timeout: 60_000, stdio: 'pipe',
      env: { ...process.env, DSH_ADAPTER_TEST_ROOT: loopRoot, OPENCODE_MEMORY_DIR: join(loopRoot, 'memory'),
        DSH_ADAPTER_MODULE: '@whollymindless/dsh-self-improvement' },
    });
    const captureRoot = join(root, 'capture');
    mkdirSync(captureRoot);
    const cli = cliFixture(root);
    await build({ entryPoints: ['test/fixtures/capture.ts'], outfile: join(root, 'capture.mjs'), format: 'esm', platform: 'node', packages: 'external' });
    execFileSync(process.execPath, [join(root, 'capture.mjs')], {
      cwd: root, timeout: 60_000, stdio: 'pipe',
      env: { ...process.env, DSH_ADAPTER_TEST_ROOT: captureRoot, OPENCODE_MEMORY_DIR: join(captureRoot, 'memory'),
        DSH_CAPTURE_TEST_CLI: cli, DSH_ADAPTER_MODULE: '@whollymindless/dsh-self-improvement' },
    });
  } finally {
    assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep));
    rmSync(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  }
});
