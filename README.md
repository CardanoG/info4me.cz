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
- [ ] Backend: ranní import z Grok API (6:00), validace, archiv vydání
- [ ] Statický web a nasazení
