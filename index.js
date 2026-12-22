// @ts-nocheck
// Shared Docusaurus config for all StackQL web properties.
//
// This module is vendored (git-cloned) by each site, not installed via yarn.
// It MUST NOT import any external package - that would fail to resolve under
// Yarn Berry PnP, since the vendored folder declares no dependencies.
// Anything needing an installed package (currently only `prism-react-renderer`)
// is passed in by the site wrapper as a parameter.

const MAIN_SITE = 'https://stackql.io';
const providerOrigin = (name) => `https://${name}-provider.stackql.io`;

// providerName is SQL-identifier-shaped (may contain underscores, e.g.
// 'entra_id'). Underscores aren't valid in DNS labels, so derive a slug for
// URLs and hostnames. providerName itself stays unchanged in user-visible
// text (titles, labels, keywords) where the underscore is correct.
//
// providerRepo is the GitHub repo name under stackql-registry, which uses
// neither separator (e.g. 'entra_id' -> 'entraid').
function providerIds(providerName) {
  return {
    providerSlug: providerName.replace(/_/g, '-'),
    providerRepo: providerName.replace(/_/g, ''),
  };
}

// The Providers menu is a two-level dropdown (category -> provider) built
// from the provider catalog the main site publishes at
// https://stackql.io/providers.json (stackql.io repo: plugins/provider-catalog,
// generated from src/configs/providers.json on every build). This repo
// vendors a reviewed copy, catalog/providers.json: the menu-vendor workflow
// opens a PR whenever the published catalog changes, and merging it is what
// changes the menu (README, "Propagation"). sharedPlugin below reads the
// vendored copy when the consuming site builds and hands it to the menu
// component (theme/NavbarItem) as plugin global data. A catalog that does
// not validate fails the build (README, "Reliability").
// STACKQL_PROVIDER_CATALOG overrides the source with a URL or a local file
// path, for building against an unpublished catalog.
const PROVIDER_CATALOG_URL = `${MAIN_SITE}/providers.json`;
// Resolved against this file, so it holds wherever the repo is vendored.
const VENDORED_CATALOG = require('path').join(__dirname, 'catalog', 'providers.json');

const awsSvg =
  `<svg preserveAspectRatio="none" width="30" height="20" viewBox="14.7 23 42 26.2" xmlns="http://www.w3.org/2000/svg"><polygon points="27.09 35.764 25.984 40.34 28.182 40.34 27.115 35.764" fill="#F7981F"/><path d="m16.302 40.744v0.666c0 3.311 3.579 6.66 7.991 6.66h23.533c4.412 0 7.991-3.35 7.991-6.66v-0.666c0-3.078-3.098-6.943-7.081-7.283-0.089-2.752-2.342-4.955-5.113-4.955-1.076 0-2.074 0.334-2.898 0.9-1.58-3.52-5.107-5.977-9.216-5.977-5.579 0-10.101 4.521-10.101 10.102 0 0.1 0.012 0.195 0.015 0.293-2.993 0.867-5.121 4.371-5.121 6.92zm12.699 3.055l-0.572-2.275h-2.717l-0.599 2.275h-1.547l2.639-9.283h1.898l2.444 9.283h-1.546zm9.012 0h-1.716l-1.196-6.994h-0.026l-1.183 6.994h-1.716l-1.795-9.283h1.496l1.221 7.215h0.027l1.221-7.215h1.561l1.248 7.254h0.026l1.209-7.254h1.469l-1.846 9.283zm5.433 0.181c-2.301 0-2.821-1.533-2.821-2.834v-0.221h1.482v0.234c0 1.131 0.494 1.703 1.521 1.703 0.936 0 1.403-0.664 1.403-1.354 0-0.975-0.493-1.404-1.325-1.65l-1.015-0.352c-1.353-0.52-1.937-1.221-1.937-2.547 0-1.691 1.144-2.627 2.886-2.627 2.379 0 2.626 1.482 2.626 2.443v0.209h-1.482v-0.195c0-0.846-0.377-1.34-1.3-1.34-0.637 0-1.248 0.352-1.248 1.34 0 0.793 0.403 1.195 1.392 1.572l1 0.365c1.313 0.467 1.886 1.184 1.886 2.457 1e-3 1.979-1.196 2.797-3.068 2.797z" fill="#F7981F"/><path d="m26.205 34.516l-2.639 9.283h1.547l0.599-2.275h2.717l0.572 2.275h1.547l-2.444-9.283h-1.899zm-0.221 5.824l1.105-4.576h0.025l1.066 4.576h-2.196z" fill="#fff"/><polygon points="37.181 41.77 37.154 41.77 35.906 34.516 34.346 34.516 33.125 41.73 33.098 41.73 31.877 34.516 30.381 34.516 32.176 43.799 33.892 43.799 35.074 36.805 35.101 36.805 36.297 43.799 38.013 43.799 39.858 34.516 38.39 34.516" fill="#fff"/><path d="m44.629 38.729l-1-0.365c-0.988-0.377-1.392-0.779-1.392-1.572 0-0.988 0.611-1.34 1.248-1.34 0.923 0 1.3 0.494 1.3 1.34v0.195h1.482v-0.209c0-0.961-0.247-2.443-2.626-2.443-1.742 0-2.886 0.936-2.886 2.627 0 1.326 0.584 2.027 1.937 2.547l1.015 0.352c0.832 0.246 1.325 0.676 1.325 1.65 0 0.689-0.468 1.354-1.403 1.354-1.027 0-1.521-0.572-1.521-1.703v-0.234h-1.482v0.221c0 1.301 0.521 2.834 2.821 2.834 1.872 0 3.068-0.818 3.068-2.795 0-1.276-0.573-1.993-1.886-2.459z" fill="#fff"/></svg>`;
const azureSvg =
  `<svg width="20" height="20" viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="e399c19f-b68f-429d-b176-18c2117ff73c" x1="-1032.172" x2="-1059.213" y1="145.312" y2="65.426" gradientTransform="matrix(1 0 0 -1 1075 158)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#114a8b"/><stop offset="1" stop-color="#0669bc"/></linearGradient><linearGradient id="ac2a6fc2-ca48-4327-9a3c-d4dcc3256e15" x1="-1023.725" x2="-1029.98" y1="108.083" y2="105.968" gradientTransform="matrix(1 0 0 -1 1075 158)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-opacity=".3"/><stop offset=".071" stop-opacity=".2"/><stop offset=".321" stop-opacity=".1"/><stop offset=".623" stop-opacity=".05"/><stop offset="1" stop-opacity="0"/></linearGradient><linearGradient id="a7fee970-a784-4bb1-af8d-63d18e5f7db9" x1="-1027.165" x2="-997.482" y1="147.642" y2="68.561" gradientTransform="matrix(1 0 0 -1 1075 158)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3ccbf4"/><stop offset="1" stop-color="#2892df"/></linearGradient></defs><path fill="url(#e399c19f-b68f-429d-b176-18c2117ff73c)" d="M33.338 6.544h26.038l-27.03 80.087a4.152 4.152 0 0 1-3.933 2.824H8.149a4.145 4.145 0 0 1-3.928-5.47L29.404 9.368a4.152 4.152 0 0 1 3.934-2.825z"/><path fill="#0078d4" d="M71.175 60.261h-41.29a1.911 1.911 0 0 0-1.305 3.309l26.532 24.764a4.171 4.171 0 0 0 2.846 1.121h23.38z"/><path fill="url(#ac2a6fc2-ca48-4327-9a3c-d4dcc3256e15)" d="M33.338 6.544a4.118 4.118 0 0 0-3.943 2.879L4.252 83.917a4.14 4.14 0 0 0 3.908 5.538h20.787a4.443 4.443 0 0 0 3.41-2.9l5.014-14.777 17.91 16.705a4.237 4.237 0 0 0 2.666.972H81.24L71.024 60.261l-29.781.007L59.47 6.544z"/><path fill="url(#a7fee970-a784-4bb1-af8d-63d18e5f7db9)" d="M66.595 9.364a4.145 4.145 0 0 0-3.928-2.82H33.648a4.146 4.146 0 0 1 3.928 2.82l25.184 74.62a4.146 4.146 0 0 1-3.928 5.472h29.02a4.146 4.146 0 0 0 3.927-5.472z"/></svg>`;
const TwitterSvg =
  `<svg style="fill: #1DA1F2; vertical-align: middle;" width="20" height="20" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M459.37 151.716c.325 4.548.325 9.097.325 13.645 0 138.72-105.583 298.558-298.558 298.558-59.452 0-114.68-17.219-161.137-47.106 8.447.974 16.568 1.299 25.34 1.299 49.055 0 94.213-16.568 130.274-44.832-46.132-.975-84.792-31.188-98.112-72.772 6.498.974 12.995 1.624 19.818 1.624 9.421 0 18.843-1.3 27.614-3.573-48.081-9.747-84.143-51.98-84.143-102.985v-1.299c13.969 7.797 30.214 12.67 47.431 13.319-28.264-18.843-46.781-51.005-46.781-87.391 0-19.492 5.197-37.36 14.294-52.954 51.655 63.675 129.3 105.258 216.365 109.807-1.624-7.797-2.599-15.918-2.599-24.04 0-57.828 46.782-104.934 104.934-104.934 30.213 0 57.502 12.67 76.67 33.137 23.715-4.548 46.456-13.32 66.599-25.34-7.798 24.366-24.366 44.833-46.132 57.827 21.117-2.273 41.584-8.122 60.426-16.243-14.292 20.791-32.161 39.308-52.628 54.253z"></path></svg>`;

const providersAnnouncement = `${azureSvg} Microsoft Azure and ${awsSvg} AWS providers for StackQL available now`;
const gitHubStarAccouncement = `<b>If you like StackQL, give it a ⭐️ on <a target="_blank" rel="noopener noreferrer" href="https://github.com/stackql/stackql">GitHub</a> and follow us on <a target="_blank" rel="noopener noreferrer" href="https://twitter.com/stackql" >Twitter</a></b> ${TwitterSvg}`;
const hacktoberfestAccouncement = `<b>🎃 Join us for <a target="_blank" rel="noopener noreferrer" href="https://github.com/stackql/stackql/issues?q=is%3Aissue+is%3Aopen+label%3Ahacktoberfest">Hacktoberfest</a>`;

// Shared paths registered locally on every consumer site by sharedPlugin
// below. Each entry registers a route at the consumer site that
// client-side-redirects to the target. Items can then use `to:` instead of
// `href:`, which keeps them looking internal (no external-link icon) and
// makes typed/bookmarked URLs land on the right page instead of 404ing.
//
// Four groups of redirects:
//   - top-level shared destinations on the main site (Install, Blog, etc.)
//   - the main site's blog sections (one content-blog instance each)
//   - deep doc paths on the main site (AI Agents children, Quick Starts)
//   - the legacy /providers/databricks family path
//
// The rows of the Providers menu are not in this map: they are plain
// anchors to the catalog page's sections and to the microsites (see
// theme/NavbarItem). The /providers top-level entry targets the catalog
// page on the main site.

// Blog sections on the main site. Keep in step with `blogSections` in
// stackql.io/docusaurus.config.js. "Tutorials" means the blog section; the
// docs walkthroughs formerly at /docs/tutorials are "Quick Starts".
const BLOG_SECTIONS = [
  { slug: 'product', label: 'Product Announcements', navLabel: '📣 Product Announcements' },
  { slug: 'providers', label: 'Provider Announcements', navLabel: '📣 Provider Announcements' },
  { slug: 'tutorials', label: 'Tutorials' },
];

const REDIRECTS = {
  // The main site is docs-only with the docs tree at its root (no /docs
  // prefix); targets below point at the canonical pages, not at the main
  // site's own redirect stubs.
  '/install':                       `${MAIN_SITE}/installing-stackql`,
  // no '/ai-agents' entry: "AI Agents" is a dropdown with no page of its
  // own on the main site; its children are the MCP routes below
  '/stackql-deploy':                `${MAIN_SITE}/stackql-deploy`,
  '/providers':                     `${MAIN_SITE}/providers`,
  '/blog':                          `${MAIN_SITE}/blog`,
  ...Object.fromEntries(
    BLOG_SECTIONS.map(({ slug }) => [`/blog/${slug}`, `${MAIN_SITE}/blog/${slug}`]),
  ),
  // legacy path kept for bookmarks; the main site 301s it the same way
  '/tutorials':                     `${MAIN_SITE}/blog/tutorials`,
  '/contact-us':                    `${MAIN_SITE}/contact-us`,
  '/stackqldocs':                   `${MAIN_SITE}/`,
  '/docs/command-line-usage/mcp':   `${MAIN_SITE}/command-line-usage/mcp`,
  '/docs/mcp':                      `${MAIN_SITE}/mcp`,
  '/docs/mcp/embedded':             `${MAIN_SITE}/mcp/embedded`,
  // the query library is its own site, proxied under this path on stackql.io
  '/docs/query-library':            `${MAIN_SITE}/docs/query-library/`,
  '/docs/quick-starts':             `${MAIN_SITE}/quick-starts`,
  // legacy family-level path kept for bookmarks (the main site 301s it too).
  // The per-provider /providers/<slug> routes that used to sit beside it
  // went with the featured list: the menu links to the microsites directly.
  '/providers/databricks':          `${providerOrigin('databricks-account')}/`,
};

// Built from BLOG_SECTIONS so the "More" menu, the footer and the redirect
// map can't drift apart. The header carries the bullhorn labels, the
// footer the plain ones; the /blog landing page is not linked from either,
// matching the main site.
const blogSectionNavItems = BLOG_SECTIONS.map(({ slug, label, navLabel }) => ({
  label: navLabel || label,
  to: `/blog/${slug}`,
}));
const blogSectionFooterItems = BLOG_SECTIONS.map(({ slug, label }) => ({
  label,
  to: `/blog/${slug}`,
}));

const footerStackQLItems = [
  { label: 'Documentation', to: '/stackqldocs' },
  { label: 'Install', to: '/install' },
  { label: 'Contact us', to: '/contact-us' },
];

const footerMoreItems = [
  { label: 'Providers', to: '/providers' },
  { label: 'stackql-deploy', to: '/stackql-deploy' },
  ...blogSectionFooterItems,
  { label: 'Quick Starts', to: '/docs/quick-starts' },
];

// Full route path of a shared redirect on a consumer site. Docusaurus route
// paths carry the site's baseUrl (always '/'-wrapped), so a site served
// under a prefix - the query library at stackql.io/docs/query-library/ -
// gets /docs/query-library/install, while a microsite at '/' gets /install.
function redirectRoute(baseUrl, from) {
  return `${(baseUrl || '/').replace(/\/+$/, '')}${from}`;
}

// True when a redirect target is the consuming site itself. selfUrl is the
// site's public URL (origin + baseUrl); trailing slashes are ignored.
function isSelf(to, selfUrl) {
  if (!selfUrl) return false;
  const strip = (u) => String(u || '').replace(/\/+$/, '');
  return strip(to) === strip(selfUrl);
}

// The REDIRECTS entries a consumer site registers: all of them, minus the
// one that targets the site itself when selfUrl is given. That entry would
// be a page redirecting to its own site, and on a site served under a
// prefix it collides with the baseUrl root: on the query library the route
// /docs/query-library/docs/query-library builds to docs/query-library.html,
// which Netlify's pretty-URL handling then serves (after a 301 that drops
// the trailing slash) in place of the /docs/query-library/ landing page on
// any direct hit on the origin, looping with the site's own prefix redirect.
function redirectEntries(selfUrl) {
  return Object.entries(REDIRECTS).filter(([, to]) => !isSelf(to, selfUrl));
}

// Every shared redirect route on a consumer site: for sitemap
// ignorePatterns, structured-data exclusions and the like. Pass the same
// selfUrl as to redirectsPlugin so the two lists agree.
function redirectRoutes(baseUrl, { selfUrl } = {}) {
  return redirectEntries(selfUrl).map(([from]) => redirectRoute(baseUrl, from));
}

// The provider catalog for the Providers menu, read from `source`: an
// http(s) URL or a local file path (VENDORED_CATALOG unless overridden).
// Checked against the version-1 shape documented in the main site's
// plugins/provider-catalog; anything off fails the build with a message
// naming the source. Network errors and 5xx responses are retried twice.
// Memoised per source, so a multi-locale build fetches once.
const catalogCache = new Map();
function loadProviderCatalog(source) {
  if (!catalogCache.has(source)) {
    catalogCache.set(source, readProviderCatalog(source));
  }
  return catalogCache.get(source);
}

async function readProviderCatalog(source) {
  const text = await readCatalogSource(source);
  let catalog;
  try {
    catalog = JSON.parse(text);
  } catch (error) {
    throw new Error(`[stackql-shared] the provider catalog at ${source} is not JSON: ${error.message}`);
  }
  const fail = (what) => {
    throw new Error(`[stackql-shared] the provider catalog at ${source} ${what}`);
  };
  const text1 = (value) => typeof value === 'string' && value.length > 0;
  if (!catalog || catalog.version !== 1) fail('is not a version 1 catalog');
  if (!Array.isArray(catalog.categories)) fail('has no categories array');
  catalog.categories.forEach((category, ci) => {
    const where = `category #${ci}`;
    if (!text1(category.id)) fail(`${where} has no id`);
    if (!text1(category.name)) fail(`${where} has no name`);
    if (!text1(category.url)) fail(`${where} has no url`);
    if (!Array.isArray(category.providers)) fail(`${where} has no providers array`);
    category.providers.forEach((provider, pi) => {
      const which = `${where} provider #${pi}`;
      if (!text1(provider.name)) fail(`${which} has no name`);
      if (!text1(provider.href)) fail(`${which} has no href`);
    });
  });
  return catalog;
}

async function readCatalogSource(source) {
  if (!source.startsWith('http://') && !source.startsWith('https://')) {
    // a local path; Node built-ins are fine here, only npm packages are not
    const fs = require('fs');
    return fs.promises.readFile(source, 'utf8');
  }
  const attempts = 3;
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(source, { headers: { accept: 'application/json' } });
      if (response.ok) return await response.text();
      const error = new Error(`HTTP ${response.status}`);
      error.retryable = response.status >= 500;
      throw error;
    } catch (error) {
      lastError = error;
      if (error.retryable === false || attempt === attempts) break;
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
  throw new Error(
    `[stackql-shared] could not fetch the provider catalog from ${source} (${lastError.message}). ` +
      'The Providers menu is built from it, so the build stops here and the previous deploy stays live. ' +
      'Set STACKQL_PROVIDER_CATALOG to another URL or to a local copy of the catalog to build without it.',
  );
}

// Docusaurus plugin: the shared chrome's runtime pieces, registered once by
// every consumer (createConfig does it; a composing site adds it to its
// plugins). Three jobs:
//   - a client-side redirect route for each REDIRECTS entry, rendered by
//     @site/.shared-config/components/Redirect.js;
//   - the provider catalog, fetched in loadContent and published as this
//     plugin's global data for the Providers menu (theme/NavbarItem);
//   - the theme folder (./theme) that registers the menu's navbar item
//     type, so no consumer swizzles anything.
// Both paths resolve against the consumer site's root, where this repo is
// vendored as .shared-config (README, step 2). Options
// (plugins: [[sharedPlugin, { selfUrl, catalogUrl }]]): selfUrl drops the
// redirect that targets the site itself (see redirectEntries); catalogUrl
// replaces VENDORED_CATALOG, and the STACKQL_PROVIDER_CATALOG
// environment variable wins over both. createConfig passes none.
function sharedPlugin(context, { selfUrl, catalogUrl } = {}) {
  const { baseUrl } = context.siteConfig;
  const catalogSource = process.env.STACKQL_PROVIDER_CATALOG || catalogUrl || VENDORED_CATALOG;
  return {
    name: 'stackql-shared',
    getThemePath() {
      return `${context.siteDir}/.shared-config/theme`;
    },
    async loadContent() {
      const catalog = await loadProviderCatalog(catalogSource);
      const providers = catalog.categories.reduce((n, c) => n + c.providers.length, 0);
      console.log(
        `[stackql-shared] provider catalog from ${catalogSource}: ${catalog.categories.length} categories, ${providers} providers`,
      );
      return catalog;
    },
    async contentLoaded({ content, actions }) {
      const { addRoute, createData, setGlobalData } = actions;
      setGlobalData({ catalog: content });
      for (const [from, to] of redirectEntries(selfUrl)) {
        const dataPath = await createData(
          `redirect${from.replace(/\//g, '_')}.json`,
          JSON.stringify({ to }),
        );
        addRoute({
          path: redirectRoute(baseUrl, from),
          component: '@site/.shared-config/components/Redirect.js',
          modules: { target: dataPath },
          exact: true,
        });
      }
    },
  };
}

// The plugin's former name, kept so a site that composes its own config
// does not break on the rename.
const redirectsPlugin = sharedPlugin;

// Shared site logo. It points at the consumer site's own root and the image
// is served from the main site so microsites don't have to vendor it. A site
// whose root is not the brand home (the query library) overrides `href`.
// navbar.logo only accepts `href:`; a relative href stays internal.
function buildLogo() {
  return {
    alt: 'StackQL',
    href: '/',
    src: `${MAIN_SITE}/img/logo-original.svg`,
    srcDark: `${MAIN_SITE}/img/logo-white.svg`,
  };
}

// A shared `to:` item whose redirect target is the consuming site itself
// becomes an internal link to that site's root. For a property that is one
// of the shared destinations (the query library, listed under AI Agents),
// its own menu entry would otherwise bounce through a redirect page back to
// where it started. The comparison lives here, next to REDIRECTS, so the
// consumer never has to know which label or path to look for.
function localiseSelf(item, selfUrl) {
  return item.to && isSelf(REDIRECTS[item.to], selfUrl) ? { ...item, to: '/' } : item;
}

// themeConfig.navbar for every StackQL property. Returns a fresh object with
// fresh arrays on each call, so a consumer composing its own config can
// replace the logo or map over the items without touching the shared
// template. Every `to:` below is a REDIRECTS key. `selfUrl` is the
// consuming site's public URL (origin + baseUrl) and is optional: see
// localiseSelf. createConfig passes none, since no microsite is a shared
// destination.
function buildNavbar({ selfUrl } = {}) {
  const self = (item) => localiseSelf(item, selfUrl);
  const items = [
    {
      to: '/install',
      label: 'Install',
      position: 'left',
    },
    {
      type: 'dropdown',
      label: 'AI Agents',
      position: 'left',
      // Four main-site destinations, registered in REDIRECTS so they appear
      // local: the MCP server CLI doc, the MCP tools index, the embedded
      // MCP guide and the query library (its own site, proxied under
      // stackql.io/docs/query-library/).
      items: [
        { to: '/docs/command-line-usage/mcp', label: 'MCP Server' },
        { to: '/docs/mcp', label: 'MCP Tools' },
        { to: '/docs/mcp/embedded', label: 'Embedded MCP' },
        { to: '/docs/query-library', label: 'Query Library' },
      ],
    },
    {
      to: '/stackql-deploy',
      label: 'stackql-deploy',
      position: 'left',
    },
    {
      // Two-level menu (category -> provider) generated from the vendored
      // copy of the main site's provider catalog when the site builds:
      // VENDORED_CATALOG, sharedPlugin and theme/NavbarItem. The label itself goes to the
      // catalog page through the shared /providers redirect.
      type: 'custom-providersDropdown',
      label: 'Providers',
      to: '/providers',
      position: 'left',
    },
    {
      type: 'dropdown',
      label: 'More',
      position: 'left',
      items: [
        ...blogSectionNavItems,
        { to: '/docs/quick-starts', label: 'Quick Starts' },
      ],
    },
    {
      href: 'https://github.com/stackql/stackql',
      position: 'right',
      className: 'header-github-link',
      'aria-label': 'GitHub repository',
    },
  ];
  return {
    logo: buildLogo(),
    items: items.map((item) =>
      item.items ? { ...self(item), items: item.items.map(self) } : self(item),
    ),
  };
}

// themeConfig.footer for every StackQL property, same contract as buildNavbar.
function buildFooter({ selfUrl } = {}) {
  const self = (item) => localiseSelf(item, selfUrl);
  return {
    style: 'dark',
    logo: buildLogo(),
    links: [
      { title: 'StackQL', items: footerStackQLItems.map(self) },
      { title: 'More', items: footerMoreItems.map(self) },
    ],
    copyright: `© ${new Date().getFullYear()} StackQL Studios ABN 65 656 147 054`,
  };
}

function createConfig({ providerName, providerTitle, prismThemes, overrides = {} }) {
  if (!providerName || !providerTitle) {
    throw new Error('createConfig requires providerName and providerTitle');
  }
  if (!prismThemes) {
    throw new Error('createConfig requires prismThemes (pass `themes` from prism-react-renderer)');
  }

  const { providerSlug, providerRepo } = providerIds(providerName);

  const lightCodeTheme = prismThemes.github;
  const darkCodeTheme = prismThemes.dracula;
  const nightOwlCodeTheme = prismThemes.nightOwl;

  const config = {
    title: `StackQL ${providerTitle} Provider`,
    staticDirectories: ['static'],
    tagline: `Query and Provision ${providerTitle} Resources using StackQL`,
    url: `https://${providerSlug}-provider.stackql.io`,
    baseUrl: '/',
    onBrokenLinks: 'warn',
    favicon: '/favicon.ico',
    organizationName: 'stackql',
    projectName: `stackql-provider-${providerRepo}`,
    baseUrlIssueBanner: false,
    trailingSlash: false,
    i18n: {
      defaultLocale: 'en',
      locales: ['en'],
    },
    headTags: [
      { tagName: 'link', attributes: { rel: 'preconnect', href: 'https://fonts.googleapis.com' } },
      { tagName: 'link', attributes: { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: 'anonymous' } },
      { tagName: 'link', attributes: { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' } },
      { tagName: 'link', attributes: { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' } },
      { tagName: 'link', attributes: { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' } },
      { tagName: 'link', attributes: { rel: 'manifest', href: '/site.webmanifest' } },
      { tagName: 'link', attributes: { rel: 'mask-icon', href: '/safari-pinned-tab.svg', color: '#0f4c81' } },
      {
        tagName: 'script',
        attributes: { type: 'application/ld+json' },
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          'name': `StackQL ${providerTitle} Provider`,
          'description': `Query and Provision ${providerTitle} Resources using StackQL`,
          'applicationCategory': 'DeveloperApplication',
          'operatingSystem': 'Cross-platform',
          'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'USD' },
        }),
      },
    ],
    plugins: [
      '@docusaurus/plugin-ideal-image',
      sharedPlugin,
    ],
    presets: [
      [
        '@docusaurus/preset-classic',
        {
          gtag: {
            trackingID: 'G-M7GH68KJ3F',
            anonymizeIP: true,
          },
          sitemap: {
            changefreq: 'weekly',
            priority: 0.5,
            // The shared redirect pages are not content: keep them out of
            // the sitemap. The pages themselves carry a canonical to their
            // target and a meta refresh (components/Redirect.js).
            ignorePatterns: ['/search', ...redirectRoutes('/')],
            filename: 'sitemap.xml',
          },
          pages: {},
          docs: {
            sidebarPath: './sidebars.js',
            path: 'docs',
            routeBasePath: '/',
            sidebarCollapsible: true,
            showLastUpdateTime: false,
            editUrl: `https://github.com/stackql-registry/stackql-provider-${providerRepo}/edit/main/`,
          },
          blog: false,
          theme: {
            customCss: './src/css/global.css',
          },
        },
      ],
    ],
    markdown: {
      mermaid: true,
      hooks: {
        onBrokenMarkdownLinks: 'warn',
      },
    },
    themes: ['@docusaurus/theme-mermaid'],
    themeConfig: {
      metadata: [
        { name: 'robots', content: 'index,follow' },
        { name: 'keywords', content: `stackql, sql, ${providerName}, ${providerTitle.toLowerCase()}, ai agents, agentic ai, infrastructure as code, cloud services, api, devops, control plane, data plane` },
        { name: 'twitter:site', content: '@stackql' },
        { name: 'twitter:creator', content: '@stackql' },
        { name: 'twitter:title', content: `StackQL ${providerTitle} Provider` },
        { name: 'twitter:description', content: `Query and Provision ${providerTitle} Resources using StackQL` },
        { name: 'og:locale', content: 'en_US' },
        { name: 'og:site_name', content: `StackQL ${providerTitle} Provider` },
        { name: 'msapplication-TileColor', content: '#2d89ef' },
        { name: 'theme-color', content: '#ffffff' },
      ],
      // Announcement bar disabled for now - reinstate by uncommenting.
      // announcementBar: {
      //   id: 'support_us',
      //   content: hacktoberfestAccouncement,
      //   backgroundColor: '#A9BCD0',
      //   textColor: '#1A4E82',
      //   isCloseable: true,
      // },
      // announcementBarActive: false,
      // announcementBarLink: 'https://github.com/stackql/stackql',
      image: '/img/stackql-featured-image.png',
      docs: {
        sidebar: {
          hideable: true,
        },
      },
      navbar: buildNavbar(),
      footer: buildFooter(),
      colorMode: {
        respectPrefersColorScheme: true,
      },
      prism: {
        additionalLanguages: ['powershell'],
        darkTheme: darkCodeTheme,
        theme: (() => {
          const theme = nightOwlCodeTheme;
          // Differentiate YAML keys from values in the nightOwl palette.
          theme.styles.push({
            types: ['atrule'],
            style: { color: 'rgb(255, 203, 139)' },
          });
          return theme;
        })(),
      },
    },
  };

  return { ...config, ...overrides };
}

// Structured data (JSON-LD) for a provider microsite, opt-in while it is
// piloted (README, "Structured data"). Sites that do not call this are
// unchanged.
const STRUCTURED_DATA_PLUGIN = '@stackql/docusaurus-plugin-structured-data';
const CLASSIC_PRESETS = ['@docusaurus/preset-classic', 'classic'];

// stackql.io's Organization, as its own graph states it (stackql.io repo:
// themeConfig.structuredData.organization, siteConfig.title and url). A
// microsite names it by @id instead of describing a second organization.
// Keep in step with that config.
const MAIN_SITE_ORGANIZATION = {
  '@id': `${MAIN_SITE}/#organization`,
  name: 'StackQL',
  url: MAIN_SITE,
  logo: {
    '@type': 'ImageObject',
    inLanguage: 'en-US',
    '@id': `${MAIN_SITE}/#logo`,
    url: `${MAIN_SITE}/android-chrome-512x512.png`,
    contentUrl: `${MAIN_SITE}/android-chrome-512x512.png`,
    width: 512,
    height: 512,
    caption: 'StackQL',
  },
  sameAs: [
    'https://twitter.com/stackql',
    'https://www.linkedin.com/company/stackql',
    'https://github.com/stackql',
    'https://www.youtube.com/@stackql',
    'https://hub.docker.com/u/stackql',
  ],
};

const pluginName = (entry) =>
  typeof entry === 'string' ? entry : Array.isArray(entry) && typeof entry[0] === 'string' ? entry[0] : null;

// A head tag that is a JSON-LD SoftwareApplication (the one createConfig
// writes by hand), recognised by its parsed @type rather than its position.
function isSoftwareApplicationJsonLd(tag) {
  if (!tag || tag.tagName !== 'script') return false;
  if (!tag.attributes || tag.attributes.type !== 'application/ld+json') return false;
  try {
    const types = [].concat(JSON.parse(tag.innerHTML)['@type']);
    return types.includes('SoftwareApplication');
  } catch {
    return false;
  }
}

// Adds @stackql/docusaurus-plugin-structured-data to a createConfig result,
// with the settings every provider microsite shares, and returns the config.
//
//   export default withStructuredData(
//     createConfig({ providerName, providerTitle, prismThemes }),
//     { providerName, providerTitle },
//   );
//
// The plugin is registered by name, so it resolves from the site's own
// node_modules (the site adds the dependency) and this module still imports
// nothing. Also: the hand-written SoftwareApplication JSON-LD head tag is
// removed (the plugin emits one on the provider-intro page instead, from its
// `softwareApplication: true` front matter), and the docs plugin's
// showLastUpdateTime is turned on so dateModified is the page's last commit.
// That needs full git history at build time (fetch-depth: 0 on GitHub
// Pages); a shallow clone gives every page the same date.
function withStructuredData(config, { providerName, providerTitle } = {}) {
  if (!providerName || !providerTitle) {
    throw new Error('withStructuredData requires providerName and providerTitle');
  }
  if (!config || typeof config !== 'object') {
    throw new Error('withStructuredData takes the config createConfig returned');
  }
  const plugins = Array.isArray(config.plugins) ? config.plugins : [];
  if (plugins.some((entry) => /docusaurus-plugin-structured-data/.test(pluginName(entry) || ''))) {
    throw new Error(
      `withStructuredData: ${STRUCTURED_DATA_PLUGIN} is already in config.plugins; remove it, or do not call withStructuredData`,
    );
  }
  if (config.themeConfig && config.themeConfig.structuredData) {
    throw new Error('withStructuredData: config.themeConfig.structuredData is already set; withStructuredData owns it');
  }
  const [preset, ...otherPresets] = Array.isArray(config.presets) ? config.presets : [];
  const presetName = Array.isArray(preset) ? preset[0] : preset;
  if (!CLASSIC_PRESETS.includes(presetName)) {
    throw new Error(
      `withStructuredData: config.presets[0] must be ['@docusaurus/preset-classic', { ... }] (got ${JSON.stringify(presetName)})`,
    );
  }
  const presetOptions = (Array.isArray(preset) && preset[1]) || {};
  if (presetOptions.docs === false) {
    throw new Error('withStructuredData: the classic preset has docs: false; provider microsites need the docs plugin');
  }

  const { providerRepo } = providerIds(providerName);
  const repo = `stackql-provider-${providerRepo}`;

  config.plugins = [...plugins, STRUCTURED_DATA_PLUGIN];
  config.headTags = (config.headTags || []).filter((tag) => !isSoftwareApplicationJsonLd(tag));
  config.presets = [
    [presetName, { ...presetOptions, docs: { ...presetOptions.docs, showLastUpdateTime: true } }],
    ...otherPresets,
  ];
  config.themeConfig = {
    ...config.themeConfig,
    structuredData: {
      // Docusaurus already emits a BreadcrumbList on docs pages
      nativeStructuredData: 'reuse',
      // the shared redirect stubs (/install, /docs/mcp, ...) are not content
      excludedRoutes: redirectRoutes(config.baseUrl || '/'),
      // docs live at '/'; the /docs/* routes here are redirect stubs
      techArticleRoutePrefixes: [],
      techArticleDocsInstances: ['default'],
      // themeConfig.image, img/stackql-featured-image.png
      featuredImageDimensions: { width: 1200, height: 627 },
      // provider sites have no /search
      website: { potentialAction: [] },
      // the plugin's default speakable selectors minus [data-speakable]: no
      // page here carries that attribute, and validator.schema.org reports
      // a speakable selector that matches nothing as an error
      speakable: { cssSelector: ['h1', 'article p:first-of-type'] },
      organization: structuredClone(MAIN_SITE_ORGANIZATION),
      softwareSourceCode: {
        name: repo,
        codeRepository: `https://github.com/stackql-registry/${repo}`,
        author: { '@id': MAIN_SITE_ORGANIZATION['@id'] },
      },
      softwareApplication: {
        name: `StackQL ${providerTitle} Provider`,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'macOS, Linux, Windows',
        isAccessibleForFree: true,
        downloadUrl: `${MAIN_SITE}/installing-stackql`,
      },
    },
  };
  return config;
}

module.exports = {
  createConfig,
  // Opt-in structured data for a provider microsite: wraps a createConfig
  // result. See README, "Structured data".
  withStructuredData,
  // Building blocks for a site whose shape createConfig cannot express (a
  // non-root baseUrl, its own plugins and presets): compose the shared
  // chrome into your own config. See README, "Composing instead of
  // createConfig".
  buildNavbar,
  buildFooter,
  sharedPlugin,
  redirectsPlugin,
  redirectRoutes,
  loadProviderCatalog,
  REDIRECTS,
  BLOG_SECTIONS,
  PROVIDER_CATALOG_URL,
  VENDORED_CATALOG,
};
