// Unlisted pages: nothing on the site links to them, they are not in the sitemap and ask not to be indexed.
// Each page has its own daily archive like the public news (see build.mjs): /<slug>/ is the newest day with news,
// /<slug>/YYYY-MM-DD/ one day, /<slug>/archiv/ the list of days. A page shows the items of its hidden topics
// (`"hidden": true` in config/topics.json); its days are all editions with at least one such item.
// This is the single place that defines them; build.mjs generates every page from this list.

/**
 * Pages in build order.
 *  slug     output directory and URL: dist/<slug>/index.html
 *  title    page heading and <title> prefix
 *  eyebrow  text before the edition day ("Fotbal · vydání čtvrtek 10. prosince")
 *  lead     sentence under the heading
 *  topics   hidden topic ids = page sections, in this order
 */
export const HIDDEN_PAGES = [
  {
    slug: 'kluby',
    title: 'Kluby',
    eyebrow: 'Fotbal',
    lead: 'Novinky o klubech z ranních vydání.',
    topics: ['barca', 'spurs'],
  },
  {
    slug: 'kosmo',
    title: 'Kosmo',
    eyebrow: 'Kosmonautika · letectví',
    lead: 'Novinky z kosmonautiky a letectví z ranních vydání.',
    topics: ['space', 'aviation'],
  },
];

/** Config problems (strings): every page topic must exist and be hidden, every hidden topic must have a page. */
export function checkHiddenPages(topics) {
  const problems = [];
  const byId = new Map(topics.map((t) => [t.id, t]));
  const onPage = new Set();
  const slugs = new Set();
  for (const page of HIDDEN_PAGES) {
    if (slugs.has(page.slug)) problems.push(`skrytá stránka "${page.slug}" je definována víckrát`);
    slugs.add(page.slug);
    for (const id of page.topics) {
      const t = byId.get(id);
      if (!t) problems.push(`skrytá stránka "${page.slug}": téma "${id}" není v config/topics.json`);
      else if (!t.hidden) problems.push(`skrytá stránka "${page.slug}": téma "${id}" není skryté ("hidden": true), patří na veřejné stránky`);
      if (onPage.has(id)) problems.push(`téma "${id}" je na více skrytých stránkách`);
      onPage.add(id);
    }
  }
  for (const t of topics) if (t.hidden && !onPage.has(t.id)) problems.push(`skryté téma "${t.id}" nemá žádnou skrytou stránku, nikde by se nezobrazilo`);
  return problems;
}

/** Topic sections of a page without items (the page has no day yet). */
export function emptyHiddenSections(page, topics) {
  return page.topics.map((id) => {
    const topic = topics.find((t) => t.id === id);
    return { id, name: topic?.name ?? id, desc: topic?.desc ?? '', items: [] };
  });
}

/**
 * Days of a page: every edition with at least one item in the page topics, newest first.
 * Within a day items keep the order of the edition file and are unique per topic by source URL.
 * @param {{topics: string[]}} page  entry of HIDDEN_PAGES
 * @param {object[]} editions        normalized editions, newest first
 * @param {object[]} topics          from config/topics.json
 * @returns {{date: string, sections: {id: string, name: string, desc: string, items: object[]}[], count: number}[]}
 */
export function collectHiddenDays(page, editions, topics) {
  const days = [];
  for (const ed of editions) {
    const sections = emptyHiddenSections(page, topics).map((s) => {
      const seen = new Set();
      for (const item of ed.allItems) {
        if (item.topic === s.id && !seen.has(item.source.url)) {
          seen.add(item.source.url);
          s.items.push(item);
        }
      }
      return s;
    });
    const count = sections.reduce((n, s) => n + s.items.length, 0);
    if (count > 0) days.push({ date: ed.date, generatedAt: ed.generatedAt, sections, count });
  }
  return days;
}
