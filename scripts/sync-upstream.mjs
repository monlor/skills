#!/usr/bin/env node
// Sync third-party skills from their upstream sources (see upstream.json and AGENTS.md).
//
//   node scripts/sync-upstream.mjs                 check every entry (no writes)
//   node scripts/sync-upstream.mjs <id> [<id>...]  check the named entries
//   node scripts/sync-upstream.mjs --apply [ids]   write updates into skills/ and bump upstream.json
//   node scripts/sync-upstream.mjs --list           list entries
//   --force                                          rebuild even when the revision is unchanged
//
// The local edits listed in AGENTS.md are replayed: SKILL.md -> MODE.md, dropped frontmatter keys,
// removed sections, and the trailing "Visual reply" section (kept from the current file, or a default
// one on first import). Entries marked manual, and items listed in `manual`, are only reported.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = path.join(ROOT, 'upstream.json');
const CACHE = path.join(os.homedir(), '.cache', 'skills-sync');
const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const wanted = args.filter((a) => !a.startsWith('--'));
const apply = flags.has('--apply');

const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
if (flags.has('--list')) {
  for (const e of manifest.entries) console.log(`${e.id}\t${e.kind}\t${e.rev}${e.manual ? '\tmanual' : ''}`);
  process.exit(0);
}
const unknown = wanted.filter((id) => !manifest.entries.some((e) => e.id === id));
if (unknown.length) fail(`unknown id: ${unknown.join(', ')} (try --list)`);

function fail(msg) { console.error(`error: ${msg}`); process.exit(1); }
function run(cmd, a, opts = {}) { return execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim(); }

// ---- fetch -------------------------------------------------------------

function retry(fn, n = 5) {
  for (let i = 1; ; i++) {
    try { return fn(); } catch (err) { if (i >= n) throw err; }
  }
}

function fetchGit(e) {
  const dir = path.join(CACHE, e.id);
  if (!fs.existsSync(path.join(dir, '.git'))) {
    fs.mkdirSync(CACHE, { recursive: true });
    fs.rmSync(dir, { recursive: true, force: true });
    retry(() => run('git', ['clone', '--depth', '1', e.repo, dir]));
  } else {
    retry(() => run('git', ['-C', dir, 'fetch', '--depth', '1', 'origin', 'HEAD']));
    run('git', ['-C', dir, 'reset', '--hard', 'FETCH_HEAD']);
  }
  return { root: dir, rev: run('git', ['-C', dir, 'rev-parse', '--short=7', 'HEAD']), date: run('git', ['-C', dir, 'log', '-1', '--format=%cs']) };
}

function fetchPypi(e) {
  const dir = path.join(CACHE, e.id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  retry(() => run('python3', ['-m', 'pip', 'download', e.pkg, '--no-deps', '-d', dir, '-q']));
  const wheel = fs.readdirSync(dir).find((f) => f.endsWith('.whl'));
  if (!wheel) fail(`${e.id}: no wheel downloaded`);
  run('unzip', ['-q', '-o', path.join(dir, wheel), '-d', path.join(dir, 'x')]);
  const version = wheel.split('-')[1];
  return { root: path.join(dir, 'x'), rev: version, date: '' };
}

// ---- helpers -----------------------------------------------------------

const globRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0001').replace(/\*\*/g, '\u0002').replace(/\*/g, '[^/]*').replace(/\u0001/g, '(?:.*/)?').replace(/\u0002/g, '.*') + '$');

// Expand a `from` pattern with `*` in whole path segments; returns [{src, star}].
function expand(root, pattern) {
  if (pattern === '.') return [{ src: root, star: '' }];
  let cur = [{ p: root, star: '' }];
  for (const seg of pattern.split('/')) {
    const next = [];
    for (const c of cur) {
      if (!seg.includes('*')) { if (fs.existsSync(path.join(c.p, seg))) next.push({ p: path.join(c.p, seg), star: c.star }); continue; }
      if (!fs.existsSync(c.p) || !fs.statSync(c.p).isDirectory()) continue;
      const re = globRe(seg);
      for (const n of fs.readdirSync(c.p).sort()) if (re.test(n) && !n.startsWith('.')) next.push({ p: path.join(c.p, n), star: c.star || n });
    }
    cur = next;
  }
  return cur.map((c) => ({ src: c.p, star: c.star }));
}

function* walk(dir, base = dir) {
  for (const n of fs.readdirSync(dir).sort()) {
    if (n === '.git' || n === 'node_modules' || n === '.DS_Store') continue;
    const p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) yield* walk(p, base);
    else yield path.relative(base, p);
  }
}

const DEFAULT_TAIL = (shape) => `## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the \`answer-me-with-html\` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary. Render them outside the project with \`-o "$HOME/.agent-html/$(basename "$(git rev-parse --show-toplevel 2>/dev/null || pwd)")/$(date +%Y%m%d-%H%M%S)-<slug>.html"\`. Anything that must outlive the session is a persistent doc: write it with the \`project-docs\` skill under \`docs/\`. Never write \`.md\` files into the project; code, scripts and config keep their own format.

Shape: ${shape || 'a table or `ask` panel, whichever fits the reply'}.

When this skill only runs underneath another skill, the calling skill owns the reply. If \`answer-me-with-html\` is not installed, say so once, suggest \`npx skills add monlor/skills --skill answer-me-with-html\`, and reply in plain text.
`;

function transformText(text, item, entry, destPath) {
  let t = text;
  if (item.stripFrontmatter && t.startsWith('---')) {
    const end = t.indexOf('\n---', 3);
    if (end > 0) {
      const keep = t.slice(0, end).split('\n').filter((l) => !item.stripFrontmatter.some((k) => l.startsWith(k + ':')));
      t = keep.join('\n') + t.slice(end);
    }
  }
  for (const title of item.removeSections || []) {
    const lines = t.split('\n');
    const i = lines.findIndex((l) => l.startsWith('## ' + title));
    if (i >= 0) {
      let j = lines.findIndex((l, k) => k > i && l.startsWith('## '));
      if (j < 0) j = lines.length;
      lines.splice(i, j - i);
      t = lines.join('\n');
    }
  }
  if (item.tail) {
    const headings = entry.tailFrom || ['Visual reply', '可视化回复'];
    const re = new RegExp(`^## (${headings.concat(['Visual reply', '可视化回复']).join('|')})\\s*$`);
    const cur = path.join(ROOT, destPath);
    let tail = '';
    if (fs.existsSync(cur)) {
      const lines = fs.readFileSync(cur, 'utf8').split('\n');
      const i = lines.findIndex((l) => re.test(l));
      if (i >= 0) tail = lines.slice(i).join('\n').trimEnd() + '\n';
    }
    if (!tail) tail = DEFAULT_TAIL(item.shape);
    t = t.replace(/\s+$/, '') + '\n\n' + tail;
  }
  return t;
}

// ---- stage -------------------------------------------------------------

// Returns { files: Map<destPath, Buffer>, scopes: string[] (dest dirs to mirror), manual: Set<destPath prefix> }.
function stage(entry, root) {
  const files = new Map();
  const scopes = [];
  const manual = [];
  for (const item of entry.items) {
    const excl = (item.exclude || []).map(globRe);
    for (const { src, star } of expand(root, item.from)) {
      const to = item.to.replace('*', star);
      if ((item.manual || []).includes(star)) manual.push(to);
      const mainNames = new Set(['SKILL.md', 'MODE.md']);
      if (fs.statSync(src).isFile()) {
        let buf = fs.readFileSync(src);
        if (item.tail && mainNames.has(path.basename(to))) buf = Buffer.from(transformText(buf.toString('utf8'), item, entry, to));
        files.set(to, buf);
        continue;
      }
      scopes.push(to);
      for (const rel of walk(src)) {
        if (excl.some((r) => r.test(rel))) continue;
        const renamed = (item.rename || {})[rel] || rel;
        const dest = path.posix.join(to, renamed.split(path.sep).join('/'));
        let buf = fs.readFileSync(path.join(src, rel));
        if (mainNames.has(renamed) && !renamed.includes('/')) buf = Buffer.from(transformText(buf.toString('utf8'), item, entry, dest));
        files.set(dest, buf);
      }
    }
  }
  return { files, scopes, manual };
}

function diff(files, scopes, manual) {
  const isManual = (p) => manual.some((m) => p === m || p.startsWith(m + '/'));
  const out = { added: [], modified: [], removed: [], manual: [] };
  for (const [p, buf] of files) {
    const abs = path.join(ROOT, p);
    const bucket = isManual(p) ? out.manual : null;
    if (!fs.existsSync(abs)) (bucket || out.added).push(p);
    else if (!fs.readFileSync(abs).equals(buf)) (bucket || out.modified).push(p);
  }
  for (const scope of scopes) {
    const abs = path.join(ROOT, scope);
    if (!fs.existsSync(abs)) continue;
    for (const rel of walk(abs)) {
      const p = path.posix.join(scope, rel.split(path.sep).join('/'));
      if (!files.has(p)) (isManual(p) ? out.manual : out.removed).push(p);
    }
  }
  return out;
}

// ---- main --------------------------------------------------------------

const cap = (a) => a.slice(0, 8).map((p) => `      ${p}`).join('\n') + (a.length > 8 ? `\n      ... +${a.length - 8} more` : '');
let pending = 0;
let manualNotes = [];

for (const entry of manifest.entries) {
  if (wanted.length && !wanted.includes(entry.id)) continue;
  let up;
  try { up = entry.kind === 'pypi' ? fetchPypi(entry) : fetchGit(entry); }
  catch (err) { console.log(`${entry.id}: FETCH FAILED ${String(err.stderr || err.message).trim().split('\n').pop()}`); continue; }
  const same = up.rev === entry.rev || up.rev.startsWith(entry.rev) || entry.rev.startsWith(up.rev);

  if (entry.manual) {
    if (same) console.log(`${entry.id}: up to date (${entry.rev})`);
    else { pending++; manualNotes.push(entry.id); console.log(`${entry.id}: ${entry.rev} -> ${up.rev} ${up.date}  MANUAL, upstream checkout: ${up.root}\n      replay the edits in AGENTS.md, then set "rev" in upstream.json`); }
    continue;
  }

  const { files, scopes, manual } = stage(entry, up.root);
  const d = diff(files, scopes, manual);
  const changes = d.added.length + d.modified.length + d.removed.length;
  if (same && !flags.has('--force')) {
    console.log(`${entry.id}: up to date (${entry.rev})${changes ? `, but ${changes} file(s) differ from a fresh build (--force to rewrite)` : ''}`);
    continue;
  }
  pending++;
  console.log(`${entry.id}: ${entry.rev} -> ${up.rev} ${up.date}  +${d.added.length} ~${d.modified.length} -${d.removed.length}${d.manual.length ? ` manual:${d.manual.length}` : ''}`);
  for (const k of ['added', 'modified', 'removed', 'manual']) if (d[k].length) console.log(`    ${k}:\n${cap(d[k])}`);
  if (d.manual.length) manualNotes.push(`${entry.id} (${[...new Set(d.manual.map((p) => p.split('/').slice(0, 3).join('/')))].join(', ')})`);
  if (!apply) continue;

  const skip = (p) => manual.some((m) => p === m || p.startsWith(m + '/'));
  for (const [p, buf] of files) {
    if (skip(p)) continue;
    const abs = path.join(ROOT, p);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, buf);
  }
  for (const p of d.removed) fs.rmSync(path.join(ROOT, p), { force: true });
  const src = fs.readFileSync(MANIFEST, 'utf8');
  const re = new RegExp(`("id":\\s*"${entry.id}"[\\s\\S]*?"rev":\\s*")[^"]*(")`);
  fs.writeFileSync(MANIFEST, src.replace(re, `$1${up.rev}$2`));
  console.log(`    applied; upstream.json rev = ${up.rev}`);
}

if (!pending) console.log('\nall upstream skills are current');
else if (!apply) console.log('\nrun again with --apply to write the changes above');
else {
  console.log('\nnext: update the Revision lines in THIRD_PARTY_NOTICES.md, run the checks in AGENTS.md, review `git diff`');
  if (manualNotes.length) console.log(`manual follow-up: ${manualNotes.join('; ')}`);
}
