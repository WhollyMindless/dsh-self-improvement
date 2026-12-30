import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { CaptureLifetime } from 'opencode-self-improvement/host';

// dsh has no public API for its shutdown limit. Its launcher gives the whole
// application 5 s, then exits. Every build renames and rebuilds the launcher
// files, but this controller's source has been the same since 0.1.7-rc.2.
// Audit that code and its one caller, so a new dsh release keeps capture only
// while its shutdown behavior is unchanged.
const CONTROLLER = '3b0fefe46d9e9c8bdf0ea27059cde511878267ab82beecd1f8f664f6aedb3f07';

/** No private host imports/execution. An unfamiliar launcher disables capture. */
export async function installedLifetime(): Promise<CaptureLifetime> {
  if (!process.argv[1]) throw new Error('Unverified dsh launcher');
  // The launcher is usually a symlink (npm/nvm bin shims point into
  // lib/node_modules). Resolve it before building the resolver: module
  // resolution from the symlink's own directory walks up to bin/ and never
  // reaches lib/node_modules, so a raw argv[1] fails to resolve the package.
  const entry = await realpath(process.argv[1]);
  const require = createRequire(entry);
  const manifest = require.resolve('@deepseek-ai/dsh/package.json');
  const lib = join(dirname(manifest), 'lib');
  if (entry !== await realpath(join(lib, 'bin.js'))) {
    throw new Error('Unverified dsh launcher');
  }
  const read = (file: string) => readFile(join(lib, file), 'utf8');
  const verify = async () => {
    if (JSON.parse(await readFile(manifest, 'utf8')).name !== '@deepseek-ai/dsh') {
      throw new Error('Unverified dsh release');
    }
    // bin.js -> bin-<build>.js (absent before 0.2.2-rc.2) -> profile-boot.js
    // -> profile-boot-<build>.js, which holds the controller.
    let launcher = await read('bin.js');
    const main = /import\("\.\/(bin-[\w-]+\.js)"\)/.exec(launcher)?.[1];
    if (main) launcher = await read(main);
    const boot = /from "\.\/(profile-boot-[\w-]+\.js)"/.exec(await read('profile-boot.js'))?.[1];
    if (!boot || !launcher.includes('import("./profile-boot.js")')) {
      throw new Error('Unverified dsh launcher');
    }
    const source = await read(boot);
    const controller = /\/\/#region lib\/types\/process-shutdown\.js\n[\s\S]*?\n\/\/#endregion\n/.exec(source)?.[0] ?? '';
    const uses = source.replace(controller, '').match(/createProcessShutdown\b.*/g) ?? [];
    if (createHash('sha256').update(controller).digest('hex') !== CONTROLLER
      || uses.length !== 1 || uses[0] !== 'createProcessShutdown(dispose);') {
      throw new Error('Unverified dsh shutdown implementation');
    }
    return { shutdownGrantMs: 5_000 };
  };
  await verify();
  return { shutdownGrantMs: 5_000, verify };
}
