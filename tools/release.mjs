#!/usr/bin/env node
// Puts the built package on a branch of its own, so apps can install it from git.
//
//   node tools/release.mjs [--branch release] [--push <remote>] [--skip-build] [--allow-dirty]
//
// The package lives in packages/design and its dist/ is not committed, so a
// git dependency on `main` would give an app the whole workspace and nothing
// built. The release branch holds only what npm would publish, at its root.
// Each release is one commit whose message names the source commit. Apps pin
// that commit:
//
//   npm i "git+https://github.com/lab255/designable.git#<sha printed below>"
//
// The commit is made without touching the checkout or its index. Nothing
// leaves the machine unless --push is given.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = join(root, 'packages/design');

const args = process.argv.slice(2);
const opt = { branch: 'release', push: null, skipBuild: false, allowDirty: false };
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--branch' && args[i + 1]) opt.branch = args[++i];
  else if (args[i] === '--push' && args[i + 1]) opt.push = args[++i];
  else if (args[i] === '--skip-build') opt.skipBuild = true;
  else if (args[i] === '--allow-dirty') opt.allowDirty = true;
  else fail(`Unknown or incomplete option: ${args[i]}`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
const git = (argv, { input, env } = {}) =>
  execFileSync('git', argv, { cwd: root, encoding: 'utf8', input, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'inherit'] }).trim();
const resolves = (ref) => {
  try {
    return execFileSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
};

const ref = `refs/heads/${opt.branch}`;
if (git(['branch', '--show-current']) === opt.branch) fail(`${opt.branch} is checked out. Release from a source branch.`);
const dirty = git(['status', '--porcelain']) !== '';
if (dirty && !opt.allowDirty) fail('The checkout has uncommitted changes, so this release could not be traced to a commit.\nCommit them first, or pass --allow-dirty for a trial.');

if (!opt.skipBuild) execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: source, stdio: 'inherit' });

// The manifest without what only this repository needs. npm builds a git
// dependency that has a build or prepare script, and installs its dev
// dependencies to do it: neither should happen in someone else's app.
const { scripts: _scripts, devDependencies: _dev, ...manifest } = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
if (JSON.stringify(manifest).includes('workspace:')) fail('The manifest depends on a workspace package, which does not exist outside this repository.');

const files = [];
const add = (path, from) => files.push([path, readFileSync(from)]);
files.push(['package.json', `${JSON.stringify(manifest, null, 2)}\n`]);
add('LICENSE', join(source, 'LICENSE'));
add('README.md', join(source, 'README.md'));
add('CHANGELOG.md', join(root, 'CHANGELOG.md'));
for (const entry of readdirSync(join(source, 'dist'), { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name);
  add(relative(source, path).split('\\').join('/'), path);
}

// Every path the manifest offers has to be in the release.
const released = new Set(files.map(([path]) => path));
for (const target of JSON.stringify(manifest.exports).match(/\.\/[^"]+/g)) {
  const path = target.slice(2);
  if (!path.startsWith('dist/') || path.includes('*')) continue;
  if (!released.has(path)) fail(`package.json exports ${path}, which the build did not write.`);
}

const scratch = mkdtempSync(join(tmpdir(), 'able-release-'));
try {
  const env = { GIT_INDEX_FILE: join(scratch, 'index') };
  const entries = files.map(([path, content]) => `100644 ${git(['hash-object', '-w', '--stdin'], { input: content })}\t${path}`);
  git(['update-index', '--add', '--index-info'], { env, input: `${entries.join('\n')}\n` });
  const tree = git(['write-tree'], { env });

  // Continue the branch where the remote has it, so that a fresh clone can release.
  const parent = resolves(ref) ?? (opt.push ? resolves(`refs/remotes/${opt.push}/${opt.branch}`) : null);
  const head = git(['rev-parse', 'HEAD']);
  let commit = parent;
  if (parent && git(['rev-parse', `${parent}^{tree}`]) === tree) console.log('Nothing has changed since the last release.');
  else {
    const message = `${manifest.name} ${manifest.version}\n\nBuilt from ${head}${dirty ? ' with uncommitted changes' : ''}.\n`;
    commit = git(['commit-tree', tree, ...(parent ? ['-p', parent] : [])], { input: message });
  }
  git(['update-ref', ref, commit]);
  if (opt.push) git(['push', opt.push, `${ref}:${ref}`]);

  console.log(`${opt.branch} is at ${commit}: ${files.length} files, ${Math.round(files.reduce((sum, [, content]) => sum + Buffer.byteLength(content), 0) / 1024)} KB.`);
  if (!opt.push) console.log(`Not pushed. To publish it: git push <remote> ${opt.branch}`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
