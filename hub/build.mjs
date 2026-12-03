import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { apps } from './src/apps.mjs';

const output = new URL('./.vercel/output/', import.meta.url);
const staticDir = new URL('static/', output);
const zyroOrigin = 'https://zyro-theta.vercel.app';
const dealixOrigin = 'https://dealix-neon.vercel.app';
const localBuild = process.argv.includes('--local');

function ryvenUpstream() {
  const value = process.env.RYVEN_ORIGIN;
  if (localBuild && !value) return null;
  if (!value) throw new Error('RYVEN_ORIGIN must point to the verified Ryven Vercel deployment.');

  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || (value !== url.origin && value !== url.origin + '/')
    || ['wupard.xyz', 'www.wupard.xyz'].includes(url.hostname)) {
    throw new Error('RYVEN_ORIGIN must be a dedicated HTTPS origin without a path, auth, or query.');
  }
  return url.origin;
}

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function href(value) {
  if (/^\/(?![\/\\])/.test(value) || new URL(value, 'https://wupard.xyz').protocol === 'https:' && /^https:\/\//i.test(value)) return escape(value);
  throw new Error(`Invalid app URL: ${value}`);
}

function renderCard(app, index) {
  const id = escape(app.id);
  const name = escape(app.name);
  const logo = href(app.logo);
  if (!/^#[0-9a-f]{6}$/i.test(app.accentColor)) throw new Error(`Invalid accentColor for ${app.id}`);
  const visual = app.banner
    ? `<div class="app-visual"><div class="screen"><img id="preview-${id}" src="${href(app.banner.src)}" width="${app.banner.width ?? 1200}" height="${app.banner.height ?? 700}" loading="${index < 2 ? 'eager' : 'lazy'}" decoding="async" alt="${escape(app.banner.alt)}"></div></div>`
    : `<div class="app-visual placeholder"><div class="screen"><img src="${logo}" width="50" height="50" alt=""><span>Arayüz ön izlemesi yakında</span></div></div>`;
  const action = app.status === 'active'
    ? `<a class="action" href="${href(app.url)}">${escape(app.action)}</a>`
    : '<span class="action" aria-disabled="true">Yakında</span>';

  return `<article class="app-card" id="${id}" aria-labelledby="title-${id}" style="--app-accent: ${app.accentColor}" data-reveal>
    ${app.status === 'active'
      ? `<a class="app-preview" href="${href(app.url)}" aria-label="${escape(app.action)}"${app.banner ? ` aria-describedby="preview-${id}"` : ''}>${visual}</a>`
      : visual}
    <div class="app-details">
      <div class="app-title"><img src="${logo}" width="50" height="50" alt=""><div>
        <h3 id="title-${id}">${name}</h3><p>${escape(app.category)}</p>
      </div></div>
      <p class="description">${escape(app.description)}</p>
      <ul class="features">${app.features.map(feature => `<li>${escape(feature)}</li>`).join('')}</ul>
      ${action}
    </div>
  </article>`;
}

const ryven = ryvenUpstream();
const redirects = (src, destination) => ({ src, status: 308, headers: { Location: destination } });
const routes = [
  { src: '^/sw\\.js$', headers: { 'Cache-Control': 'no-cache' }, continue: true },
  ...(ryven ? [
    redirects('^/[Rr][Yy][Vv][Ee][Nn]$', '/Ryven/'),
    { src: '^(/Ryven/.*)$', dest: `${ryven}$1` },
    redirects('^/[Rr][Yy][Vv][Ee][Nn]/(.*)$', '/Ryven/$1'),
    // Keep the installed WFIT manifest URL available while its start URL moves under Ryven.
    { src: '^/manifest\\.webmanifest$', dest: `${ryven}/Ryven/manifest.webmanifest` },
    { src: '^/__/auth(/.*)?$', dest: 'https://wfit-9de7b.firebaseapp.com/__/auth$1' }
  ] : []),
  redirects('^/[Zz][Yy][Rr][Oo]$', '/zyro/'),
  { src: '^/zyro/(.*)$', dest: `${zyroOrigin}/$1` },
  redirects('^/[Zz][Yy][Rr][Oo]/(.*)$', '/zyro/$1'),
  redirects('^/dealix$', '/dealix/'),
  { src: '^(/dealix/.*)$', dest: dealixOrigin + '$1' },
  { src: '^/windex(?:/(.*))?$', dest: 'https://windex-navy.vercel.app/$1' },
  { handle: 'filesystem' }
];

const template = await readFile(new URL('./src/index.html', import.meta.url), 'utf8');
const cards = apps.map(renderCard).join('\n');
const links = apps.filter(app => app.status === 'active')
  .map(app => `<a href="${href(app.url)}">${escape(app.name)}</a>`).join('\n');

await rm(output, { recursive: true, force: true });
await mkdir(staticDir, { recursive: true });
await cp(new URL('./src/assets/', import.meta.url), new URL('hub-assets/', staticDir), { recursive: true });
await cp(new URL('./src/legacy-worker.js', import.meta.url), new URL('sw.js', staticDir));
await writeFile(new URL('index.html', staticDir), template.replace('<!-- APP_CARDS -->', () => cards).replace('<!-- APP_LINKS -->', () => links));
await writeFile(new URL('config.json', output), JSON.stringify({ version: 3, routes }, null, 2) + '\n');
