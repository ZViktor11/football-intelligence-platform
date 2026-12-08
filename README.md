# Football Intelligence Platform

Élő labdarúgó-mérkőzések követése, eseményrögzítés, játékos- és csapatadatok, tabellák, kedvencek és mérkőzésstatisztikák.

## Helyi fejlesztés Windows / PowerShell környezetben

Előfeltételek: Node.js 24, npm, Git, Docker Desktop (PostgreSQL 16). Az alábbi folyamat a repository gyökeréből indul.

```powershell
docker compose up -d
cd apps/api
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

A generált véletlen értéket a `.env` fájlban a `JWT_SECRET` beállításba kell másolni. A mintakonfiguráció csak helyi fejlesztésre való. Ha már van működő `.env`, ne írd felül: ellenőrizd a beállításokat.

```powershell
npx prisma migrate deploy
npx prisma generate
npm run build
npm test -- --runInBand
npm run start:dev
```

Az API a 3000-es porton, a Swagger dokumentáció a http://localhost:3000/api címen érhető el.

### Opcionális demóadatok

Külön terminálban, az `apps/api` könyvtárból, a fejlesztői adatbázis elindítása és build után:

```powershell
$env:ALLOW_DEMO_SEED = "1"
$env:DEMO_ADMIN_PASSWORD = Read-Host "Demo admin jelszó, legalább 12 karakter"
npm run seed:demo
Remove-Item Env:DEMO_ADMIN_PASSWORD
Remove-Item Env:ALLOW_DEMO_SEED
```

A bejelentkezési cím `demo-admin@example.test`. A parancs négy demócsapatot, csapatonként 14 játékost, négy mérkőzést és a kezdő kereteket hozza létre. Nem törli a meglévő adatokat, ismételt futtatáskor nem írja át a már létező demóadmin jelszavát. Éles adatbázisban ne futtasd.

### Web

Új terminál, a repository gyökeréből:

```powershell
cd apps/web
npm ci
npm run dev
```

Alapértelmezett cím: http://localhost:5173. Más API-címhez állítsd be a `VITE_API_URL` változót az `apps/web/.env.local` fájlban. Az API `CORS_ORIGINS` változójába a megengedett webes origin kerül (több cím vesszővel elválasztva).

### Mobil

A telefon és a számítógép ugyanazon a helyi hálózaton legyen. Az `ipconfig` alapján az `apps/mobile/.env.local` fájlba kerüljön a számítógép Wi-Fi IPv4 címe, például `EXPO_PUBLIC_API_URL=http://192.168.1.100:3000`. A Windows tűzfalon csak a szükséges helyi hozzáférést engedélyezd.

```powershell
cd apps/mobile
npm ci
npx tsc --noEmit
npm run lint
npx expo start --clear --lan
```

## Automatikus ellenőrzések

A GitHub Actions a backend teszteket, a PostgreSQL 16 adatbázisos HTTP-teszteket, a web buildet/lintet, valamint a mobil TypeScript, lint és Android export ellenőrzéseket futtatja. A folyamat nem telepít éles rendszert.

A teljes adatbázisos teszt futtatásához külön, eldobható PostgreSQL adatbázis szükséges. Ne használd a saját fejlesztői vagy éles adatbázisodat ezzel a teszttel. Az `apps/api` könyvtárból, a tesztadatbázis elérhetőségének beállítása után:

```powershell
$env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/football_test"
$env:JWT_SECRET = "local-integration-test-secret-not-for-production"
$env:RUN_DB_INTEGRATION = "1"
npx prisma migrate deploy
npm run test:e2e -- --runInBand
Remove-Item Env:RUN_DB_INTEGRATION
Remove-Item Env:DATABASE_URL
Remove-Item Env:JWT_SECRET
```

Éles használat előtt külön PostgreSQL-felhasználó, egyedi erős jelszó, HTTPS, megfelelő proxy- és CORS-beállítás, titokkezelés és mentési stratégia szükséges. A helyi Docker adatbázis-port csak a host loopback címére van kötve. A belépési limit egy futó API-példányra vonatkozik; több szerverpéldány esetén megosztott rate-limit tároló szükséges.

## A rendszer áttekintése

A Football Intelligence Platform alsóbb osztályú labdarúgó-mérkőzések nyilvános követésére és szerepkörhöz kötött adminisztrációjára készült demonstrációs alkalmazás. Az adatokat egy közös **NestJS REST API** szolgálja ki a **PostgreSQL** adatbázisból, **Prisma ORM** használatával. A böngészős kliens **React/Vite**, a mobil kliens **React Native/Expo** alapú.

Főbb funkciók:
- Nyilvános bajnokság-, csapat-, játékos- és mérkőzésadatok, eredmények és tabellák.
- Regisztrált nézők személyes kedvencei.
- Mérkőzésállapot, gólok, lapok, cserék és mérkőzéskeretek adminisztrációja, szerveroldali jogosultság- és integritásellenőrzéssel.
- Kaput eltalált lövések külön kapcsolható kézi számlálója; időalapú, HOME/AWAY/Pause vezérlésű labdabirtoklás.
- A játékosprofiloktól elkülönített, szezonhoz és időszakhoz kötött csapattagságok; átigazolási előzmények.

### Kódszerkezet

| Könyvtár | Tartalom |
| --- | --- |
| `apps/api/` | NestJS REST API, Prisma adatmodell, migrációk és backend tesztek |
| `apps/web/` | React/Vite nyilvános és adminisztrációs webes felület |
| `apps/mobile/` | React Native/Expo mobilkliens |
| `docs/` | Fejlesztési naplók, UAT, auditmegállapítások és MI-használati dokumentáció |

### Szerepkörök

| Szerepkör | Általános lehetőségek |
| --- | --- |
| Látogató | Publikus mérkőzések, bajnokságok, játékos- és csapatadatok olvasása |
| Regisztrált néző | Publikus olvasás mellett saját kedvencek kezelése |
| `MATCH_ADMIN` | Csak a hozzá rendelt mérkőzések adminisztrációja |
| `COMPETITION_ADMIN` | Hozzárendelt bajnokságon belüli adminisztráció és játékoskezelés |
| `SYSTEM_ADMIN` | Rendszerszintű adminisztráció, kiosztott szerepkörök kezelése |

A tényleges hozzáférést az API ellenőrzi; a felhasználói felületen látható menüpont önmagában nem jogosultság.

## Online demonstráció és Android-build

- **Nyilvános web:** https://football-intelligence-platform-apps.vercel.app/
- **Backend API:** https://football-intelligence-platform-hk02.onrender.com/
- **Android EAS preview build adatlapja:** https://expo.dev/accounts/zviktor98/projects/mobile/builds/1d74ae1b-09b9-44cf-8529-b01ef8c7e01f

Az APK az Expo build oldalán található letöltési lehetőségen keresztül érhető el **ha** az adott build és a letöltés nyilvánosan megosztható; az anonim letölthetőséget külön ellenőrizni kell. Az Expo build nem bizonyítja automatikusan, hogy minden készüléken működik a kliens.

A tanári tesztfiókok jelszavai és az éles admin hitelesítő adatai **nem szerepelnek a publikus forráskódban**. A belépési adatokat a témavezető külön, biztonságos csatornán kapja meg. A role assignment csak a megfelelő rendszeradminisztrációs jogosultsággal állítható be.

## Dokumentáció és elfogadási tesztek

- [Szezonális játékoskezelési UAT](docs/player-season-admin-uat.md)
- [Fejlesztési és tesztelési napló](docs/2026-11-20-fejlesztes-es-teszteles.md)
- [Projektátvizsgálás és hibajavítások](docs/2026-11-20-projekt-atvizsgalas.md)

A korábbi automatizált ellenőrzéseket a dokumentumok időponttal és – ahol rendelkezésre áll – commit/CI-azonosítóval kötik a kódhoz. Az élő webes UAT és a fizikai mobilos UAT ettől külön vizsgálat. A végleges összevonás után a **main** ág új HEAD-jén ismét ellenőrizni kell a GitHub Actions eredményét.

## Ismert korlátok és leadás előtti teendők

- A nézői felületek jellemzően időszakos REST-lekérdezéssel frissülnek, nem állandó WebSocket-kapcsolattal.
- A kaput eltalált lövések manuálisan karbantartott számlálók; a gólok önmagukban nem növelik őket automatikusan.
- A labdabirtoklás adminisztrátor által jelölt időintervallumokból keletkező becslés; a Pause nem növeli egyik csapat mért idejét sem.
- A webes keretszerkesztő a korábban elmentett mérkőzéskeretet átigazolás után is megjeleníti (`be1ae021`); a mobilos keretszerkesztő történeti megjelenítése további ellenőrzést / esetleges javítást igényel.
- A tanári tesztfiókoknak kiosztott jogosultságokat és a build anonim APK-letöltését a végső átadáskor ténylegesen ellenőrizni kell.
- A végleges szakdolgozati átadáshoz a fejlesztési ágat a `main` ággal össze kell fésülni; **ez a README-bővítés önmagában nem hajtja végre az összevonást**.

## Szakdolgozati kapcsolat

**Cím:** Football Intelligence Platform – Alacsonyabb osztályú labdarúgó-mérkőzések élő követése és statisztikakezelése  
**Képzés:** SZTE mérnökinformatikus BSc  
**Témavezető:** Dr. Bilicki Vilmos

A dolgozat a rendszer követelményeit, architektúráját, implementációját, tesztelését és továbbfejlesztési lehetőségeit tárgyalja. A GitHub-dokumentumok a kódszintű megismételhetőséget és a teszteredmények nyomon követését támogatják.

### Csapatlogók és játékosprofilképek (képfeltöltés)

Az adminisztrátori webes felületeken egy helyi **PNG, JPEG vagy WebP** fájl választható ki. A böngésző legfeljebb 640×640 képpontos WebP képpé alakítja (a PNG átlátszóságát megtartva), majd az API-ba küldi. Az API maximum **512 KiB** bináris képméretet enged, ellenőrzi a fájl aláírását, és az adatok a PostgreSQL `ImageAsset` táblájában maradnak meg a Render újraindítása után is. **Nincs szükség külön képfelhő-fiókra**, de a képek helyet foglalnak az adatbázisban; nagy mennyiségű képhez később objektumtároló ajánlott.

Az új adatbázistábla telepítése kötelező **mielőtt** az új képfeltöltési végpontokat használod:

```powershell
cd apps/api
npx prisma migrate deploy
npx prisma generate
```

A `DATABASE_URL` értékét különösen gondosan ellenőrizd. **Éles adatbázisra csak a megfelelő, jóváhagyott migrációs folyamattal futtasd**, előzetes mentés / ellenőrzés után. A GitHub Actions külön, eldobható PostgreSQL adatbázison ellenőrzi a migrációkat, az nem migrálja az éles Neon-adatbázist.

- `GET /media/teams/:id`, `GET /media/players/:id` – nyilvános, csak képadatot visszaadó végpont; nem létező képnél 404, a kliens helyettesítő avatart jelenít meg.
- `POST /media/teams/:id`, `POST /media/players/:id` – `SYSTEM_ADMIN` vagy a célszervezethez jogosult `COMPETITION_ADMIN` számára. JSON body: `{ "mimeType": "image/webp", "base64": "<base64 encoded file>" }`.
- `DELETE /media/teams/:id`, `DELETE /media/players/:id` – megfelelő jogosultsággal kép törlése.
- Feltöltés a `/admin/system` (csapat) és `/admin/players` (csapat és játékos) oldalakon; a nyilvános webes adatlapokon és mérkőzéseknél a képek automatikusan megjelennek.

Ez **valódi fájlfeltöltés** a böngésző fájlválasztójából. A HTTP-törzs JSON/BASE64 kódolású, nem `multipart/form-data`; a fájladat az API-ban bináris `BYTEA` tartalomként kerül eltárolásra. A kliens nem tölti fel automatikusan a választott képet; külön `Upload image` művelet szükséges.

Az Android-klienshez a feltöltés és a képek teljes körű, natív megjelenítésének integrálása későbbi feladat. A valódi klubcímerekhez és játékosfotókhoz a felhasználási jogosultságokról és az érintettek személyiségi jogaival összhangban történő kezelésről gondoskodni kell.
