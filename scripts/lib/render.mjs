// HTML rendering. All text coming from data/config goes through esc(); URLs are
// pre-validated (http/https only) in editions.mjs and still escaped as attributes.

import { emptyHiddenSections } from './hidden-pages.mjs';
import { longDate, shortDate, dayMonthLong, monthLabel, weekdayLong, itemTimeLabel, pragueParts } from './format.mjs';

const SITE_URL = 'https://info4me.cz';
const ARCHIVE_STRIP_DAYS = 14;
const FONTS =
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter+Tight:wght@600..800&family=Manrope:wght@400..800&display=swap';
// GitHub Pages cannot send headers, so the policy is a <meta> tag: no inline scripts or styles, only own files
// plus Google Fonts (CSS from fonts.googleapis.com, font files from fonts.gstatic.com).
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self'",
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function plural(n, one, few, many) {
  if (n === 1) return `${n} ${one}`;
  return `${n} ${n >= 2 && n <= 4 ? few : many}`;
}

/** Link to an external source. The host in the tooltip shows where the link really goes, whatever the link text says. */
const sourceLink = (s) => `<a href="${esc(s.url)}" title="${esc(s.host)}" target="_blank" rel="noopener noreferrer nofollow ugc">${esc(s.name)}</a>`;

/** Bold title as a sentence ("Title." without double punctuation) followed by the summary. */
const entry = (title, summary) => `<strong>${esc(/[.!?…]$/.test(title) ? title : `${title}.`)}</strong>${summary ? ` ${esc(summary)}` : ''}`;

const ARROW = '<span class="obs-arrow" aria-hidden="true"></span>';
const MARK =
  '<svg class="site-mark" viewBox="285 385 838 632" width="40" height="30" aria-hidden="true" focusable="false"><g class="sun"><path d="M704 390 737 655 672 655ZM613 563 661 655 628 664ZM794 563 780 664 746 655ZM445 485 619 669 566 703ZM962 485 843 703 789 669ZM468 661 557 712 535 738ZM940 661 873 738 851 712ZM292 690 527 746 500 805ZM1115 690 908 805 881 746ZM399 826 497 817 491 851ZM1009 826 917 851 911 817ZM508 898V864A196 196 0 0 1 900 864V898Z"/></g><path class="arc" d="M416 850Q705 1175 993 850Q705 1130 416 850Z"/></svg>';

/** Page shell shared by all pages. `base` is the relative prefix to the site root ("" or "../"). */
function layout({ base, title, description, canonical, active, ctx, body, absoluteAssets = false, noindex = false }) {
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
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
${noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0b1424">
<meta name="color-scheme" content="dark">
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
<a class="skip-link" href="#main">Přeskočit na obsah</a>
<header class="site-header">
  <div class="wrap">
    <a class="site-brand" href="${root}">${MARK}<span>info4me<span class="tld">.cz</span></span></a>
    <nav class="site-nav" aria-label="Hlavní navigace">
      <a href="${root}"${cur('today')}>${navLabel}</a>
      <a class="site-start" href="${root}archiv/"${cur('archive')}>Archiv ${ARROW}</a>
    </nav>
  </div>
</header>
<main id="main" tabindex="-1">
<div class="wrap page">
${body}
</div>
</main>
<footer class="site-footer">
  <div class="wrap">
    <span><span class="footer-brand">info4me.cz</span> · osobní agregátor zpráv</span>
    <span>Obsah generuje AI (Grok) – ověřujte v uvedených zdrojích</span>
  </div>
</footer>
<script src="${assets}filter.js" defer></script>
</body>
</html>
`;
}

function intro({ eyebrow, title, lead = '' }) {
  return `<header class="page-intro">
    <div class="stack">
      <p class="eyebrow">${eyebrow}</p>
      <h1 class="page-title">${title}</h1>
    </div>
    ${lead ? `<p class="lead">${lead}</p>` : ''}
  </header>`;
}

function renderItem(item, edition) {
  const time = itemTimeLabel(item.publishedAt, edition.date);
  return `<li>${entry(item.title, item.summary)} ${sourceLink(item.source)}${time ? ` <time class="mono" datetime="${item.publishedAt.toISOString()}">${esc(time)}</time>` : ''}</li>`;
}

/** One topic block; `edition` sets the day item times are relative to, `empty` is shown when there are no items. */
function topicSection(s, edition, empty = '') {
  const list = s.items.length
    ? `<ul class="news">
      ${s.items.map((it) => renderItem(it, edition)).join('\n      ')}
    </ul>`
    : `<p class="topic-desc small">${esc(empty)}</p>`;
  return `<section class="topic" id="t-${esc(s.id)}" data-topic="${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">
    <h2 id="h-${esc(s.id)}" class="topic-title">${esc(s.name)}</h2>
    ${s.desc ? `<p class="topic-desc small muted">${esc(s.desc)}</p>` : ''}
    ${list}
  </section>`;
}

/** Status line of a day page: the newest day (stale-wording toggled by filter.js) or a link from an older day to the newest. */
function dayNotice({ date, isLatest, home, ctx, staleText }) {
  const heading = longDate(date).toLowerCase();
  if (isLatest) {
    const stale = date < ctx.today;
    return `<p class="panel s small" role="status" data-fresh-date="${date}" data-fresh-when="stale"${stale ? '' : ' hidden'}>${esc(staleText(heading))}</p>`;
  }
  return `<p class="panel s small" role="status">Archivní vydání: ${esc(heading)}. <a href="${home || './'}">Přejít na nejnovější vydání</a></p>`;
}

/** Permalink line and counts under the page heading. `home` is the relative prefix to the page family root. */
function dayMeta({ date, generatedAt, count, topicCount, home }) {
  const generated = generatedAt ? pragueParts(generatedAt).time : '';
  return `<div class="meta">
    <p class="mono small muted">Vydáno ${esc(dayMonthLong(date))} · <a href="${home}${date}/">trvalý odkaz</a></p>\n  ` +
    `<p class="mono small muted">${esc(plural(count, 'zpráva', 'zprávy', 'zpráv'))} · ${esc(plural(topicCount, 'téma', 'témata', 'témat'))}${generated ? ` · vygenerováno ${generated}` : ''}</p>
  </div>`;
}

/** Strip of the newest days with a link to the full archive; `dates` are newest first, `home` is the prefix to the page family root. */
function archiveStrip({ dates, home, current }) {
  const days =
    dates
      .slice(0, ARCHIVE_STRIP_DAYS)
      .map((d) => `<a class="mono" href="${home}${d}/" title="${esc(longDate(d))}"${d === current ? ' aria-current="page"' : ''}>${esc(shortDate(d))}</a>`)
      .join('') + `<a class="all" href="${home}archiv/">Celý archiv</a>`;
  return `<section class="strip" aria-labelledby="archiv-h">
    <h2 id="archiv-h" class="strip-title">Archiv vydání</h2>
    <div class="days">${days}</div>
  </section>`;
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

  const notice = dayNotice({
    date: edition.date,
    isLatest,
    home: base,
    ctx,
    staleText: (day) => `Vydání pro dnešek ještě nevyšlo. Zobrazuji poslední dostupné vydání: ${day}.`,
  });
  const meta = dayMeta({ date: edition.date, generatedAt: edition.generatedAt, count: edition.count, topicCount: topicIds.size, home: base });

  const tabs =
    `<a class="tab tab-on" href="#temata" data-topic="all">Vše</a>` +
    edition.sections.map((s) => `<a class="tab" href="#t-${esc(s.id)}" data-topic="${esc(s.id)}">${esc(s.name)}</a>`).join('');

  const h = edition.headline;
  const points = [];
  if (h) {
    points.push(
      `<li class="lead-point">${entry(h.title, h.summary)} ${h.sources.map(sourceLink).join(' ')}</li>`,
    );
  }
  for (const b of edition.brief) points.push(`<li><span class="pt-topic mono">${esc(topicName[b.topic])}</span> ${esc(b.text)}</li>`);
  const brief = points.length
    ? `<section class="panel brief" aria-labelledby="brief-h">
    <h2 id="brief-h" class="brief-title">Klíčové body dne</h2>
    <ul class="points">
      ${points.join('\n      ')}
    </ul>
  </section>`
    : '';

  const sections = edition.sections.map((s) => topicSection(s, edition)).join('\n  ');

  const body = `  ${intro({
    eyebrow: 'Každé ráno · finance, AI, geopolitika',
    title: 'Denní zprávy',
    lead: 'Dobré ráno. Přehled toho, co hýbe světem, každý den v 6:00. Podklady připravuje Grok, ke každé zprávě vede odkaz na zdroj.',
  })}
  ${notice}
  ${meta}
  ${brief}
  <nav id="temata" class="tabs" aria-label="Filtr témat" data-filter>${tabs}</nav>
  ${sections}
  ${archiveStrip({ dates: ctx.dates, home: base, current: edition.date })}`;

  const descSrc = h ? `${h.title}. ${h.summary}` : `Ranní vydání ${heading}`;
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

/**
 * Month-by-month list of days. Without `page` it is the public /archiv/; for an unlisted page (see hidden-pages.mjs)
 * it is /<slug>/archiv/.
 * @param {{date: string, count: number}[]} p.editions  days, newest first
 * @param {string} p.base  relative prefix to the site root
 * @param {string} p.home  relative prefix to the page family root (where archiv/ and YYYY-MM-DD/ live)
 * @param {object} [p.page]  entry of HIDDEN_PAGES
 */
export function renderArchivePage({ ctx, editions, base = '../', home = base, page = null }) {
  const groups = [];
  for (const ed of editions) {
    const label = monthLabel(ed.date);
    let g = groups[groups.length - 1];
    if (!g || g.label !== label) groups.push((g = { label, list: [] }));
    g.list.push(ed);
  }
  const count = plural(editions.length, 'vydání', 'vydání', 'vydání');
  const body = `  ${intro(
    page
      ? {
          eyebrow: esc(`${page.eyebrow} · ${count}`),
          title: esc(`Archiv: ${page.title}`),
          lead: `Každý den s novinkami zůstává uložený. Vyberte den nebo se vraťte na <a href="${home || './'}">nejnovější vydání</a>.`,
        }
      : { eyebrow: count, title: 'Archiv vydání', lead: 'Každé ranní vydání zůstává uložené. Vyberte den.' },
  )}
  ${groups
    .map(
      (g) => `<section class="month" aria-labelledby="m-${esc(g.list[0].date.slice(0, 7))}">
    <h2 id="m-${esc(g.list[0].date.slice(0, 7))}" class="topic-title">${esc(g.label)}</h2>
    <ul class="alist">
      ${g.list
        .map(
          (ed) =>
            `<li><a href="${home}${ed.date}/"><span class="ad mono">${esc(shortDate(ed.date))}</span><span class="aw">${esc(weekdayLong(ed.date))}</span><span class="ac mono">${esc(plural(ed.count, 'zpráva', 'zprávy', 'zpráv'))}</span></a></li>`,
        )
        .join('\n      ')}
    </ul>
  </section>`,
    )
    .join('\n  ')}`;
  return layout(
    page
      ? {
          base,
          title: `Archiv – ${page.title} – info4me.cz`,
          description: `Archiv dnů s novinkami: ${page.title}.`,
          canonical: '',
          active: '',
          ctx,
          body,
          noindex: true,
        }
      : {
          base,
          title: 'Archiv vydání – info4me.cz',
          description: 'Archiv všech ranních vydání info4me.cz.',
          canonical: `${SITE_URL}/archiv/`,
          active: 'archive',
          ctx,
          body,
        },
  );
}

/**
 * Page of an unlisted page family (see hidden-pages.mjs): nothing on the site links to it and it asks not to be indexed.
 * Layout as the front page: one section per page topic, times as on the public days, strip of the newest days.
 * @param {object} p.page   entry of HIDDEN_PAGES
 * @param {object[]} p.days all days of the page, newest first, from collectHiddenDays
 * @param {object|null} p.day  day to show (entry of days); null = the page has no day yet
 * @param {boolean} p.root  true for /<slug>/ (newest day), false for /<slug>/YYYY-MM-DD/
 */
export function renderHiddenPage({ ctx, page, days, day, root }) {
  const base = root ? '../' : '../../'; // to the site root
  const home = root ? '' : '../'; // to /<slug>/
  let heading = '';
  let body;
  if (!day) {
    body = `  ${intro({ eyebrow: esc(page.eyebrow), title: esc(page.title), lead: esc(page.lead) })}
  ${emptyHiddenSections(page, ctx.topics).map((s) => topicSection(s, { date: ctx.latestDate }, 'Zatím tu nic není.')).join('\n  ')}`;
  } else {
    heading = longDate(day.date);
    const notice = dayNotice({
      date: day.date,
      isLatest: day === days[0],
      home,
      ctx,
      staleText: (d) => `Dnešní novinky tu zatím nejsou. Zobrazuji poslední den se zprávami: ${d}.`,
    });
    const meta = dayMeta({
      date: day.date,
      generatedAt: day.generatedAt,
      count: day.count,
      topicCount: day.sections.filter((s) => s.items.length).length,
      home,
    });
    body = `  ${intro({ eyebrow: esc(`${page.eyebrow} · vydání ${dayMonthLong(day.date)}`), title: esc(page.title), lead: esc(page.lead) })}
  ${notice}
  ${meta}
  ${day.sections.map((s) => topicSection(s, day, 'Tento den nic nového.')).join('\n  ')}
  ${archiveStrip({ dates: days.map((d) => d.date), home, current: day.date })}`;
  }
  const names = (day ? day.sections : emptyHiddenSections(page, ctx.topics)).map((s) => s.name).join(', ');
  return layout({
    base,
    title: `${page.title}${heading ? ` – ${heading}` : ''} – info4me.cz`,
    description: `Novinky${heading ? ` z vydání ${heading.toLowerCase()}` : ''}: ${names}.`,
    canonical: '',
    active: '',
    ctx,
    body,
    noindex: true,
  });
}

export function render404({ ctx }) {
  const body = `  ${intro({
    eyebrow: '404',
    title: 'Tady nic není.',
    lead: 'Stránka neexistuje nebo byla přesunuta.',
  })}
  <p><a class="cta" href="/">Zpět na nejnovější vydání ${ARROW}</a></p>`;
  return layout({ base: '', title: 'Stránka nenalezena – info4me.cz', description: 'Stránka nenalezena.', canonical: '', active: '', ctx, body, absoluteAssets: true });
}
