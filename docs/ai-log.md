# MI-használati és ellenőrzési napló – Football Intelligence Platform

**Projekt:** Football Intelligence Platform (mérnökinformatikus BSc-szakdolgozat)  
**Utolsó dokumentálási frissítés:** 2026-12-06  
**Forráskód:** `architecture-rebuild` ág  
**Rendeltetés:** a fejlesztés, tesztelés és dokumentáció során alkalmazott MI-támogatás átlátható rögzítése.

> Ez utólag összeállított, rendelkezésre álló munkanaplókra, változtatásokra és a fejlesztővel folytatott munkára támaszkodó összefoglaló. **Nem teljes, minden egyes promptot tartalmazó beszélgetésnapló.** Az időpontok és eredmények csak ott szerepelnek pontos tényként, ahol az alátámasztható. Az SZTE kari MI-nyilatkozatát és az eredetiségi nyilatkozatot ez a dokumentum nem helyettesíti.

## 1. Felhasználás és felelősség

A projekt munkája során a fejlesztő generatív MI-asszisztenst (ChatGPT/OpenAI) használt fejlesztési alternatívák mérlegelésére, kódáttekintésre, hibakeresésre, tesztesetek és dokumentációk tervezésére, valamint szövegek szerkesztési támogatására. Az asszisztens javaslatai nem tekinthetők önmagukban igazolt megvalósításnak. A végleges kód helyességét a Git-revízió, az automatizált tesztek és a ténylegesen végrehajtott kézi próbák támaszthatják alá.

Az MI az alkalmazás architektúrájáról, a NestJS/Prisma-validációról, a React- és Expo-kliensről, a migrációkról, a tesztstratégiáról és a szakdolgozati szöveg szerkesztéséről adott segítséget. A dolgozat és kód végleges szakmai állításainak, forrásainak, elfogadásának és beadásának felelőssége a szerzőé.

## 2. Jelentősebb munkamenetek

| Időszak | Feladat és MI-támogatás | Emberi / technikai ellenőrzés és bizonyíték | Korlát |
| --- | --- | --- | --- |
| 2026. szeptember–október | Mérkőzésesemények üzleti szabályainak és negatív teszteseteinek értelmezése (gól, öngól, csere, lap, pályán-lét) | Jest-tesztek a `apps/api/src/match-events/` területen, fejlesztői teszteléssel | A korai tesztállapot nem azonos a végső branch tesztszámával |
| 2026. november 20. | Nézői kedvencek, manuális lövésszámláló és időalapú labdabirtoklás műszaki megoldásainak áttekintése | `docs/2026-11-20-fejlesztes-es-teszteles.md`; API, web és mobil tesztek dokumentációja | A lövésszámláló kézi adat, nem a góleseményekből generált teljes lövésstatisztika |
| 2026. november 20–22. | Biztonsági, jogosultsági és konzisztenciahibák felkutatása, javítási és tesztjavaslatok | `docs/2026-11-20-projekt-atvizsgalas.md`; külön commitok és tesztfutások | Statikus áttekintés és automatikus teszt nem egyenértékű teljes körű biztonsági audittal |
| 2026. december 2–4. | Szezonális játékoskapcsolatok és migrációs hiba elemzése; a Prisma-migráció helyreállítási lépéseinek támogatása | Neon adatmodell és migrációs állapot ellenőrzése; sikeres `migrate deploy`; Render működésének és az alkalmazás adatainak visszaellenőrzése | Az éles adatbázison végzett lépésekhez mentés és megfelelő jogosultság szükséges |
| 2026. december 4. | Játékosprofil, igazolás, átigazolás és történeti keretmegjelenítés tesztelése, hibakeresés | `Teszt Játékos` (#57), keretbejegyzés #113, szerep `SUBSTITUTE`; javítás `be1ae021`; sikeres GitHub Actions [47368081272](https://github.com/ZViktor11/football-intelligence-platform/actions/runs/47368081272) | Az igazolt történeti keretmegjelenítési próba webes volt; Androidon külön ellenőrzendő |
| 2026. november–december | Szakdolgozati kézirat, ábrák és hivatkozások szerkezeti, nyelvi és szakmai áttekintése | A szerző ellenőrzi a kódhoz és hivatkozásokhoz kapcsolódó állításokat; témavezetői véleményezés | Az MI által javasolt megfogalmazás nem helyettesíti az önálló szakmai hitelesítést |

## 3. Egy részletesen visszakövethető példa: átigazolás utáni keret

**Probléma:** a már egy mérkőzés keretébe felvett játékos átigazolása után a webes keretszerkesztő nem jelenítette meg a korábbi csapatnál, noha a `MatchSquadPlayer`-rekord megmaradt.

**Elemzés:** az aktuális igazolási jogosultság alapján szűrt játékoslista és a történeti mérkőzéskeret két külön fogalom. A mentett keretbejegyzés csapata nem módosulhat attól, hogy a játékos jelenlegi csapata változik.

**Javítás:** a webes `AdminMatchPage.tsx` az éppen jogosult játékosok és a mentett keretbejegyzések egyesített listájából dolgozik. Az elmentett keretnél az eredeti `teamId` irányadó.

**Bizonyítékok:** Git-revízió `be1ae02197fc305992c15bdbaffcd08be3893422`; GitHub Actions siker; éles kézi próba során a játékos szegedi csereszerepe megjelent az átigazolás után is.

**Nyitott kérdés:** a mobilos keretszerkesztő történeti megjelenítését önállóan ellenőrizni / szükség esetén javítani kell.

## 4. Az MI használata a szakdolgozat szövegénél

Az MI segített a fejezetszerkezet, a követelmény–megvalósítás–teszt kapcsolat, a terminológia és a magyar nyelvű fogalmazás átgondolásában. A szakmai állításoknál a projekt aktuális forráskódja, a tesztnaplók, a telepített demonstráció és az elsődleges dokumentáció a mérvadó. Az MI nem lehet hivatkozás nélküli helyettesítő forrása a rendszer tényleges működésének.

## 5. Ellenőrzési elvek

1. **Kódra vonatkozó állítás:** ellenőrzés az adott Git-revízió konkrét fájljában.
2. **Automatikus teszteredmény:** commitazonosító és CI-futás; sikert csak tényleges zöld futásnál állítunk.
3. **Éles működés:** külön kézi UAT és megfigyelt eredmény; a CI nem bizonyítja automatikusan a telepítést.
4. **Biztonság:** külön tesztelendő a bejelentkezés, a szerepkör és az objektumszintű hozzáférés.
5. **Szakdolgozati források:** eredeti webes vagy műszaki dokumentáció és pontos hivatkozás.
6. **Nem igazolt eset:** `NEM FUTTATOTT` / `ELLENŐRIZENDŐ` jelölés, nem sikeresként beállítás.

## 6. Kapcsolódó dokumentumok

- [Fejlesztési és tesztelési napló, 2026-11-20](2026-11-20-fejlesztes-es-teszteles.md)
- [Projektátvizsgálás és javítások](2026-11-20-projekt-atvizsgalas.md)
- [Szezonális játékoskezelési UAT](player-season-admin-uat.md)
- [Összesített UAT-jegyzőkönyv](uat-jegyzokonyv.md)
- [README](../README.md)

## 7. A leadás előtti hitelesítés

A szerző a hivatalos leadás előtt egészítse ki azokat a konkrét MI-eszköz- és beszélgetéshivatkozásokat, amelyeket a kari szabályozás megkövetel, és ellenőrizze, hogy a fenti bejegyzések teljes körűen tükrözik-e a saját munkafolyamatát. A dokumentum nem állítja, hogy minden prompt és modellválasz visszakereshető, sem azt, hogy az MI-használat kizárólag a felsorolt alkalmakra korlátozódott.
