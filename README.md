# info4me.cz

Osobní agregátor zpráv. Každé ráno v 6:00 dodá Grok souhrn zpráv ke stanoveným tématům, stránka je zpracuje a publikuje jako ranní vydání.

## Témata

1. TradFi a makro – akcie, dluhopisy, měnová politika, centrální banky
2. Regulace EU a USA – ekonomická a finanční regulace
3. AI korporace – OpenAI, Anthropic, Google, Nvidia a další
4. AI v praxi a novinky – nasazení, nástroje, vývoj oboru
5. Válka na Ukrajině
6. Světová ekonomika – růst, obchod, regiony
7. Věda a výzkum – objevy, studie, vesmír, medicína

Navíc čtyři skrytá témata (`"hidden": true` v `config/topics.json`) na dvou neodkazovaných stránkách (`noindex`, bez canonical, odnikud na ně nevede odkaz, nejsou v sitemapě):

- `/kluby/`: `barca` (FC Barcelona) a `spurs` (Tottenham Hotspur)
- `/kosmo/`: `space` (Kosmonautika) a `aviation` (Letectví)

Každá z nich má vlastní denní archiv jako veřejné zprávy (odkazy jen uvnitř stránky, relativní):

- `/<stránka>/`: nejnovější den, který má pro stránku aspoň jednu zprávu (oddíl za každé její téma, pruh posledních dnů, odkaz „Celý archiv“)
- `/<stránka>/YYYY-MM-DD/`: jeden den, jen zprávy z toho vydání (pro témata stránky, bez opakovaných URL); téma bez zpráv v daný den má větu „Tento den nic nového.“
- `/<stránka>/archiv/`: všechny dny po měsících s počtem zpráv stránky

Dnem stránky je každé vydání, které má pro její témata aspoň jednu zprávu (ne jen posledních pár). Dokud stránka žádný den nemá (Grok pro ni ještě nic nedodal), je to jedna prázdná stránka („Zatím tu nic není.“) bez pruhu a bez archivu.

Jinde na webu ani v `latest.json` skrytý obsah není. Stránky a jejich témata definuje `scripts/lib/hidden-pages.mjs`; nové skryté téma musí patřit na některou z nich, jinak build skončí chybou.

## Struktura

```
data/editions/YYYY-MM-DD.json   vstup: ranní vydání (zapisuje Grokbot), jeden soubor na den
config/topics.json              seznam a pořadí témat, i skrytých (jediný zdroj pravdy)
schema/edition.schema.json      kontrakt vstupních dat
scripts/build.mjs               generátor: data -> dist/
scripts/validate.mjs            jen validace dat
scripts/serve.mjs               lokální náhled dist/ (jen 127.0.0.1)
scripts/lib/editions.mjs        načtení, validace a normalizace dat, limity
scripts/lib/render.mjs          HTML šablony (escapování, CSP)
scripts/lib/format.mjs          české datum a čas (Europe/Prague)
scripts/lib/hidden-pages.mjs    neodkazované stránky (/kluby/, /kosmo/): definice a výběr dnů a zpráv ze skrytých témat
templates/assets/               style.css, filter.js (filtr témat), favicon.svg -> dist/assets/
docs/GROK_ROUTINE.md            návod a prompt pro Grokbota
design/canvas/                  původní návrh titulní strany (Claude Design), jen historický podklad
.github/workflows/deploy.yml    build a nasazení na GitHub Pages
```

Živý náhled původního návrhu: https://claude.ai/artifact/17nQ5SfL9cZYyRSkMTGvXQ

## Stav

- [x] Vzhled ve stylu 45b.cz (tmavá „noční observatoř“, textový briefing, segmentový přepínač témat, archiv)
- [x] Generátor webu: validace vydání, archiv, deploy workflow (data nahrává Grokbot sám, viz `docs/GROK_ROUTINE.md`)
- [ ] Zapnout GitHub Pages (Source = GitHub Actions) a nasměrovat doménu info4me.cz

## Vývoj a nasazení

Potřebuješ jen Node 20+, žádné npm závislosti.

```
node scripts/validate.mjs        # validace data/editions
node scripts/build.mjs           # validace + build do dist/ (--validate = jen validace)
node scripts/serve.mjs [port]    # náhled na http://localhost:8080/ (nejdřív build)
```

- Nevalidní vydání přeruší build dřív, než se změní `dist/`.
- Web je čistě textový, bez obrázků a bez síťových kroků při buildu. Neznámá pole v datech (např. `image`) se ignorují.
- Vzhled: `templates/assets/style.css` (paleta a typografie v `:root`; písma Inter Tight, Manrope a IBM Plex Mono z Google Fonts), HTML v `scripts/lib/render.mjs`. Filtr témat je volitelné vylepšení, bez JS fungují záložky jako kotvy.
- Po pushi na `main` nasadí `deploy.yml` web na GitHub Pages (v nastavení repozitáře musí být Pages source = „GitHub Actions“). Akce jsou připnuté na commit SHA, aktualizace hlídá Dependabot.

## Bezpečnost

Data od Groka jsou nedůvěryhodný vstup. Generátor je čte přísně: texty se escapují a čistí od řídicích a neviditelných znaků, odkazy smí být jen absolutní http(s), soubor smí mít nejvýše 1 MB a počty zpráv jsou omezené (viz `scripts/lib/editions.mjs`). Stránky mají Content-Security-Policy v `<meta>` (jen vlastní soubory a Google Fonts, žádné inline skripty). `dist/latest.json` se generuje z ověřených dat, ne kopií vstupu. Build běží s `contents: read`, nasazení má samostatný job s `pages: write` a `id-token: write`. Oprávnění bota viz `docs/GROK_ROUTINE.md`.
