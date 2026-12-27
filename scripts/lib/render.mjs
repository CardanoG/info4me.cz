// HTML rendering. All text coming from data/config goes through esc(); URLs are
// pre-validated (http/https only) in editions.mjs and still escaped as attributes.

import { emptyHiddenSections } from './hidden-pages.mjs';
import { AI_PAGE } from './ai.mjs';
import { HISTORIE_PAGE } from './historie.mjs';
import { longDate, shortDate, dayMonthLong, monthLabel, weekdayLong, itemTimeLabel, pragueParts, weekRangeLong, weekRangeShort } from './format.mjs';

const SITE_URL = 'https://info4me.cz';
const ARCHIVE_STRIP_DAYS = 14;
const ARCHIVE_STRIP_WEEKS = 8;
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

/** Page shell shared by all pages. `base` is the relative prefix to the site root ("" or "../"); `author` is the AI that writes the content (footer). */
function layout({ base, title, description, canonical, active, ctx, body, absoluteAssets = false, noindex = false, author = 'Grok', archiveLink = true }) {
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
${archiveLink ? `      <a class="site-start" href="${root}archiv/"${cur('archive')}>Archiv ${ARROW}</a>\n` : ''}    </nav>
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
    <span>Obsah generuje AI (${author}) – ověřujte v uvedených zdrojích</span>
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

/** Strip of the newest links (days, weeks) with a link to the full archive; `links` are `<a>` elements, `home` is the prefix to the page family root. */
function stripSection({ heading, links, home }) {
  return `<section class="strip" aria-labelledby="archiv-h">
    <h2 id="archiv-h" class="strip-title">${heading}</h2>
    <div class="days">${links.join('')}<a class="all" href="${home}archiv/">Celý archiv</a></div>
  </section>`;
}

/** Strip of the newest days; `dates` are newest first, `home` is the prefix to the page family root. */
function archiveStrip({ dates, home, current }) {
  const links = dates
    .slice(0, ARCHIVE_STRIP_DAYS)
    .map((d) => `<a class="mono" href="${home}${d}/" title="${esc(longDate(d))}"${d === current ? ' aria-current="page"' : ''}>${esc(shortDate(d))}</a>`);
  return stripSection({ heading: 'Archiv vydání', links, home });
}

/** One group of the archive list (a month, a year); rows are {href, a, b, c} = link, date column, name column, count column. */
function archiveGroup({ id, label, rows }) {
  return `<section class="month" aria-labelledby="${esc(id)}">
    <h2 id="${esc(id)}" class="topic-title">${esc(label)}</h2>
    <ul class="alist">
      ${rows
        .map((r) => `<li><a href="${r.href}"><span class="ad mono">${esc(r.a)}</span><span class="aw">${esc(r.b)}</span><span class="ac mono">${esc(r.c)}</span></a></li>`)
        .join('\n      ')}
    </ul>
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
    if (!g || g.label !== label) groups.push((g = { id: `m-${ed.date.slice(0, 7)}`, label, rows: [] }));
    g.rows.push({ href: `${home}${ed.date}/`, a: shortDate(ed.date), b: weekdayLong(ed.date), c: plural(ed.count, 'zpráva', 'zprávy', 'zpráv') });
  }
  const count = plural(editions.length, 'vydání', 'vydání', 'vydání');
  const body = `  ${intro(
    page
      ? {
          eyebrow: esc(`${page.eyebrow} · ${count}`),
          title: esc(`Archiv: ${page.title}`),
          lead: editions.length
            ? `Každý den s novinkami zůstává uložený. Vyberte den nebo se vraťte na <a href="${home || './'}">nejnovější vydání</a>.`
            : `Zatím tu nic není. Vraťte se na <a href="${home || './'}">stránku</a>.`,
        }
      : { eyebrow: count, title: 'Archiv vydání', lead: 'Každé ranní vydání zůstává uložené. Vyberte den.' },
  )}
  ${groups.map(archiveGroup).join('\n  ')}`;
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
          archiveLink: false,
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
  ${emptyHiddenSections(page, ctx.topics).map((s) => topicSection(s, { date: ctx.latestDate }, 'Zatím tu nic není.')).join('\n  ')}
  ${archiveStrip({ dates: [], home, current: '' })}`;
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
    archiveLink: false,
  });
}

/** Strip of the newest weeks; `weeks` are newest first, `home` is the prefix to /ai/. */
function weekStrip({ weeks, home, current }) {
  const links = weeks
    .slice(0, ARCHIVE_STRIP_WEEKS)
    .map((w) => `<a class="mono" href="${home}${w.id}/" title="${esc(weekRangeLong(w.monday, w.sunday))}"${w.id === current ? ' aria-current="page"' : ''}>${esc(`Týden ${w.week}`)}</a>`);
  return stripSection({ heading: 'Archiv týdnů', links, home });
}

/**
 * Week page of the unlisted /ai/ page (see ai.mjs): nothing links to it, it asks not to be indexed, same look as the
 * unlisted day pages. News are grouped by day (newest first, file order inside a day).
 * @param {object[]} p.weeks  all weeks with news, newest first, from collectAiWeeks
 * @param {object|null} p.week  week to show (entry of weeks); null = there is no news yet
 * @param {boolean} p.root  true for /ai/ (newest week), false for /ai/YYYY-WTT/
 */
export function renderAiWeekPage({ ctx, weeks, week, root }) {
  const base = root ? '../' : '../../'; // to the site root
  const home = root ? '' : '../'; // to /ai/
  let body;
  let heading = '';
  let range = '';
  if (!week) {
    body = `  ${intro({ eyebrow: esc(AI_PAGE.eyebrow), title: esc(AI_PAGE.title), lead: esc(AI_PAGE.lead) })}
  ${topicSection({ id: 'ai', name: 'Novinky', desc: '', items: [] }, { date: ctx.latestDate }, 'Zatím tu nic není.')}
  ${weekStrip({ weeks: [], home, current: '' })}`;
  } else {
    range = weekRangeLong(week.monday, week.sunday);
    heading = `týden ${week.week}`;
    const notice =
      week === weeks[0]
        ? ''
        : `\n  <p class="panel s small" role="status">Archivní týden: ${esc(`${heading} (${range})`)}. <a href="${home || './'}">Přejít na nejnovější týden</a></p>`;
    body = `  ${intro({ eyebrow: esc(`${AI_PAGE.eyebrow} · ${heading}`), title: esc(AI_PAGE.title), lead: esc(AI_PAGE.lead) })}${notice}
  <div class="meta">
    <p class="mono small muted">Týden ${week.week} · ${esc(range)} · <a href="${home}${week.id}/">trvalý odkaz</a></p>
    <p class="mono small muted">${esc(plural(week.count, 'zpráva', 'zprávy', 'zpráv'))}</p>
  </div>
  ${week.days.map((day) => topicSection({ id: day.date, name: longDate(day.date), desc: '', items: day.items }, day)).join('\n  ')}
  ${weekStrip({ weeks, home, current: week.id })}`;
  }
  return layout({
    base,
    title: `${AI_PAGE.title}${heading ? ` – ${heading} (${range})` : ''} – info4me.cz`,
    description: `Novinky z blogů vydavatelů AI modelů${heading ? `, ${heading} (${range})` : ''}.`,
    canonical: '',
    active: '',
    ctx,
    body,
    noindex: true,
    author: 'Claude',
    archiveLink: false,
  });
}

/** /ai/archiv/: all weeks with news by ISO year, newest first. */
export function renderAiArchivePage({ ctx, weeks }) {
  const groups = [];
  for (const w of weeks) {
    let g = groups[groups.length - 1];
    if (!g || g.label !== String(w.year)) groups.push((g = { id: `y-${w.year}`, label: String(w.year), rows: [] }));
    g.rows.push({ href: `../${w.id}/`, a: `Týden ${w.week}`, b: weekRangeShort(w.monday, w.sunday), c: plural(w.count, 'zpráva', 'zprávy', 'zpráv') });
  }
  const count = plural(weeks.length, 'týden', 'týdny', 'týdnů');
  const body = `  ${intro({
    eyebrow: esc(`${AI_PAGE.eyebrow} · ${count}`),
    title: esc(`Archiv: ${AI_PAGE.title}`),
    lead: weeks.length
      ? 'Každý týden se zprávami zůstává uložený. Vyberte týden nebo se vraťte na <a href="../">nejnovější týden</a>.'
      : 'Zatím tu nic není. Vraťte se na <a href="../">stránku</a>.',
  })}
  ${groups.map(archiveGroup).join('\n  ')}`;
  return layout({
    base: '../../',
    title: `Archiv – ${AI_PAGE.title} – info4me.cz`,
    description: 'Archiv týdnů se zprávami: AI.',
    canonical: '',
    active: '',
    ctx,
    body,
    noindex: true,
    author: 'Claude',
    archiveLink: false,
  });
}

/** Previous/next day among published articles (newest first). `home` is the prefix to /historie/. */
function historieDayNav({ articles, article, home }) {
  const i = articles.findIndex((a) => a.date === article.date);
  const newer = i > 0 ? articles[i - 1] : null;
  const older = i >= 0 && i < articles.length - 1 ? articles[i + 1] : null;
  const link = (a, label) =>
    a
      ? `<a href="${home}${a.date}/">${label} <span class="mono">${esc(shortDate(a.date))}</span></a>`
      : `<span class="muted">${label}</span>`;
  return `<nav class="day-nav" aria-label="Předchozí a další den">
    ${link(older, '← Předchozí den')}
    <a href="${home}archiv/">Archiv</a>
    ${link(newer, 'Další den →')}
  </nav>`;
}

function historieSource(s) {
  if (s.url) return `<li>${sourceLink(s)}</li>`;
  return `<li>${esc(s.name)}</li>`;
}

function historieArticleBody(article) {
  const facts = article.keyFacts.length
    ? `<aside class="panel key-facts" aria-labelledby="fakta-h">
    <h2 id="fakta-h" class="brief-title">Klíčová fakta</h2>
    <dl class="facts">
      ${article.keyFacts.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.text)}</dd></div>`).join('\n      ')}
    </dl>
  </aside>`
    : '';
  const sections = article.sections
    .map((s, i) => {
      const hid = `s-${i + 1}`;
      const heading = s.heading ? `<h2 id="${hid}" class="article-h">${esc(s.heading)}</h2>\n    ` : '';
      const paras = s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('\n    ');
      return `<section class="article-section"${s.heading ? ` aria-labelledby="${hid}"` : ''}>
    ${heading}${paras}
  </section>`;
    })
    .join('\n  ');
  const sources = article.sources.length
    ? `<section class="sources" aria-labelledby="zdroje-h">
    <h2 id="zdroje-h" class="article-h">Zdroje</h2>
    <ul class="source-list">
      ${article.sources.map(historieSource).join('\n      ')}
    </ul>
  </section>`
    : '';
  return `${facts}
  <article class="article">
  ${sections}
  </article>
  ${sources}`;
}

/**
 * Day page of the unlisted /historie/ section: one long-form article. Nothing on the site links here.
 * @param {object[]} p.articles  valid articles, newest first
 * @param {object|null} p.article  article to show; null = none published yet
 * @param {boolean} p.root  true for /historie/ (newest day), false for /historie/YYYY-MM-DD/
 */
export function renderHistoriePage({ ctx, articles, article, root }) {
  const base = root ? '../' : '../../';
  const home = root ? '' : '../';
  let heading = '';
  let body;
  if (!article) {
    body = `  ${intro({ eyebrow: esc(HISTORIE_PAGE.eyebrow), title: esc(HISTORIE_PAGE.title), lead: esc(HISTORIE_PAGE.lead) })}
  <p class="small">Zatím tu nic není.</p>
  <p><a href="${home}archiv/">Celý archiv</a></p>`;
  } else {
    heading = longDate(article.date);
    const isLatest = article.date === articles[0].date;
    const dayHeading = heading.toLowerCase();
    const notice = isLatest
      ? `<p class="panel s small" role="status" data-fresh-date="${article.date}" data-fresh-when="stale"${article.date < ctx.today ? '' : ' hidden'}>Dnešní článek tu zatím není. Zobrazuji poslední dostupný: ${esc(dayHeading)}.</p>`
      : `<p class="panel s small" role="status">Archivní článek: ${esc(dayHeading)}. <a href="${home || './'}">Přejít na nejnovější článek</a></p>`;
    const generated = article.generatedAt ? pragueParts(article.generatedAt).time : '';
    const reading = article.readingTimeMin ? ` · ${article.readingTimeMin} min čtení` : '';
    const meta = `<div class="meta">
    <p class="mono small muted">${esc(article.period)} · ${esc(article.region)} · ${esc(dayMonthLong(article.date))} · <a href="${home}${article.date}/">trvalý odkaz</a></p>
    <p class="mono small muted">${esc(heading)}${reading}${generated ? ` · vygenerováno ${generated}` : ''}</p>
  </div>`;
    body = `  <header class="page-intro article-intro">
    <div class="stack">
      <p class="eyebrow">${esc(`${HISTORIE_PAGE.eyebrow} · ${article.period}`)}</p>
      <h1 class="page-title article-title">${esc(article.title)}</h1>
    </div>
    <p class="lead">${esc(article.perex)}</p>
  </header>
  ${notice}
  ${meta}
  ${historieDayNav({ articles, article, home })}
  ${historieArticleBody(article)}
  ${historieDayNav({ articles, article, home })}
  <p class="small"><a href="${home}archiv/">Celý archiv článků</a></p>`;
  }
  const desc = article ? article.perex : HISTORIE_PAGE.lead;
  return layout({
    base,
    title: `${article ? article.title : HISTORIE_PAGE.title}${heading ? ` – ${heading}` : ''} – info4me.cz`,
    description: desc.length > 200 ? desc.slice(0, 199).trimEnd() + '…' : desc,
    canonical: '',
    active: '',
    ctx,
    body,
    noindex: true,
    author: 'rutina',
    archiveLink: false,
  });
}

/** /historie/archiv/: all published articles, newest first, grouped by month. */
export function renderHistorieArchivePage({ ctx, articles }) {
  const groups = [];
  for (const a of articles) {
    const label = monthLabel(a.date);
    let g = groups[groups.length - 1];
    if (!g || g.label !== label) groups.push((g = { id: `m-${a.date.slice(0, 7)}`, label, rows: [] }));
    g.rows.push(a);
  }
  const count = plural(articles.length, 'článek', 'články', 'článků');
  const list = groups
    .map(
      (g) => `<section class="month" aria-labelledby="${esc(g.id)}">
    <h2 id="${esc(g.id)}" class="topic-title">${esc(g.label)}</h2>
    <ul class="alist historie-alist">
      ${g.rows
        .map(
          (a) => `<li><a href="../${a.date}/">
          <span class="ad mono">${esc(shortDate(a.date))}</span>
          <span class="hp mono">${esc(a.period)}</span>
          <span class="aw">${esc(a.title)}</span>
          <span class="ap muted">${esc(a.perex)}</span>
        </a></li>`,
        )
        .join('\n      ')}
    </ul>
  </section>`,
    )
    .join('\n  ');
  const body = `  ${intro({
    eyebrow: esc(`${HISTORIE_PAGE.eyebrow} · ${count}`),
    title: esc(`Archiv: ${HISTORIE_PAGE.title}`),
    lead: articles.length
      ? 'Každý denní článek zůstává uložený. Vyberte den nebo se vraťte na <a href="../">nejnovější článek</a>.'
      : 'Zatím tu nic není. Vraťte se na <a href="../">stránku</a>.',
  })}
  ${list}`;
  return layout({
    base: '../../',
    title: `Archiv – ${HISTORIE_PAGE.title} – info4me.cz`,
    description: 'Archiv denních historických článků.',
    canonical: '',
    active: '',
    ctx,
    body,
    noindex: true,
    author: 'rutina',
    archiveLink: false,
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
