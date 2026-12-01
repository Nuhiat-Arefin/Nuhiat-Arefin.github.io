// Writes one copy of dist/index.html per page, so a direct link answers 200.
//
// GitHub Pages has no rewrite rules. A path with no file behind it gets
// 404.html with status 404. The app still loads from there, but link previews
// and search engines see a missing page. Pages does serve /name from
// name.html, so every route gets its own .html file here, with that page's
// title, description and og:url in the head. Runs after `vite build`.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const SITE = 'https://nuhiat-arefin.github.io'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')

/**
 * Loads the content the app renders from. Vite bundles the two modules, so
 * TypeScript and its imports resolve exactly as they do in the app.
 */
async function loadContent() {
  const entry = 'virtual:static-route-content'
  const source = [
    `export { identity, projects } from ${JSON.stringify(path.join(root, 'src/config.ts'))}`,
    `export { posts } from ${JSON.stringify(path.join(root, 'src/blog/index.ts'))}`,
  ].join('\n')
  const result = await build({
    root,
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'static-route-content',
        resolveId: (id) => (id === entry ? `\0${entry}` : null),
        load: (id) => (id === `\0${entry}` ? source : null),
      },
    ],
    build: { write: false, ssr: true, minify: false, rollupOptions: { input: entry } },
  })
  const { output } = Array.isArray(result) ? result[0] : result
  const chunk = output.find((item) => item.type === 'chunk' && item.isEntry)
  return import(`data:text/javascript;base64,${Buffer.from(chunk.code).toString('base64')}`)
}

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function setMeta(html, attribute, key, value) {
  const tag = new RegExp(`(<meta ${attribute}="${key}" content=")[^"]*(")`)
  if (!tag.test(html)) throw new Error(`index.html has no <meta ${attribute}="${key}">`)
  return html.replace(tag, (_match, open, close) => open + escapeHtml(value) + close)
}

const { identity, projects, posts } = await loadContent()
const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
if (!/<title>[^<]*<\/title>/.test(shell)) throw new Error('index.html has no <title>')

/** `address` is where the page lives. It differs from `route` only for an old address the app redirects. */
function writePage({ route, title, description, address = route }) {
  const fullTitle = `${title} · ${identity.name}`
  let html = shell.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(fullTitle)}</title>`)
  html = setMeta(html, 'property', 'og:title', fullTitle)
  html = setMeta(html, 'name', 'twitter:title', fullTitle)
  html = setMeta(html, 'property', 'og:url', SITE + address)
  if (description) {
    html = setMeta(html, 'name', 'description', description)
    html = setMeta(html, 'property', 'og:description', description)
    html = setMeta(html, 'name', 'twitter:description', description)
  }
  const file = path.join(dist, `${route.slice(1)}.html`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, html)
  return path.relative(dist, file)
}

const pages = [
  ...projects.map((project) => ({
    route: `/projects/${project.slug}`,
    title: project.title,
    description: project.summary,
  })),
  ...posts.map((post) => ({
    route: `/blog/${post.slug}`,
    title: post.title,
    description: post.subtitle,
  })),
  { route: '/gsoc-2026', title: 'GSoC 2026 Final Work Product' },
]

// Old addresses that src/App.tsx redirects. Each gets a file too, pointing at the new address.
const moved = [{ from: '/blog/gsoc-2026-regolith-xdg-portal', to: '/blog/gsoc-2026-xdg-desktop-portals' }]
for (const { from, to } of moved) {
  const target = pages.find((page) => page.route === to)
  if (!target) throw new Error(`${from} redirects to ${to}, which is not a page`)
  pages.push({ ...target, route: from, address: to })
}

const written = pages.map(writePage)
console.log(`static pages: wrote ${written.length} files\n${written.map((file) => `  dist/${file}`).join('\n')}`)
