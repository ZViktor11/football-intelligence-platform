---
name: football-intelligence-platform
description: Football Intelligence Platform fejlesztési és ellenőrzési szabályai webes, mobilos és NestJS/Prisma feladatokhoz.
---

# Football Intelligence Platform – projektfejlesztési útmutató

## 1. Cél és alapelvek

A projekt alacsonyabb osztályú labdarúgó-mérkőzések követését, helyszíni adminisztrálását, szezonális csapat- és játékosadatok kezelését és a nyilvános eredmények megjelenítését biztosítja. Három kliens-/szolgáltatásréteg:

- `apps/api/`: NestJS + TypeScript REST API, Prisma és PostgreSQL; az üzleti szabályok és a jogosultságellenőrzés elsődleges helye.
- `apps/web/`: React + Vite, publikus mérkőzésnézet és adminisztratív webes oldalak.
- `apps/mobile/`: React Native + Expo Router, Androidon használható nézői nézet és helyszíni eseményrögzítő.

**Alapelv:** az üzleti integritás a backend felelőssége. Egy eltüntetett gomb, letiltott űrlap vagy kliensoldali szűrő nem jogosultsági és nem adatkonzisztencia-védelem.

## 2. Munkakezdési ellenőrzőlista

1. Olvasd el a [README.md](README.md) releváns részét és az érintett alkalmazás `package.json`-ját. A csomagverziót mindig innen ellenőrizd, ne feltételezd.
2. Nézd meg az érintett DTO-kat, controllereket, szolgáltatásokat, Prisma-modelleket és meglévő teszteket.
3. Azonosítsd, hogy a változás érint-e mérkőzésállapotot, szerepkört, eseményidővonalat, szezont vagy történeti rekordot.
4. Pontosítsd az elfogadási feltételeket, és készíts célzott teszttervet.
5. A legkisebb biztonságos változtatást hajtsd végre; a már működő más funkciók megőrzése fontosabb az új felületi elemeknél.
6. A feladat végén írd le, mi változott, mely tesztek futottak, mi nem lett kézzel ellenőrizve, és milyen kockázat maradt.

## 3. Mérkőzéslogika: megőrzendő invariánsok

- Állapotátmenet: `SCHEDULED → PRE_MATCH → LIVE → HALF_TIME → LIVE → FINISHED`. Átmeneteket **csak** a megfelelő szerveroldali szabályok szerint engedélyezz; a második félidő előtti szabálytalan lezárás nem megengedett.
- A mérkőzéskeret módosíthatósága állapotfüggő; a mentett történeti keretet ne töröld vagy rendezd át automatikusan szezon- vagy átigazolási változás miatt.
- Gól, lap és csere rögzítésekor ellenőrizd a játékos releváns percben fennálló pályán-létét és az események kronológiáját.
- Korábbi esemény módosításakor vagy törlésekor a függő eseménytörténetet újra kell validálni (`validateTimeline`, `validateSubstitutionChronology`).
- Második sárga lap és piros lap esetén vizsgáld a kiállítás hatását a további eseményekre.
- Az eredményt a szerver a góleseményekből számolja újra; az öngól az ellenfél eredményét növeli. Ne módosítsd külön, kliensoldali számolással a tartós eredményt.
- A `FINISHED` mérkőzés javítására szigorúbb szerepköri szabályok vonatkoznak; a konkrét hozzáférést mindig a szerver aktuális guardjai szerint ellenőrizd.
- A kaput eltalált lövések külön vezetett számlálók; gól eseménye nem emeli automatikusan őket. Negatív érték nem engedhető.
- A labdabirtoklás a `HOME` / `AWAY` / `Pause` váltásokkal rögzített időintervallumokból ered, nem automatikus mozgáselemzésből.

**Kiemelt fájlok:** `apps/api/src/match-events/match-events.service.ts`, `apps/api/src/match-events/match-timeline.ts`, `apps/api/src/matches/`, `apps/api/src/matches/match-statistics.ts`.

## 4. Jogosultsági modell és adatvédelem

- Nyilvános néző: publikus adatok megtekintése; a regisztrált néző saját kedvenceit kezelheti.
- `MATCH_ADMIN`: csak a hozzá rendelt mérkőzések szerkesztése, az API által érvényesített keretben.
- `COMPETITION_ADMIN`: kizárólag a saját bajnokságához kapcsolódó adminisztratív műveletek.
- `SYSTEM_ADMIN`: rendszerszintű szerepkör, magasabb jogosultságú korrekciókkal.
- Azonosítás: JWT és szerveroldali guardok; szerepkör- és erőforrás-ellenőrzés egyaránt szükséges. A tényleges végpontdekorátorokat és guardokat mindig vizsgáld meg.
- Ne kerüljenek tokenek, jelszavak, környezeti titkok, személyes adatok vagy éles adatbázis-elérések commitba, dokumentációba vagy tesztpéldába.
- A módosító műveletek naplózását, és ahol alkalmazható, az audit `before/after` adatok helyességét őrizd meg.

**Kiemelt fájlok:** `apps/api/src/auth/`, `apps/api/src/audit-logs/`, `apps/api/src/competition-delegation/`.

## 5. Játékosprofil, tagság, szezon és történeti adatok

- A játékos önálló entitás; a csapathoz tartozást időszakos `PlayerTeamMembership` rekord írja le.
- Átigazoláskor a korábbi tagságot le kell zárni, majd új, nem átfedő tagságot létrehozni; azonos szezonbeli átfedés nem fogadható el.
- Kerettagság létrehozásakor a mérkőzés **csapatát, szezonját és dátumát** együttesen ellenőrizd.
- Korábbi mérkőzések kereteit, eseményeit és játékosazonosítóit őrizd meg.
- Szezonadatot, tabellaszabályt vagy bajnoksági jogosultságot érintő változás után célzott regressziós teszt szükséges.

**Kiemelt fájlok:** `apps/api/src/player-management/`, `apps/api/src/seasons/`, `apps/api/prisma/schema.prisma`, `docs/player-season-admin-uat.md`.

## 6. PostgreSQL, Prisma és tranzakciók

- A Prisma-séma vagy migráció módosítását mindig kockázatos, visszaellenőrizendő műveletnek tekintsd.
- Szerializációs ütközésnél a rendszer a Prisma `P2034` hibát és a driver `TransactionWriteConflict` esetet is kezeli; **ne cseréld le egyszerű, védtelen ismétlésre**.
- Párhuzamos esemény-, keret- és tagságmódosítások esetén következetes tranzakciós határok és újraellenőrzött üzleti feltételek szükségesek.
- A helyi, teszt- és éles `DATABASE_URL` értékeit külön kezeld. Az éles Neon-adatbázison **tilos** migrációt, seedet, adatjavítást vagy törlést futtatni kifejezett jóváhagyás, célazonosítás és mentési terv nélkül.
- Integrációs tesztekhez külön, eldobható PostgreSQL-adatbázist használj; ne használj valós felhasználói adatokat.

**Kiemelt fájlok:** `apps/api/src/prisma/transaction-conflict.ts`, `apps/api/src/player-management/player-management.service.ts`, `apps/api/prisma/migrations/`.

## 7. Webes és mobilos felületek

- A webes és mobilos kliens ugyanazt a backend üzleti igazságot használja; ne valósíts meg a szerverrel ellentétes helyi szabályokat.
- A nézői és adminisztratív felületen tartsd meg a sötét grafit/zöld, kontrasztos, kártyaalapú vizuális rendszert. A kattintható nevek ne kapjanak automatikus kék/aláhúzott stílust; a fókuszjelzés és hozzáférhetőség maradjon meg.
- Valós statisztikát jeleníts meg; nem támogatott adatot (például nem rögzített szögletszámot) ne találj ki.
- Mobilon Expo Routert és verzió-kompatibilis Expo-függőségeket használj. Az `apps/mobile/AGENTS.md` további Expo-specifikus útmutatóként szolgál.
- A `15 s` REST polling szándékos kompromisszum; felhasználói késleltetés és hálózathiba esetén adj egyértelmű visszajelzést.
- Képfeltöltésnél a meglévő szerveroldali MIME/méret/engedély-ellenőrzést és a jogosultsági feltételeket tartsd meg.

**Kiemelt fájlok:** `apps/web/src/App.tsx`, `apps/web/src/dark-viewer.css`, `apps/mobile/App.tsx`, `apps/mobile/src/theme.ts`.

## 8. Tesztelési minimum a változás típusától függően

| Érintett terület | Minimális bizonyíték |
| --- | --- |
| API / üzleti szabály | Célzott unit vagy integrációs teszt + API build; új invariánsra pozitív és negatív eset. |
| Jogosultság / adatvédelem | Jogosult és jogosulatlan szerepköri esetek, más erőforráshoz való tiltott hozzáférés. |
| Tranzakció / migráció | Elkülönített PostgreSQL ellenőrzés, ütközés- vagy sémaregresszió, adatintegritás. |
| Webes felület | TypeScript, build, lint + böngészős működési és reszponzivitási próba. |
| Mobilalkalmazás | `tsc --noEmit`, `expo lint`, Android Expo-export + tényleges telefonos használhatósági próba. |
| Éles elfogadás | A `docs/player-season-admin-uat.md` tényleges kitöltése, dátummal, szerepkörrel, környezettel és eredménnyel. |

Ajánlott parancsok az adott almappából:

```powershell
# apps/api
npm test -- --runInBand
npm run build

# apps/web
npm run build
npm run lint

# apps/mobile
npx tsc --noEmit
npm run lint
npx expo export --platform android
```

A teljes API adatbázisos E2E vizsgálathoz a `README.md` szerinti külön teszt-PostgreSQL és biztonságos környezeti beállítások szükségesek.

## 9. Git és kiadáskezelés

- A fejlesztési munka jelenleg az `architecture-rebuild` ágon történik; a `main` változtatását, a PR-összevonást, a képfeltöltést és az éles telepítést **külön felhasználói engedélyhez** kell kötni.
- Végső merge előtt ellenőrizd az aktuális branch HEAD-et, a CI három területét (API / web / mobil), a migrációk állapotát és az UAT bizonyítékokat.
- Ne állítsd, hogy a sikeres GitHub Actions önmagában igazolja a Render/Vercel telepítést vagy az Android APK tényleges készülékes működését.
- A commitüzenet írja le a módosított területet; a hibajavítás oka és ellenőrzése legyen visszakereshető.
- A szakdolgozathoz tartozó stabil nyomvonalat GitHub URL-ekkel és a `docs/` jegyzőkönyvekkel tartsd fenn.

## 10. MI-asszisztens együttműködési szabályok

1. A felhasználó által megadott szakmai és képernyőtervi követelményeknek megfelelően dolgozz; ha a módosítás nagyobb hatókörű, előbb mutasd be a tervet.
2. Csak a megvizsgált kód alapján állítsd egy funkcióról, hogy létezik; ne találj ki végpontokat, jogosultságokat, adatokat vagy teszteredményeket.
3. Ne módosítsd a `main` ágat, az éles adatbázist, a szerepköröket, az éles telepítést vagy a felhasználói adatokat külön engedély nélkül.
4. Lehetőleg reprodukálható, szűk változtatásokat készíts, és jelöld meg, mi ellenőrzött és mi további kézi próbát igényel.
5. Szakdolgozati szöveg és MI-napló esetén pontosan különítsd el az MI közreműködését, a hallgató irányítását és a ténylegesen ellenőrzött bizonyítékokat; ne állíts kizárólagos szerzőséget MI-generált kódra.
6. Ne kerüld meg a projektben meglévő natív/mobilos vagy biztonsági útmutatókat; az adott alkalmazás részletes szabályait is olvasd el.

## 11. Projektforrások és korábbi ellenőrzések

- [README.md](README.md)
- [Fejlesztési napló](docs/2026-11-20-fejlesztes-es-teszteles.md)
- [Projektátvizsgálás](docs/2026-11-20-projekt-atvizsgalas.md)
- [Éles UAT ellenőrzőlista](docs/player-season-admin-uat.md)
- [MI-használati és ellenőrzési napló](docs/ai-log.md)
- [Mobilos Expo-szabályok](apps/mobile/AGENTS.md)
- [Sikeres CI – 2026. december 9., `0f22a80`](https://github.com/ZViktor11/football-intelligence-platform/actions/runs/48194544320)

**Megjegyzés:** a dokumentum nem igazolja önmagában az éles szerepköri UAT lezárását. A leadáskori végső commitot és a teszteredményeket külön szükséges rögzíteni.