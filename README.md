# STO — DARKWESSOS

ČOVJEK PROĐE. TRAG OSTANE.

Lokalni sto. Tri površine: TEFTER, ZID i KANTA.

## Pokretanje

Potreban je Node.js 24 i npm.

```bash
npm ci
npm run dev
```

Podaci ostaju lokalno u IndexedDB (Dexie). Koristi isti preglednik i istu adresu za pristup istim podacima. Ovo nije APK. Za produkcijski build koristi `npm run build`.

## Površine

- **TEFTER** — BlockNote. Tekst, slike i bilješke uz rukopis.
- **ZID** — papiri koje čovjek dodaje, uređuje i pomjera ručno.
- **KANTA** — sklonjeni prizori i papiri. Sklanjanje nije brisanje; sadržaj se može vratiti.

Nema automatskog povezivanja, klasifikacije, tumačenja sadržaja, predlaganja niti ni automatskog premještanja papira. Stari moduli nisu dio aktivne aplikacije; stari zapisi ostaju sačuvani samo radi kompatibilnosti i sigurnosnih kopija.

Niti se mogu zabilježiti samo ručno između dva izabrana papira. Svaka takva nit nosi oznaku **SUMNJA** i tekst koji je čovjek unio. Blizina i dodir nisu veza.

Zid je glup. Čovjek razmišlja.

## Podaci i kompatibilnost

Postojeći rukopisi, bilješke, revizije i stare tabele ostaju u lokalnoj bazi. Stari podaci se ne razvrstavaju automatski na ZID niti se brišu zbog promjene interfejsa. Sigurnosne kopije starijeg formata mogu se uvesti; nova kopija (schema 3) uključuje i papire i ručne niti.

`capacitor.config.json` ostaje nepromijenjen. Capacitor koristi lokalni bundle u `dist`.

## Provjere

```bash
npm test
npm run build
```

CI i stvarni Android uređaj moraju potvrditi build i ponašanje prije prihvata. Samo uspješan TypeScript build nije potvrda Android rada.
