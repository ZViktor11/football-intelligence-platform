# Football Intelligence Platform – MI-használati és ellenőrzési napló

## 1. A projekt és az MI alkalmazásának kerete

A Football Intelligence Platform célja az alacsonyabb osztályú labdarúgó-mérkőzések eredményeinek, eseményeinek és választható statisztikáinak követése. A rendszer webes nézői és adminisztratív felületet, Androidon futó mobilklienst és közös szerveroldali API-t alkalmaz.

A fejlesztés során az MI **technikai konzultációhoz, alternatívák mérlegeléséhez, implementációs részfeladatokhoz, hibakereséshez, tesztötletekhez, felületitervekhez és dokumentációs szövegek előkészítéséhez** nyújtott segítséget. A kódolásban az MI számottevő közreműködést kapott: több részletet megfogalmazott vagy generált, miközben a hallgató meghatározta a célokat és követelményeket, irányította a változtatásokat, a működést kézi próbákkal és automatizált tesztek eredményeivel ellenőrizte, valamint a feltárt hibák javítását kérte.

Az MI válaszai nem szolgáltak önmagukban hiteles műszaki bizonyítékként. A végleges rendszer állapotát a verziókezelőben rögzített kód, a tesztek, az ellenőrzési jegyzőkönyvek és a ténylegesen kipróbált felületek alapján kell megállapítani. Az MI használatát a szakdolgozatban és az intézményi nyilatkozatban a vonatkozó követelmények szerint, egymással összhangban kell feltüntetni.

## 2. A választott technológiák indokai és az MI szerepe

Ez a fejezet **a jelenlegi architektúra választásának indokait** rögzíti, nem egy korábbi architektúráról történő áttérés történetét.

| Eszköz vagy döntés | A projekt szempontjából indokolt használat | Az MI szerepe és az ellenőrzés |
| --- | --- | --- |
| **NestJS és TypeScript** | Moduláris REST API, szerepkör- és erőforrásalapú hozzáférés-ellenőrzés, típusosan leírt üzleti szabályok és tesztelhető szolgáltatások. | A modulok és ellenőrzési pontok megtervezéséhez, kódolásához és hibakereséséhez támogatást nyújtott; a tényleges működést a szerveroldali kódban és tesztekkel vizsgáltuk. |
| **PostgreSQL és Prisma** | Kapcsolatok, szezonhoz és időszakhoz kötött csapattagságok, tranzakciók, migrációk és több összefüggő rekord következetes módosítása. | Segítette a sémamegoldások és az ütközéskezelés kidolgozását; ellenőrzés a Prisma-sémában, migrációkban és regressziós tesztekben. |
| **React és Vite** | Reszponzív webes nézői és adminfelületek, újrafelhasználható megjelenítőelemek, egyszerű statikus kliens-telepítés. | Felületfelépítés, komponensek és stílusok megvalósításának támogatása; ellenőrzés builddel, linttel és böngészős visszajelzéssel. |
| **React Native és Expo** | A helyszíni Android-használathoz telefonon kezelhető eseményrögzítő, a webbel közös API-ra építve. | Mobilnézetek, navigáció és hibajavítások támogatása; ellenőrzés TypeScript-, lint- és Android Expo-exporttal, majd tényleges készülékes próbákkal. |
| **15 másodperces REST-lekérdezés** | Egyszerű, visszakapcsolódást jól tűrő megközelítés a demonstrációs és alsóbb osztályú felhasználási környezethez; tudatos kompromisszum az azonnali push értesítéssel szemben. | Az egyszerűség, az üzemeltetés és a késleltetés kompromisszumainak áttekintése; a késleltetést a dolgozatban korlátként kell megnevezni. |
| **Render, Vercel, Neon és GitHub Actions** | Az API, webes kliens és PostgreSQL-adatbázis elkülönített üzemeltetése; újrafuttatható automatikus ellenőrzés. | Konfigurációs és hibakeresési segítség; a sikeres CI nem azonos a tényleges éles működés bizonyításával. |

A csomagverziókat a leadás pillanatában a megfelelő `package.json` állományokból kell idézni, mert a fejlesztés során frissülhetnek. A **2026. december 9-én ellenőrzött** állományok szerint: NestJS 11, Prisma 7.10.1, React 19, Vite 8, mobilon Expo 57 és React Native 0.86.3.

## 3. Konkrét mérnöki példák az MI-vel támogatott fejlesztésből

### 3.1. Időrendi események, cserék és a pályán-lét ellenőrzése

**Feladat.** Egy gólszerző, lapot kapó vagy lecserélt játékos akkor és csak akkor rendelhető megfelelően az eseményhez, ha a releváns időpontban pályán volt, illetve a teljes eseménytörténet következetes marad. Visszamenőleg bevitt vagy korrigált események esetén nem elég az éppen aktuális játékoslista ellenőrzése.

**MI-támogatás.** Az időrendi validációs esetek és a szükséges szolgáltatási lépések kidolgozásában, valamint regressziós tesztesetek megfogalmazásában segített.

**Ellenőrizhető megvalósítás.** `apps/api/src/match-events/match-events.service.ts` (`getPlayersOnPitchAtMinute`, `validateSubstitutionChronology`) és `apps/api/src/match-events/match-timeline.ts` (`validateTimeline`, `dismissedByCard`). A `validateTimeline` kifejezetten a mentett eseménytörténet módosítások utáni újrajátszását dokumentálja. A vonatkozó `.spec.ts` tesztekből és mérkőzési próbákból kell alátámasztani az elfogadott és elutasított eseteket.

**Tanulság.** Az üzleti konzisztenciát a szerver ellenőrzi; a mobilos vagy webes játékosválasztó szűrése csak kezelhetőségi segítség.

### 3.2. Párhuzamos adatírás és tranzakciós konfliktus

**Feladat.** Párhuzamos mérkőzésesemény-módosításoknál egy adatbázis-tranzakció szerializációs ütközéssel megszakadhat.

**MI-támogatás.** Segítséget adott a hibaüzenetek értelmezéséhez, a kezelési lehetőségek összevetéséhez és a javítás regressziós ellenőrzéséhez.

**Ellenőrizhető megvalósítás.** Az `apps/api/src/prisma/transaction-conflict.ts` felismeri a Prisma `P2034` hibát, valamint a közvetlen `DriverAdapterError` / `TransactionWriteConflict` esetet. A mérkőzésesemény-szolgáltatás az ütközésekhez újrapróbálási logikát tartalmaz. A `docs/2026-11-20-projekt-atvizsgalas.md` konkrét CI-esetet rögzít az SQLSTATE `40001` hibáról és az újrapróbálásról.

**Bizonyíték.** Projektátvizsgálási jegyzőkönyv és [`5ad01ea`](https://github.com/ZViktor11/football-intelligence-platform/commit/5ad01eafd142208f1b9961cfa326cd7a9e38630b) – a mérkőzés- és tabellaspecifikus szabályok javítását lezáró commit. Az esettanulmány nem jelent általános versenyhelyzet-mentességi garanciát.

### 3.3. Jogosultságok és szezonális játékostagságok

**Feladat.** A néző nem szerkeszthet mérkőzést; a mérkőzésadminisztrátor csak kiosztott mérkőzésen járhat el; a versenyadminisztrátor hozzáférése a megfelelő bajnokságra korlátozott. A játékos személye nem azonos egyetlen csapathoz tartozásával: a tagság szezon- és időszakfüggő.

**MI-támogatás.** Jogosultsági esetek, adatmodellezési és adminisztratív kezelőfelületi részfeladatok megfogalmazása, szerveroldali ellenőrzések és tesztek támogatása.

**Ellenőrizhető megvalósítás.** `apps/api/src/auth/match-access.guard.ts`, `apps/api/src/auth/competition-access.guard.ts`, `apps/api/src/player-management/player-management.service.ts`. Az utóbbi nem átfedő szezonális tagságokat ellenőriz, és szerializálható tranzakciót használ. A `docs/player-season-admin-uat.md` tízpontos kézi elfogadási listát tartalmaz.

**Bizonyíték és korlát.** A `docs/2026-11-20-projekt-atvizsgalas.md` egy korábbi biztonsági felülvizsgálat és javítási sorozat eredményeit tartalmazza (többek között [`559bf23`](https://github.com/ZViktor11/football-intelligence-platform/commit/559bf23e599f58cc7d76e18225c68e1c48065694)). A jelenlegi éles szerepköri UAT végleges eredménye **még nem igazolt**, azt külön rögzíteni kell.

### 3.4. Webes és mobilos felületek iteratív finomítása

**Feladat.** Egységes, reszponzív és mobilon jól kezelhető sötétzöld sportfelület kialakítása, a mérkőzéseredmények, statisztikák, tabella és adminisztratív funkciók megőrzésével.

**MI-támogatás.** Képernyőtervek, React- és React Native-komponensek, CSS- és stílusmódosítások megfogalmazása. A fejlesztő képernyőképek alapján adott visszajelzést a megjelenésről, a linkek aláhúzásáról, a túl nagy mobilfejlécről és a bajnokság megközelíthetőségéről.

**Ellenőrizhető megvalósítás és bizonyíték.** Webes megjelenés: [`f4c1660`](https://github.com/ZViktor11/football-intelligence-platform/commit/f4c1660b84e1d52580e81580788c49b2ab63da25). Mobilos fülek: [`c67ffa1`](https://github.com/ZViktor11/football-intelligence-platform/commit/c67ffa16ee921fcd1344d9fa040b0e4148068c0b). Kattinthatóság és szezonválasztás: [`ed1411e`](https://github.com/ZViktor11/football-intelligence-platform/commit/ed1411ed6a986a0bba23e034db61c646f914fcff). Fejléc és linkstílus: [`0f22a80`](https://github.com/ZViktor11/football-intelligence-platform/commit/0f22a80f2cb185b01e05a76325feb4a4606d1aea).

**Tanulság.** A sikeres fordítás önmagában nem elegendő: a telefonos használhatósági hibák gyakran csak a felület tényleges megnyitásakor derülnek ki.

## 4. Az MI-vel készült megoldások ellenőrzési folyamata

1. A hallgató megfogalmazta az elvárt feladatot és az üzleti szabályokat.
2. Az MI megoldást, kódot, tesztötletet vagy szövegtervezetet készített; egyes döntések alternatíváinak mérlegelésében is részt vett.
3. Az eredményt összevetettük a meglévő komponensekkel, szerveroldali szabályokkal és az adatsémával; szükség esetén módosítás következett.
4. A változtatásokhoz automatizált ellenőrzést használtunk (API-tesztek, web build/lint, mobil TypeScript/lint és Android Expo-export), illetve a felületekhez kézi visszajelzést.
5. A GitHub commitok és a CI-eredmények visszakereshető nyomvonalat adnak. A kézi tesztelésről **külön, ténylegesen kitöltött UAT-jegyzőkönyv** szükséges.

**Ellenőrzött CI-pillanatkép.** A 2026. december 9-én ellenőrzött [`0f22a80`](https://github.com/ZViktor11/football-intelligence-platform/commit/0f22a80f2cb185b01e05a76325feb4a4606d1aea) fejlesztői commit GitHub Actions futása: [48194544320](https://github.com/ZViktor11/football-intelligence-platform/actions/runs/48194544320). Az ellenőrzés API-, webes és Android/Expo-munkafolyamatot tartalmazott, sikeres végeredménnyel. **Ez nem helyettesíti a bejelentkezett, éles környezeten végzett UAT-t.**

## 5. Korlátok és felelősségi határok

- Az MI készíthetett jelentős mennyiségű kódot vagy szövegjavaslatot; ezt nem tüntetjük fel kizárólag kézzel írt megvalósításként.
- Az MI-javaslatok lehetnek hibásak vagy elavultak, ezért meg kell vizsgálni őket az aktuális csomagverziókkal, adatmodellel és jogosultsági szabályokkal összhangban.
- A felhasználói teszt, a GitHub Actions és az éles telepítés **eltérő bizonyítási szint**. Egyik sikeréből nem következik automatikusan a másik sikere.
- A forráskód- és tesztvizsgálat nem teljes körű biztonsági audit vagy penetrációs teszt.
- A szakdolgozati állításokat saját szerkesztéssel, tartalmi ellenőrzéssel és hivatkozásokkal kell véglegesíteni. Az egyetemi MI-nyilatkozatot a tényleges használatnak megfelelően kell kitölteni.

## 6. Felhasznált projekten belüli bizonyítékok

- [README.md](../README.md): architektúra, szerepkörök, indítási és tesztelési útmutató.
- [Projektátvizsgálás](2026-11-20-projekt-atvizsgalas.md): korábbi hibák, javítások és CI-esettanulmány.
- [Fejlesztési és tesztelési napló](2026-11-20-fejlesztes-es-teszteles.md): nézői funkciók és mérkőzésstatisztikák ellenőrzése.
- [Szezonális játékoskezelési UAT](player-season-admin-uat.md): a még teljesítendő kézi elfogadási lépések.
- `apps/api/src/match-events/match-events.service.ts`, `apps/api/src/match-events/match-timeline.ts`, `apps/api/src/prisma/transaction-conflict.ts`.
- `apps/api/src/auth/match-access.guard.ts`, `apps/api/src/player-management/player-management.service.ts`.
- `apps/web/src/dark-viewer.css`, `apps/mobile/App.tsx`, `apps/mobile/src/MatchStatistics.tsx`.