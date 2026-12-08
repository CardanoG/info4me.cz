// News for the unlisted club page: items of the hidden topic of a club plus sport items that mention it.

export const CLUB_EDITIONS = 7; // newest N editions
const SPORT_TOPIC = 'sport';

// \b is ASCII-only (it would split "Barça"), hence the Unicode letter/digit lookarounds.
const START = '(?<![\\p{L}\\p{N}_])';
const END = '(?![\\p{L}\\p{N}_])';

// `prefixes` match any ending (Czech declension, handles) in any case; `words` match only as whole,
// capitalized words, so "spurs growth" or "barca" (a boat) do not count. `ignore` removes other teams first.
const matcher = ({ prefixes, words, ignore }) => {
  const prefix = new RegExp(`${START}(?:${prefixes})`, 'iu');
  const word = new RegExp(`${START}(?:${words})${END}`, 'u');
  return (text) => {
    const t = text.normalize('NFC').replace(ignore, ' ');
    return prefix.test(t) || word.test(t);
  };
};

/** Page sections in order; `id` is the hidden topic in config/topics.json. */
const CLUBS = [
  { id: 'barca', mentions: matcher({ prefixes: 'barcelon|fcbarcelona|barç', words: 'Barca|BARCA', ignore: /Espanyol de Barcelona/giu }) },
  { id: 'spurs', mentions: matcher({ prefixes: 'tottenham|spursofficial', words: 'Spurs|Spursům|SPURS', ignore: /San Antonio Spurs/giu }) },
];

/**
 * @param {object[]} editions  normalized editions, newest first
 * @param {object[]} topics    from config/topics.json
 * @returns {{id: string, name: string, desc: string, items: object[]}[]} items newest first, one per source URL
 */
export function collectClubNews(editions, topics) {
  const recent = editions.slice(0, CLUB_EDITIONS);
  return CLUBS.map(({ id, mentions }) => {
    const byUrl = new Map();
    for (const ed of recent) {
      const own = ed.allItems.filter((i) => i.topic === id);
      const sport = ed.allItems.filter((i) => i.topic === SPORT_TOPIC && [i.title, i.summary, i.source.name].some(mentions));
      for (const item of [...own, ...sport]) {
        // an item without published_at sorts by the day of its edition
        if (!byUrl.has(item.source.url)) byUrl.set(item.source.url, { item, time: item.publishedAt?.getTime() ?? Date.parse(ed.date) });
      }
    }
    const topic = topics.find((t) => t.id === id);
    const items = [...byUrl.values()].sort((a, b) => b.time - a.time).map((e) => e.item);
    return { id, name: topic?.name ?? id, desc: topic?.desc ?? '', items };
  });
}
