# Grok rutina: ranní vydání info4me.cz

Tento návod je určen externímu botu **Grokbot**. Každé ráno připraví ranní vydání zpráv a sám ho commitne do repozitáře `CardanoG/info4me.cz` na větev `main`.

Zdroje pravdy: `schema/edition.schema.json`, `config/topics.json`, `scripts/lib/editions.mjs` (validace) a `scripts/validate.mjs`. Pokud se tyto soubory změní, platí jejich znění.

---

## 1. Kam a jak zapsat vydání

- **Spuštění:** každý den v 06:00, časové pásmo `Europe/Prague`.
- **Datum vydání:** dnešní datum v Praze, formát `YYYY-MM-DD`.
- **Cesta souboru:** `data/editions/YYYY-MM-DD.json`. Jeden soubor na den, kódování UTF-8.
- **Obsah pole `date`:** musí být shodný s názvem souboru (např. soubor `2026-12-08.json` musí mít `"date": "2026-12-08"`).
- **Existující soubor:** pokud soubor pro dnešek už existuje, přepiš ho.
- **Rozsah změn:** zapisuj jen soubor pro dnešní den. Žádný jiný soubor v repozitáři neměň.
- **Kontrola před commitem (pokud to tvé prostředí umožňuje):** spusť `node scripts/validate.mjs` v kořeni repozitáře. Pokud skončí s kódem 1 (chyba), necommituj. Oprav soubor a validuj znovu.
- **Commit message:** `edition: YYYY-MM-DD` (např. `edition: 2026-12-08`).
- **Větev:** push jde přímo na `main`.

**Autentizace a oprávnění bota:** push jde přes **GitHub App** (Grokbot), ne přes osobní token.

- App instaluj **jen na repozitář `CardanoG/info4me.cz`** (ne "All repositories").
- Oprávnění: **Contents: Read and write**, `Metadata: Read` (povinné, jen čtení). Nic dalšího: žádné `Workflows`, `Actions`, `Pages`, `Administration`, `Secrets`, `Pull requests` ani `Issues`. Bez `Workflows` bot nemůže změnit `.github/workflows/`.
- Instalační token (krátká platnost) se generuje z privátního klíče App. Klíč patří jen botovi, nikdy do repozitáře, promptu ani logů. Při podezření na únik klíč v nastavení App okamžitě zruš a vygeneruj nový.
- Osobní přístupový token (PAT) nepoužívej. Pokud by byl dočasně nutný, jen fine-grained, jen tento repozitář, `Contents: Read and write`, krátká expirace.
- Push provedený App tokenem (na rozdíl od `GITHUB_TOKEN`) spustí navazující workflow, takže nasazení proběhne samo.
- Contents: write umožňuje změnit i `scripts/` a `templates/`, tedy kód, který sestavuje web. Bot proto smí zapisovat **jen** `data/editions/YYYY-MM-DD.json`. Majitel repozitáře by měl v nastavení (Rules, Rulesets) omezit cesty, které smí bot měnit, pokud to jeho plán GitHubu umožňuje, a změny mimo `data/editions/` v historii `main` občas zkontrolovat.

---

## 2. Témata

Seznam přesně odpovídá `config/topics.json`. Pořadí na webu určuje tento soubor, ne pořadí v JSONu vydání. Používej jen tato `id`. Neznámé `id` se na webu přeskočí s varováním.

| id | Název | Popis |
|----|-------|-------|
| `macro` | TradFi a makro | Akcie, dluhopisy, měnová politika, centrální banky |
| `reg` | Regulace EU a USA | Ekonomická a finanční regulace |
| `aicorp` | AI korporace | OpenAI, Anthropic, Google, Nvidia a další |
| `aiprax` | AI v praxi a novinky | Nasazení, nástroje, vývoj oboru |
| `ua` | Válka na Ukrajině | Fronta, diplomacie, pomoc |
| `world` | Světová ekonomika | Růst, obchod, regiony |
| `sci` | Věda a výzkum | Objevy, studie, vesmír, medicína |
| `barca` | FC Barcelona | Novinky z katalánského klubu (skryté téma, stránka `/kluby/`) |
| `spurs` | Tottenham Hotspur | Novinky ze severolondýnského klubu (skryté téma, stránka `/kluby/`) |
| `space` | Kosmonautika | Mise, starty raket, kosmické agentury, průzkum vesmíru (skryté téma, stránka `/kosmo/`) |
| `aviation` | Letectví | Civilní i vojenské letectví, výrobci letadel, aerolinky, nové stroje (skryté téma, stránka `/kosmo/`) |

Prvních 7 témat je veřejných. `barca`, `spurs`, `space` a `aviation` jsou **skrytá témata**: v denním vydání je dodávej jako běžné bloky v `topics`, zobrazí se ale jen na neodkazovaných stránkách: `barca` a `spurs` na `/kluby/`, `space` a `aviation` na `/kosmo/`. **Nepatří do `brief` ani `headline`.** Zprávy se mohou v `sci` a `space` překrývat; do `space` dej jen kosmonautiku.

---

## 3. Datový formát

### 3.1 Struktura souboru

| Pole | Povinné | Popis |
|------|---------|-------|
| `date` | ano | Datum vydání `YYYY-MM-DD`, shodné s názvem souboru. |
| `generated_at` | ne | Čas vygenerování, ISO 8601 včetně zóny (např. `2026-12-08T06:01:00+01:00`). |
| `headline` | ne (doporučeno) | Zpráva dne (zvýrazněný první bod v „Klíčových bodech dne“). Objekt: `topic`, `title`, `summary`, `sources` (pole, min. 1 a max. 5 objektů `{name, url}`). |
| `brief` | ne | Pole objektů `{topic, text}`, jedna věta za veřejné téma. |
| `topics` | ne (v praxi nutné) | Pole bloků `{id, items}`. Každá položka v `items` je zpráva (viz 3.2). |

### 3.2 Položka zprávy (`topics[].items[]`)

| Pole | Povinné | Popis |
|------|---------|-------|
| `title` | ano | Titulek česky, max. 300 znaků. |
| `summary` | ano (schéma) | Shrnutí česky, max. 1500 znaků. |
| `source` | ano | Objekt `{name, url}`. `url` musí být absolutní `http://` nebo `https://` URL (max. 2048 znaků, bez mezer a řídicích znaků, bez přihlašovacích údajů). |
| `source.name` | ne | Název zdroje, např. `Reuters`, max. 80 znaků. Když chybí, doplní se doména z URL. |
| `published_at` | ne | ISO 8601 se zónou (`+01:00` nebo `Z`). Bez zóny se ignoruje. |

### 3.3 Co způsobí selhání buildu

Vydání je **neplatné** a build/validace skončí chybou (kód 1) jen v těchto případech:

- JSON nejde parsovat;
- chybí pole `date`, nebo není platné datum `YYYY-MM-DD`;
- `date` nesedí s názvem souboru;
- název souboru nemá tvar `YYYY-MM-DD.json`, soubor není běžný soubor (odkaz, složka) nebo je větší než 1 MB;
- po validaci nezůstane žádná platná zpráva z veřejných témat (zprávy jen ve skrytých tématech `barca`, `spurs`, `space`, `aviation` nestačí).

### 3.4 Co se vynechá nebo opraví (pouze varování, build neselže)

- **Položka bez platného `title` nebo bez platné `source.url`** se vynechá.
- **Headline, který není platný** (neznámé téma, chybí `title`, nebo chybí platný zdroj s `url`), se ignoruje. Zprávou dne se stane první platná zpráva z veřejných témat.
- **Skryté téma (`barca`, `spurs`, `space`, `aviation`) v `headline` nebo `brief`** se ignoruje.
- **Položka bez `summary`:** schéma ho vyžaduje, validátor jen vypíše varování. Podle redakčních pravidel (kapitola 4) ji vždy vyplň.
- **Neplatné `published_at` nebo `generated_at`** se ignorují. Neznámá pole (např. `image`) se ignorují také.
- **Neznámé téma** v `topics`, `brief` nebo `headline` se přeskočí.
- **Duplicitní téma** v `topics` se sloučí.
- **Délky a počty:** delší `title` (300), `summary`/`text` (1500) nebo `source.name` (80) se zkrátí a na konci dostanou `…`. Na téma se zpracuje nejvýše 30 zpráv, v `brief` 30 řádků, v `topics` 50 bloků. Zbytek se vynechá.
- **Texty:** piš čistý text bez HTML značek (HTML se na webu zobrazí jako text, ne jako značky). Řídicí a neviditelné znaky (včetně obousměrných a nulové šířky) se odstraní a bílé znaky se sloučí.
- **Odkazy na webu** se otevírají v nové záložce s `rel="noopener noreferrer nofollow ugc"`; skutečná doména se ukáže v tooltipu.

---

## 4. Redakční pravidla

1. Zprávy jsou **jen z posledních 24 hodin** před spuštěním v 06:00 (Praha).
2. **Každé veřejné téma z kapitoly 2:** 3 až 5 zpráv. **Skrytá témata `barca`, `spurs`, `space` a `aviation`:** 3 až 8 zpráv na téma, jen ověřené. Pokud na téma nenajdeš tolik zpráv, uveď jen ty, které skutečně našel. Nedoplňuj je.
3. **URL každé zprávy** musí vést na **konkrétní článek**, ne na hlavní stránku zdroje (`https://www.reuters.com/` nevyhovuje).
4. **Žádná vymyšlená fakta, čísla, citace ani zdroje.** Pokud si nejsi jistý faktem nebo URL, zprávu vynech.
5. **Shrnutí:** 2 až 3 věty česky. Co se stalo, proč je to důležité, co sledovat dál.
6. **Titulek:** česky, max. 300 znaků.
7. **`headline`:** jedna nejdůležitější zpráva dne. Její `topic` musí být jedno z veřejných témat z kapitoly 2 (ne skryté téma).
8. **`brief`:** jedna věta za každé veřejné téma (typicky 7 řádků). Bez skrytých témat.
9. **`published_at`:** ISO 8601 se zónou, čas publikace u zdroje.
10. **`source.name`:** název zdroje (např. `Reuters`, `ČT24`).

---

## 5. Prompt pro Grok

Text níže vlož do Grokovy rutiny. Bot nahradí `{DATUM}` a `{CAS}` dnešním datem a časem v Praze.

```text
Jsi redakční asistent zpravodajského webu info4me.cz. Dnes je {DATUM} (časové pásmo Europe/Prague), připravujeme ranní vydání zpráv za posledních 24 hodin před {CAS}.

TÉMATA (použij jen tato id, v JSONu je uveď přesně):
- macro: TradFi a makro – akcie, dluhopisy, měnová politika, centrální banky
- reg: Regulace EU a USA – ekonomická a finanční regulace
- aicorp: AI korporace – OpenAI, Anthropic, Google, Nvidia a další
- aiprax: AI v praxi a novinky – nasazení, nástroje, vývoj oboru
- ua: Válka na Ukrajině – fronta, diplomacie, pomoc
- world: Světová ekonomika – růst, obchod, regiony
- sci: Věda a výzkum – objevy, studie, vesmír, medicína

SKRYTÁ TÉMATA (čtyři další bloky v "topics", jen pro neodkazované stránky /kluby/ a /kosmo/):
- barca: FC Barcelona – novinky o klubu
- spurs: Tottenham Hotspur – novinky o klubu
- space: Kosmonautika – mise, starty raket, kosmické agentury, průzkum vesmíru (zprávy se mohou překrývat s tématem sci; v space uveď jen kosmonautiku)
- aviation: Letectví – civilní i vojenské letectví, výrobci letadel, aerolinky, nové stroje
Uveď 3 až 8 zpráv na skryté téma z posledních 24 hodin, jen ověřené. Skrytá témata NEpatří do "brief" ani "headline".

PRAVIDLA:
1. Pouze zprávy z posledních 24 hodin.
2. Pro každé ze 7 veřejných témat 3 až 5 zpráv, pro skrytá témata barca, spurs, space a aviation 3 až 8 zpráv. Pokud jich nenajdeš tolik, uveď jen skutečně nalezené. Nic nedoplňuj.
3. Každá zpráva musí mít URL konkrétního článku, ne hlavní stránku zdroje. Pokud URL nemáš ověřenou, zprávu vynech.
4. Nevymýšlej fakta, čísla, citace ani zdroje. Pokud si nejsi jistý, zprávu vynech.
5. Titulky a shrnutí piš česky. Shrnutí má 2 až 3 věty: co se stalo, proč je to důležité, co sledovat dál.
6. Titulek max. 300 znaků, shrnutí max. 1500 znaků. Piš čistý text bez HTML.
7. "headline" je jedna nejdůležitější zpráva dne (jedno ze 7 veřejných témat, ne skryté téma).
8. "brief" obsahuje jednu větu za každé ze 7 veřejných témat, bez skrytých témat.
9. "published_at" uveď v ISO 8601 se zónou, např. 2026-12-08T05:40:00+01:00.
10. "source.name" je název zdroje (např. Reuters).

VÝSTUP:
Vrať POUZE platný JSON v tomto tvaru. Žádný markdown, žádné ```, žádný text před ani za JSON, žádné komentáře, žádné koncové čárky.

{
  "date": "{DATUM}",
  "generated_at": "{DATUM}T{CAS}:00+01:00",
  "headline": {
    "topic": "macro",
    "title": "...",
    "summary": "...",
    "sources": [ { "name": "...", "url": "https://..." } ]
  },
  "brief": [
    { "topic": "macro", "text": "..." }
  ],
  "topics": [
    {
      "id": "macro",
      "items": [
        {
          "title": "...",
          "summary": "...",
          "source": { "name": "...", "url": "https://..." },
          "published_at": "YYYY-MM-DDTHH:MM:SS+01:00"
        }
      ]
    }
  ]
}

"brief" musí mít jednu položku za každé ze 7 veřejných témat (7 položek, bez skrytých témat). "topics" musí obsahovat všech 7 veřejných témat, u každého alespoň jednu zprávu, pokud ji máš ověřenou, a navíc bloky "barca", "spurs", "space" a "aviation" ve stejném tvaru (celkem 11 bloků; když pro skryté téma nemáš nic ověřeného, dej "items": []).
```

---

## 6. Minimální příklad JSON (2 témata)

Příklad projde validací (`node scripts/validate.mjs`) pro datum `2026-12-08`. URL jsou jen ukázkové (`example.com`). V ostrém vydání musí vést na skutečné články.

```json
{
  "date": "2026-12-08",
  "generated_at": "2026-12-08T06:01:00+01:00",
  "headline": {
    "topic": "macro",
    "title": "Příklad: titulek nejdůležitější zprávy dne",
    "summary": "Příklad: dvě až tři věty o tom, co se stalo, proč je to důležité a co sledovat dál.",
    "sources": [ { "name": "Reuters", "url": "https://www.example.com/clanek-1" } ]
  },
  "brief": [
    { "topic": "macro", "text": "Příklad: hlavní bod tématu TradFi a makro v jedné větě." },
    { "topic": "aicorp", "text": "Příklad: hlavní bod tématu AI korporace v jedné větě." }
  ],
  "topics": [
    {
      "id": "macro",
      "items": [
        {
          "title": "Příklad: výnosy dluhopisů",
          "summary": "Příklad shrnutí ve dvou větách. Druhá věta říká, proč na tom záleží.",
          "source": { "name": "Bloomberg", "url": "https://www.example.com/clanek-2" },
          "published_at": "2026-12-08T05:40:00+01:00"
        }
      ]
    },
    {
      "id": "aicorp",
      "items": [
        {
          "title": "Příklad: oznámení AI firmy",
          "summary": "Příklad shrnutí ve dvou větách. Druhá věta říká, co sledovat dál.",
          "source": { "name": "CNBC", "url": "https://www.example.com/clanek-3" },
          "published_at": "2026-12-08T05:00:00+01:00"
        }
      ]
    }
  ]
}
```
