// HTML rendering. All text coming from data/config goes through esc(); URLs are
// pre-validated (http/https only) in editions.mjs and still escaped as attributes.

import { longDate, shortDate, monthLabel, weekdayShort, itemTimeLabel, pragueParts } from './format.mjs';

export const SITE_URL = 'https://info4me.cz';
const ARCHIVE_STRIP_DAYS = 14;
const FONTS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap';

export const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const num = (i) => String(i + 1).padStart(2, '0');

function plural(n, one, few, many) {
  if (n === 1) return `${n} ${one}`;
  return `${n} ${n >= 2 && n <= 4 ? few : many}`;
}

/** Page shell shared by all pages. `base` is the relative prefix to the site root ("" or "../"). */
function layout({ base, title, description, canonical, active, ctx, body, absoluteAssets = false }) {
  const assets = absoluteAssets ? '/assets/' : `${base}assets/`;
  const root = absoluteAssets ? '/' : base || './';
  const latest = ctx.latestDate;
  const navLabel =
    `<span data-fresh-date="${latest}" data-fresh-when="fresh"${latest >= ctx.today ? '' : ' hidden'}>Dnešní vydání</span>` +
    `<span data-fresh-date="${latest}" data-fresh-when="stale"${latest >= ctx.today ? ' hidden' : ''}>Poslední vydání</span>`;
  const cur = (name) => (active === name ? ' aria-current="page"' : '');
  return `<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0E0F12">
<meta property="og:type" content="website">
<meta property="og:site_name" content="info4me.cz">
<meta property="og:locale" content="cs_CZ">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n<meta property="og:url" content="${esc(canonical)}">\n` : ''}<link rel="icon" href="${assets}favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="${assets}style.css">
</head>
<body>
<a class="skip" href="#main">Přeskočit na obsah</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="${root}">
      <span class="logo" aria-hidden="true">i4</span>
      <span class="brand-text">
        <span class="brand-name">info4me<span>.cz</span></span>
        <span class="brand-tag">Ranní briefing · finance, AI, geopolitika</span>
      </span>
    </a>
    <nav class="nav" aria-label="Hlavní navigace">
      <a href="${root}"${cur('today')}>${navLabel}</a>
      <a href="${root}archiv/"${cur('archive')}>Archiv</a>
      <a href="${active === 'today' ? '#temata' : `${root}#temata`}">Témata</a>
    </nav>
  </div>
</header>
<main id="main" class="wrap main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <span>info4me.cz · osobní agregátor zpráv</span>
    <span>Obsah generuje AI (Grok) – ověřujte v uvedených zdrojích</span>
  </div>
</footer>
<script src="${assets}filter.js" defer></script>
</body>
</html>
`;
}

function imageBox({ cls, image, topicId, base, href, eager = false, hidden = false }) {
  const style = `background-image:url(${base}assets/ph/${esc(topicId)}.svg)`;
  const img = image
    ? `<img src="${esc(image)}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`
    : '';
  const attrs = `class="img ${cls}" style="${style}"`;
  return href
    ? `<a ${attrs} href="${esc(href)}" target="_blank" rel="noopener noreferrer"${hidden ? ' tabindex="-1" aria-hidden="true"' : ''}>${img}</a>`
    : `<div ${attrs}>${img}</div>`;
}

function renderHero(h, base, topicName) {
  const main = h.sources[0];
  return `<article class="hero">
      ${imageBox({ cls: 'hero-img', image: h.image, topicId: h.topic, base, href: main.url, eager: true, hidden: true })}
      <div class="hero-body">
        <span class="kicker">Téma dne · ${esc(topicName)}</span>
        <h2 class="hero-title"><a href="${esc(main.url)}" target="_blank" rel="noopener noreferrer">${esc(h.title)}</a></h2>
        ${h.summary ? `<p class="hero-summary">${esc(h.summary)}</p>` : ''}
        <ul class="chips" aria-label="Zdroje">${h.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a></li>`).join('')}</ul>
      </div>
    </article>`;
}

function renderCard(item, edition, base) {
  const time = itemTimeLabel(item.publishedAt, edition.date);
  return `<article class="card">
          ${imageBox({ cls: 'card-img', image: item.image, topicId: item.topic, base })}
          <div class="card-body">
            <div class="card-meta"><span>${esc(item.source.name)}</span>${time ? `<time datetime="${item.publishedAt.toISOString()}">${esc(time)}</time>` : ''}</div>
            <h3><a href="${esc(item.source.url)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a></h3>
            ${item.summary ? `<p>${esc(item.summary)}</p>` : ''}
          </div>
        </article>`;
}

/**
 * @param {object} p
 * @param {object} p.edition   normalized edition
 * @param {string} p.base      "" for the site root page, "../" for /YYYY-MM-DD/
 * @param {object} p.ctx       {today, latestDate, dates (newest first), topics}
 */
export function renderEditionPage({ edition, base, ctx }) {
  const topicName = Object.fromEntries(ctx.topics.map((t) => [t.id, t.name]));
  const isLatest = edition.date === ctx.latestDate;
  const heading = longDate(edition.date);
  const topicIds = new Set(edition.sections.map((s) => s.id));
  if (edition.headline) topicIds.add(edition.headline.topic);

  let notice = '';
  if (isLatest) {
    const stale = edition.date < ctx.today;
    notice = `<p class="notice" role="status" data-fresh-date="${edition.date}" data-fresh-when="stale"${stale ? '' : ' hidden'}>Vydání pro dnešek ještě nevyšlo. Zobrazuji poslední dostupné vydání: ${esc(heading.toLowerCase())}.</p>`;
  } else {
    notice = `<p class="notice" role="status">Archivní vydání: ${esc(heading.toLowerCase())}. <a href="${base || './'}">Přejít na nejnovější vydání</a></p>`;
  }

  const generated = edition.generatedAt ? pragueParts(edition.generatedAt).time : '';
  const stats =
    `<div class="stat"><b>${edition.count}</b><span>zpráv</span></div>` +
    `<div class="stat"><b>${topicIds.size}</b><span>témat</span></div>` +
    `<div class="stat stat-status"><b>Vydání OK</b>${generated ? `<span>Vygenerováno ${generated}</span>` : ''}</div>`;

  const hero = edition.headline ? renderHero(edition.headline, base, topicName[edition.headline.topic]) : '';
  const brief = edition.brief.length
    ? `<aside class="brief" aria-labelledby="brief-h">
      <h2 id="brief-h">Briefing v kostce</h2>
      <ol>${edition.brief
        .map((b, i) => `<li><span class="n">${num(i)}</span><span class="t"><small>${esc(topicName[b.topic])}</small><span>${esc(b.text)}</span></span></li>`)
        .join('\n        ')}</ol>
    </aside>`
    : '';

  const pills =
    `<a class="pill pill-on" href="#temata" data-topic="all" aria-pressed="true">Vše</a>` +
    edition.sections.map((s) => `<a class="pill" href="#t-${esc(s.id)}" data-topic="${esc(s.id)}" aria-pressed="false">${esc(s.name)}</a>`).join('');

  const sections = edition.sections
    .map(
      (s, i) => `<section class="topic" id="t-${esc(s.id)}" data-topic="${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">
      <div class="topic-head">
        <div class="topic-title"><span aria-hidden="true">${num(i)}</span><h2 id="h-${esc(s.id)}">${esc(s.name)}</h2></div>
        ${s.desc ? `<span class="topic-desc">${esc(s.desc)}</span>` : ''}
      </div>
      <div class="grid">
        ${s.items.map((it) => renderCard(it, edition, base)).join('\n        ')}
      </div>
    </section>`,
    )
    .join('\n    ');

  const strip = ctx.dates.slice(0, ARCHIVE_STRIP_DAYS);
  const days =
    strip
      .map((d) => `<a href="${base}${d}/" title="${esc(longDate(d))}"${d === edition.date ? ' aria-current="page"' : ''}>${esc(shortDate(d))}</a>`)
      .join('') + `<a class="all" href="${base}archiv/">Celý archiv</a>`;

  const lead = hero || brief ? `<div class="lead">\n    ${hero}\n    ${brief}\n  </div>` : '';
  const body = `  ${notice}
  <div class="intro">
    <div class="intro-text">
      <div class="meta"><span class="badge">Vydání 06:00</span><span>${esc(heading)}</span><span aria-hidden="true">·</span><span>Podklady: Grok</span></div>
      <h1>Dobré ráno. Tohle hýbe světem.</h1>
    </div>
    <div class="stats">${stats}</div>
  </div>
  ${lead}
  <nav id="temata" class="filter" aria-label="Filtr témat" data-filter>${pills}</nav>
    ${sections}
  <section class="strip" aria-labelledby="archiv-h">
    <div><h2 id="archiv-h">Archiv vydání</h2><small>Každé ranní vydání zůstává uložené</small></div>
    <div class="days">${days}</div>
  </section>`;

  const descSrc = edition.headline ? `${edition.headline.title}. ${edition.headline.summary}` : `Ranní vydání ${heading}`;
  return layout({
    base,
    title: `info4me.cz – ranní vydání ${heading}`,
    description: descSrc.length > 200 ? descSrc.slice(0, 199).trimEnd() + '…' : descSrc,
    canonical: base ? `${SITE_URL}/${edition.date}/` : `${SITE_URL}/`,
    active: isLatest ? 'today' : 'archive',
    ctx,
    body,
  });
}

export function renderArchivePage({ ctx, editions }) {
  const base = '../';
  const groups = [];
  for (const ed of editions) {
    const label = monthLabel(ed.date);
    let g = groups[groups.length - 1];
    if (!g || g.label !== label) groups.push((g = { label, list: [] }));
    g.list.push(ed);
  }
  const body = `  <div class="intro">
    <div class="intro-text">
      <div class="meta"><span>${plural(editions.length, 'vydání', 'vydání', 'vydání')}</span></div>
      <h1>Archiv vydání</h1>
      <p class="lede">Každé ranní vydání zůstává uložené. Vyberte den.</p>
    </div>
  </div>
  ${groups
    .map(
      (g) => `<section class="month">
    <h2>${esc(g.label)}</h2>
    <ul class="alist">
      ${g.list
        .map(
          (ed) =>
            `<li><a href="${base}${ed.date}/"><span class="ad">${esc(weekdayShort(ed.date))} ${esc(shortDate(ed.date))}</span><span class="at">${esc(ed.headline ? ed.headline.title : longDate(ed.date))}</span><span class="ac">${esc(plural(ed.count, 'zpráva', 'zprávy', 'zpráv'))}</span></a></li>`,
        )
        .join('\n      ')}
    </ul>
  </section>`,
    )
    .join('\n  ')}`;
  return layout({
    base,
    title: 'Archiv vydání – info4me.cz',
    description: 'Archiv všech ranních vydání info4me.cz.',
    canonical: `${SITE_URL}/archiv/`,
    active: 'archive',
    ctx,
    body,
  });
}

export function render404({ ctx }) {
  const body = `  <div class="intro"><div class="intro-text">
    <div class="meta"><span class="badge">404</span></div>
    <h1>Tady nic není.</h1>
    <p class="lede">Stránka neexistuje. <a href="/" style="color:var(--accent)">Zpět na nejnovější vydání</a>.</p>
  </div></div>`;
  return layout({ base: '', title: 'Stránka nenalezena – info4me.cz', description: 'Stránka nenalezena.', canonical: '', active: '', ctx, body, absoluteAssets: true });
}
