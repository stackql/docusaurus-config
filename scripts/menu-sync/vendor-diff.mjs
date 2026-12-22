#!/usr/bin/env node
// What changed between the provider catalog vendored in this repo
// (catalog/providers.json, what every site builds its Providers menu from)
// and the catalog stackql.io publishes, written as the vendor PR's body: a
// task list with one item per menu change to check off after merging, the
// pre-merge checks, and the per-site rollout list that menu-sync ticks as
// each live menu verifies. Also writes the Slack notification. Runs in the
// menu-vendor workflow.
//
//   node scripts/menu-sync/vendor-diff.mjs <vendored.json> <candidate.json>
//        [--manual catalog/manual-deploys.json] [--probe]
//        [--md body.md] [--json diff.json]
//        [--run-url url] [--preflight url]
//   node scripts/menu-sync/vendor-diff.mjs --slack <diff.json>
//        --pr-url <url> --event opened|updated --out slack.json
//
// The comparison ignores `generated`: the same catalog republished is not a
// change. --probe fetches the homepage of every added provider, so a menu
// entry that would link to a site that is not live yet shows up unchecked
// before merging. --preflight is the URL of the run whose preflight build
// rendered the candidate menu (the item is checked when it is given).
//
// Outputs (also appended to $GITHUB_OUTPUT when set):
//   changed   true when anything but `generated` differs
//   rendered  true when a difference shows in the menu (names, links,
//             categories, order); false when only deployment fields
//             (deployedBy, repo, branch) or icons changed
//   hash      sha256 of the candidate without `generated`: the identity of
//             a vendor PR, kept in its body as <!-- menu-vendor:hash:... -->
//   summary   one line for logs and commit messages
//   title     the PR title
// Exit code 0, or 2 when an input is unusable or the candidate fails the
// shape validation every build relies on (plausible.mjs validateCatalog).
//
// Node 22 built-ins only: this repo has no package.json by design (README).

import crypto from 'node:crypto';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {catalogProviders, readCatalog} from './compare.mjs';
import {validateCatalog} from './plausible.mjs';

export const SITE_MARK = (slug) => `<!-- menu-sync:site:${slug} -->`;
export const HASH_MARK = (hash) => `<!-- menu-vendor:hash:${hash} -->`;
export const HASH_RE = /<!-- menu-vendor:hash:([0-9a-f]{64}) -->/;
const PROBE_TIMEOUT_MS = 20_000;

// The catalog as compared and hashed: everything but `generated`.
export function normalised(catalog) {
  const {generated, ...rest} = catalog;
  return JSON.stringify(rest);
}

export function catalogHash(catalog) {
  return crypto.createHash('sha256').update(normalised(catalog)).digest('hex');
}

// The file the vendor commit writes: the upstream document, two-space
// indented with a trailing newline (the shape stackql.io publishes), so the
// PR diff shows only what changed.
export function serialise(catalog) {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

const RENDERED_PROVIDER_FIELDS = ['name', 'href'];
const DEPLOY_PROVIDER_FIELDS = ['icon', 'deployedBy', 'repo', 'branch'];

function sameOrder(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

// Change records, each {kind, rendered, text}; text is markdown.
export function diffCatalogs(before, after) {
  const changes = [];
  const add = (kind, rendered, text, extra = {}) => changes.push({kind, rendered, text, ...extra});
  if (before.version !== after.version) {
    add('version', true, `Catalog version ${before.version} -> ${after.version}`);
  }
  if (before.source !== after.source) {
    add('source', false, `Catalog source \`${before.source}\` -> \`${after.source}\``);
  }

  const catsBefore = new Map(before.categories.map((c) => [c.id, c]));
  const catsAfter = new Map(after.categories.map((c) => [c.id, c]));
  for (const c of after.categories) {
    if (!catsBefore.has(c.id)) {
      add('category-added', true, `Added category **${c.name}** (\`${c.id}\`) with ${c.providers.length} provider(s)`, {id: c.id});
    }
  }
  for (const c of before.categories) {
    if (!catsAfter.has(c.id)) {
      add('category-removed', true, `Removed category **${c.name}** (\`${c.id}\`)`, {id: c.id, removal: true});
    }
  }
  for (const c of after.categories) {
    const old = catsBefore.get(c.id);
    if (!old) continue;
    if (old.name !== c.name) add('category-renamed', true, `Renamed category \`${c.id}\`: **${old.name}** -> **${c.name}**`, {id: c.id});
    if (old.url !== c.url) add('category-link', true, `Category **${c.name}** links to ${c.url} (was ${old.url})`, {id: c.id});
  }
  const keptBefore = before.categories.map((c) => c.id).filter((id) => catsAfter.has(id));
  const keptAfter = after.categories.map((c) => c.id).filter((id) => catsBefore.has(id));
  if (!sameOrder(keptBefore, keptAfter)) {
    add('category-order', true, `Category order is now ${after.categories.map((c) => `**${c.name}**`).join(', ')}`);
  }

  const provsBefore = new Map(catalogProviders(before).map((p) => [p.slug, p]));
  const provsAfter = new Map(catalogProviders(after).map((p) => [p.slug, p]));
  const catName = (catalog, id) => (catalog.categories.find((c) => c.id === id) || {}).name || id;
  for (const p of catalogProviders(after)) {
    if (!provsBefore.has(p.slug)) {
      add('provider-added', true, `Added **${p.name}** (\`${p.slug}\`) to **${catName(after, p.category)}**, linking to ${p.href}`, {slug: p.slug, href: p.href});
    }
  }
  for (const p of catalogProviders(before)) {
    if (!provsAfter.has(p.slug)) {
      add('provider-removed', true, `Removed **${p.name}** (\`${p.slug}\`) from **${catName(before, p.category)}**`, {slug: p.slug, removal: true});
    }
  }
  for (const p of catalogProviders(after)) {
    const old = provsBefore.get(p.slug);
    if (!old) continue;
    if (old.category !== p.category) {
      add('provider-moved', true, `Moved **${p.name}** (\`${p.slug}\`) from **${catName(before, old.category)}** to **${catName(after, p.category)}**`, {slug: p.slug});
    }
    for (const field of RENDERED_PROVIDER_FIELDS) {
      if (old[field] !== p[field]) {
        add(`provider-${field}`, true, `\`${p.slug}\` ${field}: ${old[field]} -> ${p[field]}`, {slug: p.slug});
      }
    }
    const deploy = DEPLOY_PROVIDER_FIELDS.filter((field) => old[field] !== p[field]);
    if (deploy.length) {
      add('provider-deploy', false, `\`${p.slug}\` ${deploy.map((f) => `${f}: ${old[f] ?? '(none)'} -> ${p[f] ?? '(none)'}`).join('; ')} (not shown in the menu)`, {slug: p.slug});
    }
  }
  for (const c of after.categories) {
    const old = catsBefore.get(c.id);
    if (!old) continue;
    const kept = (list, other) => list.map((p) => p.slug).filter((s) => other.some((q) => q.slug === s));
    if (!sameOrder(kept(old.providers, c.providers), kept(c.providers, old.providers))) {
      add('provider-order', true, `Provider order in **${c.name}** is now ${c.providers.map((p) => p.name).join(', ')}`, {id: c.id});
    }
  }
  return changes;
}

// "Provider menu: add Lambda Cloud, Jira" when the change is only additions
// or only removals, else a count.
export function prTitle(changes) {
  const shown = changes.filter((c) => c.rendered);
  const names = (kind) => shown.filter((c) => c.kind === kind).map((c) => (c.text.match(/\*\*([^*]+)\*\*/) || [])[1]);
  if (shown.length && shown.every((c) => c.kind === 'provider-added')) return `Provider menu: add ${names('provider-added').join(', ')}`;
  if (shown.length && shown.every((c) => c.kind === 'provider-removed')) return `Provider menu: remove ${names('provider-removed').join(', ')}`;
  if (shown.length) return `Provider menu: ${shown.length} change(s) from the stackql.io catalog`;
  return 'Provider catalog: deployment fields from the stackql.io catalog';
}

async function probe(href) {
  try {
    const response = await fetch(href, {
      headers: {accept: 'text/html', 'cache-control': 'no-cache'},
      redirect: 'follow',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    return {ok: response.ok, status: response.status};
  } catch (error) {
    return {ok: false, status: 0, detail: error.message};
  }
}

const item = (done, text) => `- [${done ? 'x' : ' '}] ${text}`;

export function readManual(file) {
  if (!file || !fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, 'utf8')).sites || {};
}

// The catalog entries menu-sync redeploys through a Netlify build hook:
// deployedBy netlify and not deployed by hand. netlify-hooks.mjs creates
// their hooks; redeploy.sh fails a site whose slug has none.
export function hookSites(catalog, manual) {
  return catalogProviders(catalog).filter((p) => p.deployedBy === 'netlify' && !manual[p.slug]);
}

// Sites that need a build hook after this catalog and did not before (a new
// Netlify provider, or one moved to Netlify or off the manual list), each
// with whether NETLIFY_BUILD_HOOKS already has it: true, false, or null
// when the secret is not available to this run. Reads the secret's keys
// only, never its URLs.
export function newHookSites(before, after, manual, hooksJson = process.env.NETLIFY_BUILD_HOOKS) {
  let keys = null;
  if (hooksJson) {
    try { keys = new Set(Object.keys(JSON.parse(hooksJson))); } catch { keys = null; }
  }
  const had = new Set(hookSites(before, manual).map((p) => p.slug));
  return hookSites(after, manual)
    .filter((p) => !had.has(p.slug))
    .map((p) => ({slug: p.slug, href: p.href, hook: keys ? keys.has(p.slug) : null}));
}

// The PR body. Every rollout item carries SITE_MARK(slug) so menu-sync can
// tick it, and the body carries HASH_MARK so a later run knows which
// catalog the PR vendored.
export function renderBody({before, after, changes, hash, manual, probes, runUrl, preflightUrl, newHooks = []}) {
  const rendered = changes.filter((c) => c.rendered);
  const quiet = changes.filter((c) => !c.rendered);
  const sites = catalogProviders(after);
  const lines = [];
  lines.push(
    `The provider catalog stackql.io publishes (${after.source || 'https://stackql.io/providers'}.json, generated ${after.generated || 'n/a'}) differs from the copy vendored in \`catalog/providers.json\` (generated ${before.generated || 'n/a'}). Every site builds its Providers menu from the vendored copy, so merging this PR is what changes the menu.`,
    '',
  );

  lines.push('### Menu changes', '');
  if (rendered.length) {
    lines.push('Check each one off on a redeployed site after merging.', '');
    for (const c of rendered) lines.push(item(false, c.text));
  } else {
    lines.push('None: no change shows in the menu, so no site needs a redeploy.');
  }
  if (quiet.length) {
    lines.push('', 'Not shown in the menu (used by menu-sync to redeploy sites):', '');
    for (const c of quiet) lines.push(`- ${c.text}`);
  }
  lines.push('');

  lines.push('### Before merging', '');
  lines.push(item(true, 'Shape: version 1 catalog, every provider has a slug, name, href, deployedBy, repo and branch'));
  lines.push(item(Boolean(preflightUrl), preflightUrl
    ? `Preflight: the typesafe site built with this catalog as its vendored copy renders exactly this menu ([run](${preflightUrl}))`
    : 'Preflight: build a site against this catalog and compare its menu'));
  for (const c of changes.filter((x) => x.kind === 'provider-added')) {
    const p = probes[c.slug];
    if (!p) continue;
    lines.push(item(p.ok, p.ok
      ? `\`${c.slug}\` site is live: ${c.href} answered HTTP ${p.status}`
      : `\`${c.slug}\` site is live: ${c.href} answered ${p.status ? `HTTP ${p.status}` : `no response (${p.detail})`}. The menu would link to a page that does not load; publish the site first or hold this PR`));
  }
  for (const c of changes.filter((x) => x.removal)) {
    lines.push(item(false, `Confirm the removal is deliberate: ${c.text.replace(/^Removed /, 'removed ')}. A catalog that loses entries is more often a bad publish than a retirement`));
  }
  for (const n of newHooks) {
    lines.push(item(n.hook === true, n.hook === true
      ? `\`${n.slug}\` is a new Netlify site and \`NETLIFY_BUILD_HOOKS\` has its build hook`
      : `\`${n.slug}\` is a new Netlify site: run \`node scripts/menu-sync/netlify-hooks.mjs\` so \`NETLIFY_BUILD_HOOKS\` has its build hook, or menu-sync cannot redeploy it`));
  }
  lines.push('');

  lines.push('### Rollout', '');
  if (!rendered.length) {
    lines.push('Nothing to roll out.');
  } else {
    lines.push(
      'After the merge, the menu-sync workflow checks the menu every site serves, redeploys the sites still on the old menu and ticks each site below when its live menu matches this catalog. Without its redeploy secrets (`MICROSITE_DISPATCH_TOKEN`, `NETLIFY_BUILD_HOOKS`) it only checks, and sites pick the change up on their next build.',
      '',
    );
    const auto = sites.filter((p) => !manual[p.slug]);
    const byHand = sites.filter((p) => manual[p.slug]);
    for (const p of auto) {
      lines.push(`${item(false, `[\`${p.slug}\`](${p.href}) (${p.deployedBy === 'github' ? 'GitHub Pages' : 'Netlify'})`)} ${SITE_MARK(p.slug)}`);
    }
    if (byHand.length) {
      lines.push('', 'Deployed by hand (local build, then the Netlify CLI; `catalog/manual-deploys.json`):', '');
      for (const p of byHand) {
        const m = manual[p.slug];
        lines.push(`${item(false, `[\`${p.slug}\`](${p.href}): in ${m.checkout}, \`cd ${m.dir} && ${m.steps.join(' && ')}\``)} ${SITE_MARK(p.slug)}`);
      }
    }
  }
  lines.push('');
  if (runUrl) lines.push(`Opened by the [menu-vendor workflow](${runUrl}). README, "Propagation", has the whole flow.`, '');
  lines.push(HASH_MARK(hash));
  return lines.join('\n');
}

const slackEscape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Markdown of a change record as Slack mrkdwn: **bold** -> *bold*, links
// kept as plain URLs (Slack links them).
const slackText = (text) => slackEscape(text.replace(/\*\*([^*]+)\*\*/g, '*$1*'));

export function renderSlack(diff, {prUrl, event}) {
  const number = (prUrl.match(/\/pull\/(\d+)/) || [])[1];
  const label = number ? `${diff.repo || 'docusaurus-config'}#${number}` : prUrl;
  const verb = event === 'updated' ? 'updated (upstream changed again)' : 'opened';
  const rendered = diff.changes.filter((c) => c.rendered);
  const lines = [`*Provider menu sync PR ${verb}:* <${prUrl}|${slackEscape(label)}>`];
  lines.push(`Upstream catalog generated ${slackEscape(diff.after.generated || 'n/a')}: ${rendered.length} menu change(s)${diff.changes.length > rendered.length ? `, ${diff.changes.length - rendered.length} not shown in the menu` : ''}.`);
  if (rendered.length) {
    lines.push('', '*To check off after merging:*');
    for (const c of rendered) lines.push(`- ${slackText(c.text)}`);
  }
  const warnings = [];
  for (const [slug, p] of Object.entries(diff.probes || {})) {
    if (!p.ok) warnings.push(`\`${slug}\` site is not live yet (${p.status ? `HTTP ${p.status}` : 'no response'})`);
  }
  for (const c of diff.changes.filter((x) => x.removal)) warnings.push(`confirm: ${slackText(c.text)}`);
  for (const n of diff.newHookSites || []) {
    if (n.hook !== true) warnings.push(`\`${n.slug}\` is a new Netlify site: run \`node scripts/menu-sync/netlify-hooks.mjs\` to add its build hook`);
  }
  if (warnings.length) {
    lines.push('', '*Before merging:*');
    for (const w of warnings) lines.push(`- ${w}`);
  }
  if (rendered.length) {
    const manual = diff.manualSites || [];
    lines.push('', `Rollout after merge: ${diff.siteCount - manual.length} site(s) redeploy through menu-sync${manual.length ? `, ${manual.length} by hand (${manual.map((s) => `\`${s}\``).join(', ')})` : ''}. Each site is ticked in the PR as its live menu verifies.`);
  }
  return {text: lines.join('\n'), unfurl_links: false, unfurl_media: false};
}

function output(name, value) {
  const line = `${name}=${typeof value === 'string' ? value : JSON.stringify(value)}`;
  console.log(`output ${line}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
}

function parseArgs(argv) {
  const args = {files: [], manual: null, probe: false, md: null, json: null, runUrl: '', preflight: '', slack: null, prUrl: '', event: 'opened', out: null};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--manual') args.manual = argv[++i];
    else if (a === '--probe') args.probe = true;
    else if (a === '--md') args.md = argv[++i];
    else if (a === '--json') args.json = argv[++i];
    else if (a === '--run-url') args.runUrl = argv[++i] || '';
    else if (a === '--preflight') args.preflight = argv[++i] || '';
    else if (a === '--slack') args.slack = argv[++i];
    else if (a === '--pr-url') args.prUrl = argv[++i] || '';
    else if (a === '--event') args.event = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else args.files.push(a);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.slack) {
    if (!args.prUrl || !args.out || !['opened', 'updated'].includes(args.event)) {
      throw new Error('usage: vendor-diff.mjs --slack <diff.json> --pr-url <url> --event opened|updated --out <slack.json>');
    }
    const diff = JSON.parse(fs.readFileSync(args.slack, 'utf8'));
    fs.writeFileSync(args.out, `${JSON.stringify(renderSlack(diff, args))}\n`);
    console.log(`vendor-diff: Slack payload for ${args.prUrl} (${args.event}) written to ${args.out}`);
    return;
  }
  const [vendoredPath, candidatePath] = args.files;
  if (!vendoredPath || !candidatePath) {
    throw new Error('usage: vendor-diff.mjs <vendored.json> <candidate.json> [--manual file] [--probe] [--md file] [--json file] [--run-url url] [--preflight url]');
  }
  const before = readCatalog(vendoredPath);
  const after = readCatalog(candidatePath);
  const problems = validateCatalog(after, 'candidate');
  if (problems.length) {
    console.error('vendor-diff: the upstream catalog fails validation; nothing is vendored:');
    for (const p of problems) console.error(`  - ${p}`);
    process.exitCode = 2;
    return;
  }
  const changes = normalised(before) === normalised(after) ? [] : diffCatalogs(before, after);
  const changed = normalised(before) !== normalised(after);
  const hash = catalogHash(after);
  const manual = readManual(args.manual);
  const probes = {};
  if (args.probe) {
    await Promise.all(changes.filter((c) => c.kind === 'provider-added').map(async (c) => {
      probes[c.slug] = await probe(c.href);
    }));
  }
  const rendered = changes.some((c) => c.rendered);
  const summary = !changed
    ? `no change (upstream generated ${after.generated || 'n/a'})`
    : changes.length
      ? `${changes.filter((c) => c.rendered).length} menu change(s), ${changes.filter((c) => !c.rendered).length} other: ${changes.map((c) => c.kind).join(', ')}`
      : 'catalog differs outside the compared fields';
  console.log(`vendor-diff: ${summary}`);
  for (const c of changes) console.log(`  ${c.rendered ? 'menu ' : 'other'} ${c.text}`);
  const sites = catalogProviders(after);
  const newHooks = newHookSites(before, after, manual);
  for (const n of newHooks) console.log(`  new Netlify site ${n.slug}: build hook ${n.hook === null ? 'unknown (secret not available)' : n.hook ? 'present' : 'missing'}`);
  const diff = {
    repo: process.env.GITHUB_REPOSITORY || 'stackql/docusaurus-config',
    changed,
    rendered,
    hash,
    summary,
    before: {generated: before.generated || null},
    after: {generated: after.generated || null, source: after.source || null},
    changes,
    probes,
    siteCount: sites.length,
    manualSites: sites.filter((p) => manual[p.slug]).map((p) => p.slug),
    newHookSites: newHooks,
  };
  if (args.json) fs.writeFileSync(args.json, `${JSON.stringify(diff, null, 2)}\n`);
  if (args.md) {
    fs.writeFileSync(args.md, `${renderBody({before, after, changes, hash, manual, probes, runUrl: args.runUrl, preflightUrl: args.preflight, newHooks})}\n`);
  }
  output('changed', String(changed));
  output('rendered', String(rendered));
  output('hash', hash);
  output('summary', summary);
  output('title', changed ? prTitle(changes) : '');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  main().catch((error) => {
    console.error(`vendor-diff: ${error.message}`);
    process.exitCode = 2;
  });
}
