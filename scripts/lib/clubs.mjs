// News for the unlisted club page: items of the hidden topic of each club.

export const CLUB_EDITIONS = 7; // newest N editions

/** Page sections in order; `id` is the hidden topic in config/topics.json. */
const CLUBS = ['barca', 'spurs'];

/**
 * @param {object[]} editions  normalized editions, newest first
 * @param {object[]} topics    from config/topics.json
 * @returns {{id: string, name: string, desc: string, items: object[]}[]} items newest first, one per source URL
 */
export function collectClubNews(editions, topics) {
  const recent = editions.slice(0, CLUB_EDITIONS);
  return CLUBS.map((id) => {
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
