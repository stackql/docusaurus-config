#!/usr/bin/env node
// Tick the rollout list of the last merged vendor PR as sites verify. Runs
// in menu-sync's finish job after the per-site report.
//
//   node scripts/menu-sync/rollout-tick.mjs <catalog.json> <results-dir>
//        --pr <pr.json> --out <body.md>
//        [--slack <slack.json>] [--run-url <url>]
//
// pr.json is `gh pr list --json number,url,body` output for the head branch
// menu-sync/vendor (the first entry is used; an empty list is not an error).
// The PR body is touched only when its <!-- menu-vendor:hash:... --> marker
// matches the catalog this run checked, so a run against another catalog
// never ticks a list it did not verify. Every unchecked rollout item
// carrying <!-- menu-sync:site:<slug> --> whose site is "ok" or "synced" in
// this run is checked; nothing is ever unchecked. The menu-change items are
// left for a person to check off.
//
// Outputs (also appended to $GITHUB_OUTPUT when set):
//   pr        number of the PR inspected, "" when there is none
//   matched   true when the PR vendored the catalog this run checked
//   newly     number of items ticked by this run
//   verified  ticked rollout items after this run
//   total     rollout items in the PR
// --out is written only when newly > 0, and --slack (a rollout summary for
// the Slack webhook) likewise.

import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readCatalog} from './compare.mjs';
import {loadResults} from './report.mjs';
import {HASH_RE, catalogHash} from './vendor-diff.mjs';

const ITEM = /^(\s*- \[)( |x|X)(\] .*<!-- menu-sync:site:([a-z0-9-]+) -->\s*)$/;
const PENDING_LABEL = {
  drifted: 'still on the old menu',
  manual: 'manual deploy',
  failed: 'redeploy failed',
  error: 'could not be inspected',
};

export function tick(body, results) {
  const newly = [];
  const pending = [];
  let verified = 0;
  let total = 0;
  const lines = body.split('\n').map((line) => {
    const m = line.match(ITEM);
    if (!m) return line;
    total += 1;
    const slug = m[4];
    if (m[2] !== ' ') {
      verified += 1;
      return line;
    }
    const r = results.get(slug);
    if (r && (r.status === 'ok' || r.status === 'synced')) {
      verified += 1;
      newly.push(slug);
      return `${m[1]}x${m[3]}`;
    }
    pending.push({slug, status: r ? r.status : 'none'});
    return line;
  });
  return {body: lines.join('\n'), newly, pending, verified, total};
}

export function renderSlack({pr, newly, pending, verified, total, runUrl}) {
  const lines = [
    `*Provider menu rollout for <${pr.url}|docusaurus-config#${pr.number}>:* ${verified} of ${total} sites verified (${newly.length} in this run${runUrl ? `, <${runUrl}|menu-sync run>` : ''}).`,
  ];
  if (pending.length) {
    const groups = new Map();
    for (const p of pending) {
      const label = PENDING_LABEL[p.status] || 'not checked';
      groups.set(label, [...(groups.get(label) || []), p.slug]);
    }
    for (const [label, slugs] of groups) {
      lines.push(`- ${label} (${slugs.length}): ${slugs.map((s) => `\`${s}\``).join(', ')}`);
    }
  } else {
    lines.push('Every site serves the new menu. The menu-change items in the PR are left for you to check off.');
  }
  return {text: lines.join('\n'), unfurl_links: false, unfurl_media: false};
}

function output(name, value) {
  const line = `${name}=${value}`;
  console.log(`output ${line}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
}

function parseArgs(argv) {
  const args = {files: [], pr: null, out: null, slack: null, runUrl: ''};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--pr') args.pr = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--slack') args.slack = argv[++i];
    else if (a === '--run-url') args.runUrl = argv[++i] || '';
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else args.files.push(a);
  }
  if (args.files.length !== 2 || !args.pr || !args.out) {
    throw new Error('usage: rollout-tick.mjs <catalog.json> <results-dir> --pr <pr.json> --out <body.md> [--slack <slack.json>] [--run-url url]');
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const [catalogPath, dir] = args.files;
  const prs = JSON.parse(fs.readFileSync(args.pr, 'utf8'));
  const pr = Array.isArray(prs) ? prs[0] : prs;
  const none = () => {
    output('matched', 'false');
    output('newly', '0');
    output('verified', '0');
    output('total', '0');
  };
  if (!pr) {
    console.log('rollout-tick: no merged vendor PR');
    output('pr', '');
    none();
    return;
  }
  output('pr', String(pr.number));
  const marker = (pr.body || '').match(HASH_RE);
  const hash = catalogHash(readCatalog(catalogPath));
  if (!marker || marker[1] !== hash) {
    console.log(`rollout-tick: PR #${pr.number} vendored ${marker ? marker[1].slice(0, 12) : 'an unmarked catalog'}, this run checked ${hash.slice(0, 12)}; nothing to tick`);
    none();
    return;
  }
  const result = tick(pr.body, loadResults(dir));
  console.log(`rollout-tick: PR #${pr.number}: ${result.newly.length} newly verified (${result.newly.join(', ') || 'none'}), ${result.verified}/${result.total} verified`);
  output('matched', 'true');
  output('newly', String(result.newly.length));
  output('verified', String(result.verified));
  output('total', String(result.total));
  if (result.newly.length) {
    fs.writeFileSync(args.out, result.body);
    if (args.slack) {
      fs.writeFileSync(args.slack, `${JSON.stringify(renderSlack({pr, ...result, runUrl: args.runUrl}))}\n`);
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  try {
    main();
  } catch (error) {
    console.error(`rollout-tick: ${error.message}`);
    process.exitCode = 2;
  }
}
