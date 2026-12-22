#!/usr/bin/env node
// Create or reuse a "menu-sync" build hook on every Netlify site menu-sync
// redeploys, and store the slug -> hook URL map as the NETLIFY_BUILD_HOOKS
// Actions secret that redeploy.sh reads. Run it by hand once, and again
// whenever the catalog gains a Netlify site (the vendor PR says so).
//
//   node scripts/menu-sync/netlify-hooks.mjs [--dry-run]
//        [--catalog catalog/providers.json] [--manual catalog/manual-deploys.json]
//        [--repo stackql/docusaurus-config]
//
// The sites come from the catalog: every `deployedBy: netlify` provider that
// is not in catalog/manual-deploys.json (those are built locally and never
// redeployed by menu-sync). Each one is matched to its Netlify site by the
// hostname of its catalog href, and gets a hook titled "menu-sync" on its
// catalog branch; an existing hook with that title and branch is reused, so
// a re-run creates only what is missing. The secret is replaced as a whole
// with the complete map and is only written when every site resolved.
// --dry-run reads Netlify and prints the plan; it creates nothing and does
// not touch the secret.
//
// Needs Node 22, gh (logged in, allowed to set secrets on --repo) and a
// Netlify personal access token: NETLIFY_AUTH_TOKEN, or the login the
// Netlify CLI saved (Windows, Linux, macOS, or the Windows login seen from
// WSL). Hook URLs are never printed. A build hook can only start a build of
// its site, which is why menu-sync uses hooks rather than an API token.

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readCatalog} from './compare.mjs';
import {hookSites, readManual} from './vendor-diff.mjs';

const API = 'https://api.netlify.com/api/v1';
export const HOOK_TITLE = 'menu-sync';

export const hostOf = (url) => {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
};

function cliConfigPaths() {
  const paths = [];
  if (process.env.APPDATA) paths.push(path.join(process.env.APPDATA, 'netlify', 'Config', 'config.json'));
  paths.push(path.join(os.homedir(), '.config', 'netlify', 'config.json'));
  paths.push(path.join(os.homedir(), 'Library', 'Preferences', 'netlify', 'config.json'));
  const winUsers = '/mnt/c/Users';
  if (fs.existsSync(winUsers)) {
    for (const user of fs.readdirSync(winUsers)) {
      paths.push(path.join(winUsers, user, 'AppData', 'Roaming', 'netlify', 'Config', 'config.json'));
    }
  }
  return paths;
}

function candidateTokens() {
  const tokens = [process.env.NETLIFY_AUTH_TOKEN];
  for (const p of cliConfigPaths()) {
    try {
      const cfg = JSON.parse(fs.readFileSync(p, 'utf8'));
      for (const u of Object.values(cfg.users || {})) tokens.push(u?.auth?.token);
    } catch { /* missing or unreadable: try the next one */ }
  }
  return [...new Set(tokens.filter(Boolean))];
}

async function api(token, method, route, body) {
  const res = await fetch(`${API}${route}`, {
    method,
    headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Netlify ${method} ${route}: HTTP ${res.status}`);
  return res.json();
}

async function findToken() {
  for (const token of candidateTokens()) {
    try { await api(token, 'GET', '/user'); return token; } catch { /* stale login */ }
  }
  return null;
}

async function siteIndex(token) {
  const index = new Map();
  for (let page = 1; ; page += 1) {
    const sites = await api(token, 'GET', `/sites?filter=all&per_page=100&page=${page}`);
    for (const s of sites) {
      for (const h of [s.custom_domain, ...(s.domain_aliases || []), hostOf(s.url), hostOf(s.ssl_url)]) {
        if (h) index.set(h.toLowerCase(), s);
      }
    }
    if (sites.length < 100) return index;
  }
}

function parseArgs(argv) {
  const args = {catalog: 'catalog/providers.json', manual: 'catalog/manual-deploys.json', repo: 'stackql/docusaurus-config', dryRun: false};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--catalog') args.catalog = argv[++i];
    else if (a === '--manual') args.manual = argv[++i];
    else if (a === '--repo') args.repo = argv[++i];
    else throw new Error(`unknown argument ${a}`);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const sites = hookSites(readCatalog(args.catalog), readManual(args.manual));
  const token = await findToken();
  if (!token) throw new Error('no valid Netlify token: set NETLIFY_AUTH_TOKEN or run `netlify login`');
  const index = await siteIndex(token);

  const plan = [];
  for (const p of sites) {
    const site = index.get(hostOf(p.href));
    if (!site) { plan.push({p, error: `no Netlify site serves ${hostOf(p.href)}`}); continue; }
    const hooks = await api(token, 'GET', `/sites/${site.id}/build_hooks`);
    const existing = hooks.find((h) => h.title === HOOK_TITLE && h.branch === p.branch);
    plan.push({p, site, existing});
  }
  const failed = plan.filter((x) => x.error);
  for (const x of plan) {
    const state = x.error ? `ERROR ${x.error}` : x.existing ? 'reuse' : args.dryRun ? 'would create' : 'create';
    console.log(`${x.p.slug.padEnd(24)} ${(x.site?.name || '-').padEnd(40)} branch=${x.p.branch.padEnd(17)} ${state}`);
  }
  if (failed.length) throw new Error(`${failed.length} site(s) did not resolve; the secret was not changed`);
  if (args.dryRun) {
    console.log(`dry run: ${plan.filter((x) => !x.existing).length} hook(s) to create, ${plan.length} site(s) in the secret; nothing changed`);
    return;
  }

  const map = {};
  for (const x of plan) {
    const hook = x.existing || await api(token, 'POST', `/sites/${x.site.id}/build_hooks`, {title: HOOK_TITLE, branch: x.p.branch});
    map[x.p.slug] = hook.url;
  }
  const gh = spawnSync('gh', ['secret', 'set', 'NETLIFY_BUILD_HOOKS', '-R', args.repo], {input: JSON.stringify(map), stdio: ['pipe', 'inherit', 'inherit']});
  if (gh.status !== 0) throw new Error('gh secret set failed; the hooks exist, re-run to retry');
  console.log(`NETLIFY_BUILD_HOOKS on ${args.repo} set with ${Object.keys(map).length} site(s)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  main().catch((error) => {
    console.error(`netlify-hooks: ${error.message}`);
    process.exitCode = 1;
  });
}
