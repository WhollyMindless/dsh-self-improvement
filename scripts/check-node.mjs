// Keep this dependency-free so unsupported runtimes get an actionable error.
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 24 || (major === 24 && minor < 9)) {
  console.error('ocsi-dsh requires Node >=24.9.0 (tested: 24.15.0). Switch Node versions before installing, building or testing; see .nvmrc.');
  process.exit(1);
}
