#!/usr/bin/env node
// Public GitHub check, shared by Adam's Mac and each public repo's CI. Vendored byte-identical as scripts/public-release-check.mjs;
// `release-integrity public doctor` reports drift. Needs only Node and git. In CI it runs the vendored scripts/secret_guard.py
// over the whole history. It never prints a secret and changes nothing. Rules: ~/.agents/src/release-integrity/PUBLIC.md.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CHECK_VERSION = 'public-1';
export const MANIFEST = 'public-release.json';
// The vendored check files quote the signal phrases themselves, so they are not scanned for them.
export const VENDORED = ['scripts/public-release-check.mjs', 'scripts/secret_guard.py'];
const SPDX = /^[A-Za-z0-9.+-]+$/;
const LICENCE_FILES = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'LICENCE.md', 'COPYING'];
const LICENCE_TEXT = {
  'Apache-2.0': /Apache License/i, MIT: /Permission is hereby granted, free of charge/i, ISC: /Permission to use, copy, modify, and\/or distribute/i,
  'BSD-2-Clause': /Redistribution and use in source and binary forms/i, 'BSD-3-Clause': /Redistribution and use in source and binary forms/i,
  'GPL-3.0-only': /GNU GENERAL PUBLIC LICENSE/i, 'GPL-3.0-or-later': /GNU GENERAL PUBLIC LICENSE/i, 'MPL-2.0': /Mozilla Public License/i,
  'CC-BY-4.0': /Attribution 4\.0 International/i, 'OFL-1.1': /SIL OPEN FONT LICENSE/i, Unlicense: /This is free and unencumbered software/i
};

export function globToRegExp(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') { i++; out += '(?:.*/)?'; } else out += '.*';
    } else if (ch === '*') out += '[^/]*';
    else if (ch === '?') out += '[^/]';
    else out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`);
}
const specificity = glob => glob.replace(/[*?]/g, '').length;

export function validateManifest(manifest, { fork = false } = {}) {
  const m = manifest || {};
  const problems = [];
  if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(m.repo || '')) problems.push('repo must be owner/name');
  if (!fork && !SPDX.test(m.licence || '')) problems.push('licence must be an SPDX identifier such as Apache-2.0');
  if (!Array.isArray(m.origins) || !m.origins.length) problems.push('origins needs at least one entry');
  for (const [i, entry] of (m.origins || []).entries()) {
    const where = `origins[${i}]`;
    if (!Array.isArray(entry.paths) || !entry.paths.length) problems.push(`${where}.paths needs at least one glob`);
    for (const glob of entry.paths || []) if (['**', '**/*', '*'].includes(glob) || /^\*\*\/?\*?$/.test(glob)) problems.push(`${where}: "${glob}" covers everything; name the folders or files instead`);
    if (!['own', 'third-party'].includes(entry.origin)) problems.push(`${where}.origin must be "own" or "third-party"`);
    if (entry.origin === 'third-party') {
      if (!entry.name) problems.push(`${where} needs name`);
      if (!SPDX.test(entry.licence || '')) problems.push(`${where} needs an SPDX licence`);
      if (!/^https?:\/\//.test(entry.source || '')) problems.push(`${where} needs a source URL`);
    }
  }
  for (const [i, allow] of (m.allowedMatches || []).entries()) {
    if (!allow.path || !/^[0-9a-f]{40,64}$/.test(allow.blob || '') || !/^[0-9a-f]{64}$/.test(allow.corpusHash || '') || !allow.reason || !/^\d{4}-\d{2}-\d{2}$/.test(allow.date || '')) {
      problems.push(`allowedMatches[${i}] needs path, blob, corpusHash, reason and an ISO date`);
    }
  }
  if (m.ownOutputs !== undefined && (!Array.isArray(m.ownOutputs) || m.ownOutputs.some(glob => typeof glob !== 'string' || !/^(~\/|\/)/.test(glob) || /^(~\/|\/)(\*\*)?\/?$/.test(glob)))) problems.push('ownOutputs must be a list of globs starting with ~/ or / such as "~/Downloads/chatgpt-*.html"');
  if ((m.origins || []).some(entry => entry.origin === 'third-party') && !m.notices) problems.push('notices must name the third-party notices file');
  return problems;
}

// The most specific glob wins; on a tie the later entry wins.
export function originFor(path, origins) {
  let best = null, bestScore = -1;
  for (const entry of origins || []) {
    for (const glob of entry.paths || []) {
      if (!globToRegExp(glob).test(path)) continue;
      const score = specificity(glob);
      if (score >= bestScore) { best = entry; bestScore = score; }
    }
  }
  return best;
}

export function licenceProblems({ manifest, readFile, files }) {
  const problems = [];
  const licenceFile = LICENCE_FILES.find(name => files.includes(name));
  if (!licenceFile) problems.push(`no licence file (${LICENCE_FILES.slice(0, 2).join(' or ')}) at the repository root`);
  else if (LICENCE_TEXT[manifest.licence] && !LICENCE_TEXT[manifest.licence].test(readFile(licenceFile))) problems.push(`${licenceFile} does not read like ${manifest.licence}`);
  const third = (manifest.origins || []).filter(entry => entry.origin === 'third-party');
  if (third.length) {
    if (!manifest.notices || !files.includes(manifest.notices)) problems.push(`third-party material is declared but the notices file ${manifest.notices || '(unnamed)'} is missing`);
    else {
      const notices = readFile(manifest.notices);
      for (const entry of third) if (!notices.includes(entry.name)) problems.push(`${manifest.notices} does not name ${entry.name}`);
    }
  }
  return problems;
}

export function coverageProblems(paths, origins) {
  return paths.filter(path => path !== MANIFEST && !originFor(path, origins)).map(path => `${path} has no origin in ${MANIFEST}`);
}

// Review signals: shown to Adam, never blocking on their own.
const SIGNAL_PHRASES = [
  /kept from the archived/i, /rewritten from/i, /based on the (?:e-?book|book|course|guide|pdf)/i, /copied from/i, /adapted from/i,
  /do not (?:publish|share|distribute)/i, /internal use only/i, /confidential/i, /får inte (?:publiceras|spridas)/i, /\bkonfidentiell/i, /\binternt\b/i
];
export function signalsFor(path, text = '') {
  const out = [];
  const base = path.split('/').pop();
  if (/provenance/i.test(base)) out.push(`${path}: provenance file; check what it says about the origin`);
  if (/^\.env\..*(example|sample|template)$/i.test(base)) out.push(`${path}: example environment file; check it holds no real values`);
  for (const phrase of SIGNAL_PHRASES) {
    const match = text.match(phrase);
    if (match) out.push(`${path}: says "${match[0]}"`);
  }
  return out;
}

// Files that must never be public, whatever they contain.
export function forbiddenPathProblem(path) {
  const base = path.split('/').pop();
  if (/^\.env(\.[A-Za-z0-9_-]+)?$/.test(base) && !/(example|sample|template)$/i.test(base)) return `${path}: an environment file must not be public`;
  if (/^(id_rsa|id_ed25519|id_ecdsa)$/.test(base) || /\.(pem|p12|pfx|key)$/i.test(base)) return `${path}: a private key file must not be public`;
  return null;
}

export const isLfsPointer = text => text.startsWith('version https://git-lfs.github.com/spec/');

// CI entry point: checks the checked-out tree and the whole history.
function ci(root) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
  if (git('rev-parse', '--is-shallow-repository') === 'true') { console.error('public-release-check: the clone is shallow; check out with fetch-depth: 0.'); return 1; }
  const manifestFile = join(root, MANIFEST);
  if (!existsSync(manifestFile)) { console.error(`public-release-check: no ${MANIFEST}.`); return 1; }
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  const files = git('ls-files', '-z').split('\0').filter(Boolean);
  const read = file => readFileSync(join(root, file), 'utf8');
  const problems = [...validateManifest(manifest), ...licenceProblems({ manifest, readFile: read, files }), ...coverageProblems(files, manifest.origins)];
  const signals = [];
  for (const file of files) {
    const forbidden = forbiddenPathProblem(file);
    if (forbidden) problems.push(forbidden);
    let text = '';
    try { text = read(file); } catch { continue; }
    if (text.includes('\0')) continue;
    if (isLfsPointer(text)) problems.push(`${file}: Git LFS content is not checked; keep it out of public repos`);
    if (!VENDORED.includes(file)) signals.push(...signalsFor(file, text));
  }
  const guard = join(root, 'scripts', 'secret_guard.py');
  if (!existsSync(guard)) problems.push('scripts/secret_guard.py is missing');
  else {
    const scan = spawnSync('python3', [guard, 'history'], { cwd: root, encoding: 'utf8' });
    if (scan.status !== 0) problems.push(`secret scan of the whole history failed:\n${(scan.stdout + scan.stderr).trim()}`);
  }
  for (const signal of signals) console.log(`review: ${signal}`);
  for (const problem of problems) console.error(`problem: ${problem}`);
  console.log(problems.length ? `public-release-check ${CHECK_VERSION}: ${problems.length} problem(s).` : `public-release-check ${CHECK_VERSION}: all checks pass.`);
  return problems.length ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = ci(process.cwd());
