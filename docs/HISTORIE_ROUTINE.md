# Rutina: denní historické články info4me.cz (`/historie/`)

Tento návod popisuje zápis denních článků na neodkazovanou stránku `/historie/` (nikam nevede žádný odkaz, `noindex, nofollow`, mimo sitemapu). Je to samostatný zdroj dat vedle ranních vydání (`data/editions/`) a AI novinek (`data/ai/`). Soubory v `data/editions/` ani `data/ai/` se kvůli `/historie/` nemění.

Obsah: jeden dlouhý článek denně, **česky**, o dějinách **střední Evropy, především českých zemí**, v letech **1200–1750**. Nejde o krátké zpravodajské odrážky.

Zdroje pravdy: `schema/historie.schema.json`, `scripts/lib/historie.mjs` (validace) a `scripts/validate.mjs`. Pokud se tyto soubory změní, platí jejich znění.

---

## 1. Kam a jak zapsat

- **Datum:** kalendářní den v Praze, formát `YYYY-MM-DD`.
- **Cesta souboru:** `data/historie/YYYY-MM-DD.json`. Jeden soubor na den, kódování **UTF-8 bez BOM**, max 1 MB. Adresář `data/historie/` při prvním zápisu vytvoř, pokud chybí.
- **Pole `date`:** musí být shodné s názvem souboru (soubor `2026-12-27.json` má `"date": "2026-12-27"`).
- **Existující soubor:** pokud soubor pro daný den už existuje, přepiš ho jen tehdy, když máš článek opravit. Jinak den nech být.
- **Rozsah změn:** měň **jen** `data/historie/YYYY-MM-DD.json` pro zapisovaný den. Žádný jiný soubor v repozitáři (zejména `data/editions/`, `data/ai/`, `scripts/`, `templates/`, `.github/`) neměň.
- **Kontrola před commitem:** spusť v kořeni repozitáře

  ```
  node scripts/validate.mjs --historie
  ```

  Příkaz kontroluje jen `data/historie/` a **každý** problém (chybu i varování) hlásí a skončí kódem 1. Pokud skončí kódem 1, necommituj. Oprav soubor podle výpisu a validuj znovu. (Výpis nikdy neopisuje obsah souboru, jen název pole a druh problému.)
- **Commit message:** `historie: YYYY-MM-DD` (např. `historie: 2026-12-27`).
- **Větev:** push na `main` spustí nasazení webu.

### Jak se kontrola liší od buildu

| Příkaz | Co dělá s daty `data/historie/` |
|--------|----------------------------------|
| `node scripts/validate.mjs --historie` | Kontroluje jen `data/historie/`. Chyba i varování = kód 1. **Tohle spusť před commitem.** |
| `node scripts/validate.mjs` | Kontroluje `data/editions/` (kód 1 jen kvůli nim, to je kontrola v CI) a problémy v `data/historie/` jen vypíše, kód neovlivní. |
| `node scripts/build.mjs` | Neplatný soubor přeskočí s výrazným varováním, vadný oddíl nebo zdroj vynechá. Hlavní web se sestaví vždy. Prázdný adresář `data/historie/` je v pořádku. |

Chyba v historických datech tedy nikdy nezablokuje hlavní web. Přeskočený soubor ale na `/historie/` chybí, proto vždy validuj před commitem.

---

## 2. Datový formát

Soubor `data/historie/YYYY-MM-DD.json`:

```json
{
  "date": "2026-12-27",
  "generated_at": "2026-12-27T07:10:00+01:00",
  "title": "Český titulek článku",
  "perex": "Jedna až tři věty, které uvedou téma dne.",
  "period": "1348",
  "region": "České země",
  "reading_time_min": 8,
  "sections": [
    {
      "heading": "Nadpis oddílu",
      "paragraphs": [
        "První odstavec článku.",
        "Druhý odstavec článku."
      ]
    },
    {
      "paragraphs": [
        "Oddíl bez nadpisu je v pořádku."
      ]
    }
  ],
  "key_facts": [
    { "label": "1348", "text": "Karel IV. zakládá Nové Město pražské a pražskou univerzitu." }
  ],
  "sources": [
    { "name": "František Šmahel, Husitská revoluce", "url": "https://example.org/zdroj" },
    { "name": "Kosmova kronika česká" }
  ]
}
```

| Pole | Povinné | Limit | Popis |
|------|---------|-------|-------|
| `date` | ano | `YYYY-MM-DD` | Datum (Praha), shodné s názvem souboru. |
| `generated_at` | ano | ISO 8601 se zónou | Čas zápisu (`+01:00` nebo `Z`). Neplatná hodnota se při buildu ignoruje (`validate --historie` ji ohlásí). |
| `title` | ano | 200 znaků | Český titulek. |
| `perex` | ano | 600 znaků | Úvod, 1 až 3 věty. |
| `period` | ano | 40 znaků | Období nebo rok, např. `1348` nebo `1419–1434`. |
| `region` | ano | 80 znaků | Oblast, např. `České země` nebo `Střední Evropa`. |
| `reading_time_min` | ne | celé číslo 1–90 | Odhad doby čtení v minutách. |
| `sections` | ano | 1–20 oddílů | Oddíly článku v pořadí čtení. |
| `sections[].heading` | ne | 120 znaků | Nadpis oddílu. |
| `sections[].paragraphs` | ano | 1–30 odstavců, každý max. 2500 znaků | Odstavce jako samostatné řetězce, ne jeden blok s odřádkováním. |
| `key_facts` | ne | 12 položek | Klíčová fakta nebo body časové osy. |
| `key_facts[].label` | ano v položce | 60 znaků | Krátký popisek (rok, pojem). |
| `key_facts[].text` | ano v položce | 400 znaků | Jedna až dvě věty. |
| `sources` | ano | 0–20 položek | Zdroje. Prázdné pole projde buildem, `validate --historie` ho ohlásí. |
| `sources[].name` | ano v položce | 120 znaků | Název knihy, edice, instituce. |
| `sources[].url` | ne | max. 2048 znaků | Pokud je uvedeno, musí začínat `https://`, bez mezer, řídicích znaků a přihlašovacích údajů. `http://` se odmítne. |

Pravidla zpracování:

- Texty jsou **čistý text**. HTML se na webu zobrazí jako text, ne jako značky; řídicí a neviditelné znaky se odstraní a odřádkování uvnitř řetězce se sloučí. Odstavce proto patří do pole `paragraphs`, ne do jednoho řetězce.
- Soubor je **neplatný** a přeskočí se, když: název nemá tvar `YYYY-MM-DD.json`, JSON nejde parsovat, `date` chybí nebo nesedí s názvem, chybí `title`/`perex`/`period`/`region`, `sections` není neprázdné pole, po validaci nezůstane žádný platný oddíl, nebo `sources` není pole.
- Vadný oddíl, prázdný odstavec, vadný klíčový fakt nebo zdroj bez `name` se vynechá. Neplatná `url` se zahodí a zůstane jen název. Delší texty se zkrátí.
- Neznámá pole se ignorují.

### Jak se z toho staví web

- `/historie/` = nejnovější platný denní článek, s odkazy na předchozí a další den a na archiv. Dokud žádný článek není, stránka ukáže „Zatím tu nic není.“
- `/historie/YYYY-MM-DD/` = trvalý odkaz jednoho dne.
- `/historie/archiv/` = všechny články od nejnovějšího, u každého datum, období, titulek a perex.

Obsah z `data/historie` není nikde mimo `dist/historie/`. Na titulní straně, v `latest.json` ani v hlavním `/archiv/` se neobjeví.

---

## 3. Redakční pravidla

1. **Jeden článek na den.** Dlouhý text s oddíly, ne seznam zpráv.
2. **Česky.** Titulek, perex, oddíly i fakta piš česky. Jména a názvy pramenů mohou zůstat v ustálené podobě.
3. **Rozsah tématu:** střední Evropa, především české země, léta 1200–1750. `period` má ležet v tomto rozmezí.
4. **Žádná vymyšlená fakta, data, citace ani zdroje.** Nejsi-li si údajem jistý, vynech ho.
5. **`generated_at`:** skutečný čas zápisu, ISO 8601 se zónou, nikdy vymyšlený.
6. **Zdroje:** uveď skutečně použité práce. URL jen pokud vede na konkrétní stránku a začíná `https://`.
7. **Prázdný den:** pokud článek nevznikne, soubor pro ten den nezapisuj. Na rozdíl od `/ai/` se prázdný článek neočekává; chybějící den se na webu přeskočí a navigace vede mezi publikovanými dny.
