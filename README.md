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

Dnem stránky je každé vydání, které má pro její témata aspoň jednu zprávu (ne jen posledních pár). Dokud stránka žádný den nemá (Grok pro ni ještě nic nedodal), je to prázdná stránka („Zatím tu nic není.“), která má dole přesto sekci archivu jen s odkazem „Celý archiv“, a prázdný archiv (`/<stránka>/archiv/`, „Zatím tu nic není.“). Všechny tyto stránky mají archiv jen dole v zápatí obsahu, bez tlačítka „Archiv“ v hlavičce (to vede na archiv hlavních zpráv).

Jinde na webu ani v `latest.json` skrytý obsah není. Stránky a jejich témata definuje `scripts/lib/hidden-pages.mjs`; nové skryté téma musí patřit na některou z nich, jinak build skončí chybou.

## Stránka /ai/ (AI novinky)

Třetí neodkazovaná stránka (`noindex, nofollow`, bez canonical, mimo sitemapu, odnikud na ni nevede odkaz) se shrnutími článků z blogů vydavatelů AI modelů (Anthropic, OpenAI, Google, Meta, xAI, Mistral, Microsoft, Amazon, DeepSeek, Alibaba Qwen aj.), jeden odstavec na článek s odkazem na něj. Má **vlastní zdroj dat**, který zapisuje cloudová rutina Claude (ne Grok): `data/ai/YYYY-MM-DD.json`, formát v `schema/ai.schema.json`, návod v `docs/AI_ROUTINE.md`. Archiv je po **týdnech** (ISO týden, pondělí až neděle, podle data souboru):

- `/ai/`: nejnovější týden, který má aspoň jednu zprávu; zprávy po dnech, nejnovější den nahoře; pruh posledních týdnů a odkaz „Celý archiv“
- `/ai/2026-W51/`: jeden týden (starší týdny mají poznámku „Archivní týden“ s odkazem na nejnovější)
- `/ai/archiv/`: všechny týdny po letech s počtem zpráv

Dokud nemá žádný den zprávu, je `/ai/` prázdná stránka („Zatím tu nic není.“) s odkazem „Celý archiv“ dole a prázdným `/ai/archiv/`; v hlavičce stránek `/ai/` není tlačítko „Archiv“. Stejná URL se zobrazí jen jednou, v nejstarším dni. Obsah z `data/ai` není nikde mimo `dist/ai/`. Logika je v `scripts/lib/ai.mjs` (načtení, validace, týdny) a v `renderAi*` v `scripts/lib/render.mjs`.

Chyba v `data/ai` **nikdy nezablokuje hlavní web**: neplatný soubor (nejde parsovat, špatné `date`, chybí `items`, příliš velký) se při buildu přeskočí s výrazným varováním, vadná položka se vynechá a hlavní stránky vzniknou vždy. `node scripts/validate.mjs --ai` kontroluje jen `data/ai` a každou chybu i varování hlásí kódem 1 (rutina Claude ho spouští před commitem). Obyčejné `node scripts/validate.mjs` (CI) hlásí problémy v `data/ai` jen výpisem a jeho kód závisí jen na `data/editions`.

## Stránka /historie/ (historické články)

Čtvrtá neodkazovaná stránka (`noindex, nofollow`, bez canonical, mimo sitemapu, odnikud na ni nevede odkaz) s jedním dlouhým českým článkem denně o dějinách střední Evropy, především českých zemí, v letech 1200–1750. Má **vlastní zdroj dat** `data/historie/YYYY-MM-DD.json` (jeden článek na den), formát v `schema/historie.schema.json`, návod v `docs/HISTORIE_ROUTINE.md`. Archiv je po **dnech**:

- `/historie/`: nejnovější článek, odkazy na předchozí a další den a na archiv
- `/historie/YYYY-MM-DD/`: trvalý odkaz jednoho dne
- `/historie/archiv/`: všechny články od nejnovějšího (datum, období, titulek, perex)

Dokud žádný článek není, je `/historie/` prázdná stránka („Zatím tu nic není.“) s odkazem na archiv a prázdným `/historie/archiv/`; v hlavičce stránek `/historie/` není tlačítko „Archiv“. Obsah z `data/historie` není nikde mimo `dist/historie/`. Logika je v `scripts/lib/historie.mjs` (načtení, validace) a v `renderHistorie*` v `scripts/lib/render.mjs`.

Chyba v `data/historie` **nikdy nezablokuje hlavní web**: neplatný soubor se při buildu přeskočí s varováním, prázdný adresář je v pořádku. `node scripts/validate.mjs --historie` kontroluje jen `data/historie` a každou chybu i varování hlásí kódem 1. Obyčejné `node scripts/validate.mjs` (CI) hlásí problémy v `data/historie` jen výpisem.

## Stránka /cryptodeck/ (Crypto Deck)

Samostatná neodkazovaná webová aplikace (`noindex`): stolní displej s cenami kryptoměn a widgety. Build jen zkopíruje `static/` do `dist/`. Zdroj je repozitář `CardanoG/crypto-deck`; tady ji neupravovat, jen sem zkopírovat `index.html`, `sw.js`, `manifest.json` a `icon.svg`.

## Struktura

```
data/editions/YYYY-MM-DD.json   vstup: ranní vydání (zapisuje Grokbot), jeden soubor na den
data/ai/YYYY-MM-DD.json         vstup: AI novinky pro /ai/ (zapisuje rutina Claude), jeden soubor na den
data/historie/YYYY-MM-DD.json   vstup: denní historický článek pro /historie/, jeden soubor na den
config/topics.json              seznam a pořadí témat, i skrytých (jediný zdroj pravdy)
schema/edition.schema.json      kontrakt vstupních dat (vydání)
schema/ai.schema.json           kontrakt dat pro /ai/
schema/historie.schema.json     kontrakt dat pro /historie/
scripts/build.mjs               generátor: data -> dist/
scripts/validate.mjs            jen validace dat (--ai = jen data/ai, --historie = jen data/historie, přísně)
scripts/serve.mjs               lokální náhled dist/ (jen 127.0.0.1)
scripts/lib/editions.mjs        načtení, validace a normalizace dat, limity
scripts/lib/render.mjs          HTML šablony (escapování, CSP)
scripts/lib/format.mjs          české datum a čas (Europe/Prague)
scripts/lib/hidden-pages.mjs    neodkazované stránky (/kluby/, /kosmo/): definice a výběr dnů a zpráv ze skrytých témat
scripts/lib/ai.mjs              stránka /ai/: načtení a validace data/ai, deduplikace URL, ISO týdny
scripts/lib/historie.mjs        stránka /historie/: načtení a validace data/historie
templates/assets/               style.css, filter.js (filtr témat), favicon.svg -> dist/assets/
docs/GROK_ROUTINE.md            návod a prompt pro Grokbota
docs/AI_ROUTINE.md              návod pro cloudovou rutinu Claude (/ai/)
docs/HISTORIE_ROUTINE.md        návod pro denní články (/historie/)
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
node scripts/validate.mjs              # validace data/editions (data/ai a data/historie jen vypíše)
node scripts/validate.mjs --ai         # jen data/ai, každý problém = kód 1
node scripts/validate.mjs --historie   # jen data/historie, každý problém = kód 1
node scripts/build.mjs                 # validace + build do dist/ (--validate = jen validace)
node scripts/serve.mjs [port]    # náhled na http://localhost:8080/ (nejdřív build)
```

- Nevalidní vydání přeruší build dřív, než se změní `dist/`. Nevalidní soubor v `data/ai` ani v `data/historie` build nepřeruší (viz /ai/ a /historie/ výše).
- Web je čistě textový, bez obrázků a bez síťových kroků při buildu. Neznámá pole v datech (např. `image`) se ignorují.
- Vzhled: `templates/assets/style.css` (paleta a typografie v `:root`; písma Inter Tight, Manrope a IBM Plex Mono z Google Fonts), HTML v `scripts/lib/render.mjs`. Filtr témat je volitelné vylepšení, bez JS fungují záložky jako kotvy.
- Po pushi na `main` nasadí `deploy.yml` web na GitHub Pages (v nastavení repozitáře musí být Pages source = „GitHub Actions“). Akce jsou připnuté na commit SHA, aktualizace hlídá Dependabot.

## Bezpečnost

Data od Groka (a data v `data/ai` i `data/historie`) jsou nedůvěryhodný vstup. Generátor je čte přísně: texty se escapují a čistí od řídicích a neviditelných znaků, odkazy smí být jen absolutní http(s), soubor smí mít nejvýše 1 MB a počty zpráv jsou omezené (viz `scripts/lib/editions.mjs`). Stránky mají Content-Security-Policy v `<meta>` (jen vlastní soubory a Google Fonts, žádné inline skripty). `dist/latest.json` se generuje z ověřených dat, ne kopií vstupu. Build běží s `contents: read`, nasazení má samostatný job s `pages: write` a `id-token: write`. Oprávnění bota viz `docs/GROK_ROUTINE.md`.
