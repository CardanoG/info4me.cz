// Unlisted pages: nothing on the site links to them, they are not in the sitemap and ask not to be indexed.
// Each page shows the items of its hidden topics (`"hidden": true` in config/topics.json) from the newest editions.
// This is the single place that defines them; build.mjs generates every page from this list.

export const HIDDEN_EDITIONS = 7; // newest N editions

/**
 * Pages in build order.
 *  slug     output directory and URL: dist/<slug>/index.html
 *  title    page heading and <title> prefix
 *  eyebrow  text before "· posledních N vydání"
 *  lead     first sentence of the intro; "Nejnovější: <date>." is appended
 *  topics   hidden topic ids = page sections, in this order
 */
export const HIDDEN_PAGES = [
  {
    slug: 'kluby',
    title: 'Kluby',
    eyebrow: 'Fotbal',
    lead: 'Novinky o klubech z posledních ranních vydání.',
    topics: ['barca', 'spurs'],
  },
  {
    slug: 'kosmo',
    title: 'Kosmo',
    eyebrow: 'Kosmonautika · letectví',
    lead: 'Novinky z kosmonautiky a letectví z posledních ranních vydání.',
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

/**
 * @param {{topics: string[]}} page  entry of HIDDEN_PAGES
 * @param {object[]} editions        normalized editions, newest first
 * @param {object[]} topics          from config/topics.json
 * @returns {{id: string, name: string, desc: string, items: object[]}[]} one section per topic, items newest first, one per source URL
 */
export function collectHiddenPage(page, editions, topics) {
  const recent = editions.slice(0, HIDDEN_EDITIONS);
  return page.topics.map((id) => {
    const byUrl = new Map();
    for (const ed of recent) {
      for (const item of ed.allItems.filter((i) => i.topic === id)) {
        // an item without published_at sorts by the day of its edition
        if (!byUrl.has(item.source.url)) byUrl.set(item.source.url, { item, time: item.publishedAt?.getTime() ?? Date.parse(ed.date) });
      }
    }
    const topic = topics.find((t) => t.id === id);
    const items = [...byUrl.values()].sort((a, b) => b.time - a.time).map((e) => e.item);
    return { id, name: topic?.name ?? id, desc: topic?.desc ?? '', items };
  });
}
