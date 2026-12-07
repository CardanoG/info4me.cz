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

## Struktura

- `design/canvas/` – zdroj návrhu titulní strany (Claude Design canvas: `canvas.json` + `Main.dc.html`).
  Živý náhled: https://claude.ai/artifact/17nQ5SfL9cZYyRSkMTGvXQ

## Stav

- [x] Vzhled ve stylu 45b.cz (tmavá „noční observatoř“, textový briefing, segmentový přepínač témat, archiv); původní návrh v `design/` je jen historický podklad
- [x] Generátor webu: validace vydání, archiv, deploy workflow (data nahrává Grokbot sám – viz `docs/GROK_ROUTINE.md`)
- [ ] Zapnout GitHub Pages (Source = GitHub Actions) a nasměrovat doménu info4me.cz

## Vývoj a nasazení

- Vstup: `data/editions/YYYY-MM-DD.json` (kontrakt viz `schema/edition.schema.json`), témata v `config/topics.json`.
- Validace: `node scripts/validate.mjs` · Build: `node scripts/build.mjs` (`--validate` = jen validace) · Náhled: `node scripts/serve.mjs [port]` → http://localhost:8080/ (nejdřív spusť build)
- Web je čistě textový, bez obrázků a bez síťových kroků při buildu; pole `image` v datech se ignoruje. Žádné npm závislosti, Node 20.
- Vzhled: `templates/assets/style.css` (paleta a typografie v `:root`; písma Inter Tight, Manrope a IBM Plex Mono z Google Fonts), HTML šablony v `scripts/lib/render.mjs`, filtr témat (volitelné vylepšení, bez JS fungují záložky jako kotvy) v `templates/assets/filter.js`.
- Výstup jde do `dist/`; po pushi na `main` ho nasadí `.github/workflows/deploy.yml` na GitHub Pages (v nastavení repozitáře musí být Pages source = „GitHub Actions“).
