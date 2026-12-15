# Claude rutina: AI novinky info4me.cz (`/ai/`)

Tento návod je určen cloudové rutině **Claude**, která každé ráno projde blogy vydavatelů AI modelů, shrne nové články a sama commitne výsledek do repozitáře `CardanoG/info4me.cz` na větev `main`.

Výsledek se zobrazí na neodkazované stránce `/ai/` (nikam nevede žádný odkaz, `noindex`, mimo sitemapu). Je to samostatný zdroj dat vedle ranních vydání, která zapisuje Grok (`docs/GROK_ROUTINE.md`). S jeho daty (`data/editions/`) nemá nic společného a nesmíš je měnit.

Zdroje pravdy: `schema/ai.schema.json`, `scripts/lib/ai.mjs` (validace) a `scripts/validate.mjs`. Pokud se tyto soubory změní, platí jejich znění.

---

## 1. Kam a jak zapsat

- **Spuštění:** každý den ráno (rutina běží kolem 06:30, časové pásmo `Europe/Prague`).
- **Datum:** dnešní datum v Praze, formát `YYYY-MM-DD`.
- **Cesta souboru:** `data/ai/YYYY-MM-DD.json`. Jeden soubor na den, kódování UTF-8, max 1 MB. Adresář `data/ai/` při prvním zápisu vytvoř.
- **Pole `date`:** musí být shodné s názvem souboru (soubor `2026-12-15.json` má `"date": "2026-12-15"`).
- **Existující soubor:** pokud soubor pro dnešek už existuje (opakované spuštění), načti ho a zachovej jeho zprávy; přidej jen nové články, ostatní nech být.
- **Rozsah změn:** měň **jen** `data/ai/YYYY-MM-DD.json` pro dnešní den. Žádný jiný soubor v repozitáři (zejména `data/editions/`, `scripts/`, `templates/`, `.github/`) neměň.
- **Kontrola před commitem:** spusť v kořeni repozitáře

  ```
  node scripts/validate.mjs --ai
  ```

  Příkaz kontroluje jen `data/ai/` a **každý** problém (chybu i varování) hlásí a skončí kódem 1. Pokud skončí kódem 1, necommituj. Oprav soubor podle výpisu a validuj znovu. (Výpis nikdy neopisuje obsah souboru, jen číslo položky a druh problému.)
- **Commit message:** `ai: YYYY-MM-DD` (např. `ai: 2026-12-15`).
- **Větev:** push jde přímo na `main`. Push spustí nasazení webu.
- **Oprávnění:** push jen do tohoto repozitáře, jen `Contents: Read and write` (stejně jako Grokbot, viz kapitola 1 v `docs/GROK_ROUTINE.md`). Rutina nepotřebuje a nesmí mít přístup k workflow, nastavení ani tajnostem.

### Jak se kontrola liší od buildu

| Příkaz | Co dělá s daty `data/ai/` |
|--------|---------------------------|
| `node scripts/validate.mjs --ai` | Kontroluje jen `data/ai/`. Chyba i varování = kód 1. **Tohle spouští rutina před commitem.** |
| `node scripts/validate.mjs` | Kontroluje `data/editions/` (kód 1 jen kvůli nim, to je kontrola v CI) a problémy v `data/ai/` jen vypíše, kód neovlivní. |
| `node scripts/build.mjs` | Neplatný soubor přeskočí s výrazným varováním, vadnou položku vynechá. Hlavní web se sestaví vždy. |

Chyba v AI datech tedy nikdy nezablokuje hlavní web. Přeskočený soubor ale na `/ai/` chybí, proto vždy validuj před commitem.

---

## 2. Datový formát

Soubor `data/ai/YYYY-MM-DD.json`:

```json
{
  "date": "2026-12-15",
  "generated_at": "2026-12-15T06:35:00+01:00",
  "items": [
    {
      "publisher": "Anthropic",
      "title": "Český název zprávy",
      "summary": "Jeden odstavec česky, tři až pět vět.",
      "url": "https://www.anthropic.com/news/konkretni-clanek",
      "published_at": "2026-12-14T16:00:00Z"
    }
  ]
}
```

| Pole | Povinné | Popis |
|------|---------|-------|
| `date` | ano | Datum `YYYY-MM-DD` (Praha), shodné s názvem souboru. |
| `generated_at` | ne | Čas vygenerování, ISO 8601 včetně zóny (`+01:00` nebo `Z`). Neplatná hodnota se ignoruje (validace `--ai` ji ohlásí). |
| `items` | ano | Pole zpráv, nejvýše 40. Prázdné pole `[]` je platný soubor (den bez novinek). |
| `items[].publisher` | ano | Vydavatel AI modelu (`Anthropic`, `OpenAI`, `Google DeepMind` …), max. 60 znaků. Je to text odkazu na článek. |
| `items[].title` | ano | Název zprávy **česky**, max. 200 znaků. |
| `items[].summary` | ano | Shrnutí **česky**, jeden odstavec, max. 1200 znaků. |
| `items[].url` | ano | Absolutní `http://` nebo `https://` URL konkrétního článku, max. 2048 znaků, bez mezer, řídicích znaků a přihlašovacích údajů (`https://user:pw@…` se odmítne). |
| `items[].published_at` | ne | Kdy byl článek zveřejněn, ISO 8601 se zónou. Bez zóny (`2026-12-14 10:00`) se ignoruje. Zobrazí se v čase Praha. |

Pravidla zpracování:

- Texty jsou **čistý text**. HTML se na webu zobrazí jako text, ne jako značky; řídicí a neviditelné znaky se odstraní a odřádkování se sloučí do jednoho odstavce.
- **Položky bez** `publisher`, `title`, `summary` nebo platné `url` se vynechají. Víc než 40 položek: zpracuje se prvních 40. Delší texty se zkrátí (a `validate --ai` to ohlásí).
- **Duplicitní `url`** (porovnává se bez `#fragmentu`): na webu je jen jednou, v **nejstarším dni**, který ji má. Opakování se vynechá (jen poznámka ve výpisu, není to chyba). Soubor, který se kvůli chybě přeskakuje, se do porovnání nepočítá.
- Pořadí zpráv uvnitř dne je pořadí v souboru. Nejnovější den je na stránce nahoře.

### Jak se z toho staví web

- `/ai/` = nejnovější týden, který má aspoň jednu zprávu. Týden je ISO týden (pondělí až neděle) podle `date` souboru; zprávy jsou seskupené po dnech.
- `/ai/2026-W51/` = stránka každého týdne se zprávami (starší týdny mají poznámku „Archivní týden“), `/ai/archiv/` = seznam týdnů po letech (rok je rok ISO týdne: 2027-01-01 patří do týdne 2026-W53).
- Den s `"items": []` i den se všemi zprávami vynechanými jako opakování týden nevytvoří. Dokud nemá žádný den zprávu, ukazuje `/ai/` jen „Zatím tu nic není.“.

---

## 3. Redakční pravidla

1. **Jen skutečně přečtené články.** Otevři každý článek a načti jeho text. Zprávu nepiš jen z titulku, anotace, výpisu v RSS ani z paměti.
2. **Shrnutí piš z textu načteného článku.** Žádná vymyšlená fakta, čísla, jména, data, citace ani zdroje. Pokud si nejsi jistý údajem, vynech ho. Pokud si nejsi jistý celou zprávou, vynech ji.
3. **`url` musí být konkrétní článek**, ne hlavní stránka blogu ani rozcestník (`https://openai.com/news/` nevyhovuje). Použij kanonickou adresu článku, ne odkaz přes přesměrovač nebo sledovací parametry (`utm_…`).
4. **Česky.** Titulek i shrnutí piš česky (názvy produktů, modelů a firem zůstávají v originále). Titulek je věcný, žádný clickbait.
5. **Shrnutí je jeden odstavec o 3 až 5 větách:** co vydavatel oznámil, co je na tom podstatné (parametry, dostupnost, cena, omezení, jen pokud je to v článku) a co je potřeba vědět. Bez hodnocení a marketingových frází. Max. 1200 znaků.
6. **Jen novinky z posledních 24 až 48 hodin** před spuštěním a jen **ještě nepublikované URL**: před zápisem projdi existující soubory v `data/ai/` za poslední týden a URL, které už tam jsou, nepřidávej. Starší články nepřidávej, ani když ses o nich dozvěděl teprve teď.
7. **Jedna zpráva na článek.** Stejnou událost, kterou popisuje víc zdrojů, uveď jednou, u primárního zdroje (vydavatele). Nejvýše 40 zpráv na den; při větším počtu vyber nejdůležitější (nové modely a produkty, výzkum, bezpečnost, ceny a dostupnost).
8. **`publisher`** je název vydavatele AI modelu, ne název webu (`Google DeepMind`, ne `blog.google`).
9. **`published_at`:** čas zveřejnění podle článku (ISO 8601 se zónou). Neznáš-li přesný čas jistě, pole vynech; nikdy nedoplňuj půlnoc (`T00:00:00Z`) ani odhad. **`generated_at`:** skutečný čas zápisu z příkazu `TZ=Europe/Prague date -Iseconds`, nikdy ne vymyšlený.
10. **Prázdný den:** pokud nic nového není, zapiš přesto soubor s `"items": []`. Rutina tím ukáže, že proběhla, a příští běh ví, že den je vyřízený. Nic nevymýšlej jen proto, aby den nebyl prázdný.

---

## 4. Zdroje k projití

Projdi každý den. U každého vydavatele je hlavní stránka blogu nebo newsroomu (a RSS, pokud existuje) jako výchozí bod. Slouží jen k nalezení článků: do `url` patří vždy adresa konkrétního článku. Seznam je návrh, rutina může ke konkrétnímu vydavateli přidat další oficiální blog, ale jen vydavatele AI modelů a jen jeho vlastní kanály, ne zpravodajské weby třetích stran.

| `publisher` | Co číst | Adresa |
|-------------|---------|--------|
| Anthropic | Newsroom (oznámení, výzkum) | https://www.anthropic.com/news |
| Anthropic | Claude blog (články o produktech) | https://claude.com/blog |
| OpenAI | Newsroom | https://openai.com/news/ (RSS: https://openai.com/news/rss.xml) |
| Google | Blog Google, sekce AI | https://blog.google/technology/ai/ (RSS: https://blog.google/technology/ai/rss/) |
| Google | Gemini | https://blog.google/products/gemini/ |
| Google DeepMind | Blog DeepMind | https://deepmind.google/blog/ (RSS: https://deepmind.google/blog/rss.xml) |
| Google | Google Research | https://research.google/blog/ |
| Meta | Meta AI blog | https://ai.meta.com/blog/ |
| xAI | Novinky | https://x.ai/news |
| Mistral AI | Novinky | https://mistral.ai/news |
| Microsoft | Microsoft AI (modely MAI) | https://microsoft.ai/news/ |
| Microsoft | Microsoft Research blog | https://www.microsoft.com/en-us/research/blog/ |
| Amazon | AWS Machine Learning blog (Nova, Bedrock) | https://aws.amazon.com/blogs/machine-learning/ (RSS: https://aws.amazon.com/blogs/machine-learning/feed/) |
| Amazon | Amazon Nova | https://aws.amazon.com/nova/ |
| DeepSeek | Novinky a aktualizace API | https://api-docs.deepseek.com/updates |
| Alibaba (Qwen) | Blog Qwen | https://qwen.ai/blog (starší články: https://qwenlm.github.io/blog/) |
| Cohere | Blog | https://cohere.com/blog |
| Nvidia | Blog (modely Nemotron, generativní AI) | https://blogs.nvidia.com/blog/category/generative-ai/ |

Poznámky ke zdrojům:

- Adresy byly při zadání ověřeny jen jako dostupné (HTTP 200). Weby `x.ai`, `microsoft.ai` a Microsoft Research mohou automatizovaným klientům odpovědět 403 nebo vypršet. Pokud zdroj nejde přečíst, přeskoč ho a nic z něj nepiš. Nikdy nezapisuj zprávu ze zdroje, který jsi nenačetl.
- Weby vydavatelů se mění (přesměrování, nové adresy). Pokud adresa přestane fungovat, najdi aktuální oficiální newsroom stejného vydavatele. Trvalou změnu seznamu zdrojů udělá majitel repozitáře v tomto souboru.
- Nic se z internetu nestahuje při buildu webu. Weby vydavatelů čte jen tato rutina.

---

## 5. Postup jednoho běhu

1. `git pull --rebase` na `main`.
2. Zjisti dnešní datum v Praze a prohlédni soubory v `data/ai/` za poslední týden (URL, které už jsou publikované).
3. Projdi zdroje z kapitoly 4, vyber nové články z posledních 24 až 48 hodin a každý otevři a přečti.
4. Napiš zprávy podle kapitoly 3 a zapiš `data/ai/YYYY-MM-DD.json` (i s `"items": []`, pokud nic nového není).
5. `node scripts/validate.mjs --ai`. Při kódu 1 oprav a opakuj.
6. `git add data/ai/YYYY-MM-DD.json`, `git commit -m "ai: YYYY-MM-DD"`, `git push origin main`. V commitu nesmí být žádný jiný soubor.
