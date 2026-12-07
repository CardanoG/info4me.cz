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

- [x] Návrh designu (tmavý styl, obrázkové karty, filtr témat, archiv)
- [x] Generátor webu: validace vydání, archiv, og:image, deploy workflow (data nahrává Grokbot sám – viz `docs/GROK_ROUTINE.md`)
- [ ] Zapnout GitHub Pages (Source = GitHub Actions) a nasměrovat doménu info4me.cz

## Vývoj a nasazení

- Vstup: `data/editions/YYYY-MM-DD.json` (kontrakt viz `schema/edition.schema.json`), témata v `config/topics.json`.
- Validace: `node scripts/validate.mjs` · Build: `node scripts/build.mjs` (`--no-fetch` = bez stahování og:image) · Náhled: `node scripts/serve.mjs` → http://localhost:8080/
- Výstup jde do `dist/`; po pushi na `main` ho nasadí `.github/workflows/deploy.yml` na GitHub Pages (v nastavení repozitáře musí být Pages source = „GitHub Actions“).
