# UAT-jegyzőkönyv – Android és webes elfogadási tesztek

**Dátum:** 2026. december 10.  
**Projekt:** Football Intelligence Platform  
**Vizsgált környezet:** kiadott Android APK (Expo/EAS; fizikai Android készülék) és telepített webalkalmazás (Vercel) a Render API használatával.  
**Eljárás:** a hallgató kézzel hajtotta végre a teszteket, és a tapasztalt eredményeket a tesztpárbeszédben jelentette. Az eredményeket e jegyzőkönyv a közölt megfigyelések szerint rögzíti. Nem automatikus tesztek; nem teljes körű biztonsági audit.

## 1. Mobilos, szerepkörhöz kötött adminfelület

- Regisztrált néző: a mérkőzésadminisztrációs vezérlők nem láthatók – **sikeres**.
- MATCH_ADMIN: a saját mérkőzésen adminisztrációs beviteli mezők megjelennek; idegen mérkőzés módosítása elutasított – **sikeres**.
- COMPETITION_ADMIN: saját verseny mérkőzésének módosítása sikeres, másik versenyé elutasított – **sikeres**.
- Első APK-n az adminvezérlők a nem jogosult mérkőzésen is láthatók voltak – **hiba, javítva és újratesztelve**: jogosulatlan mérkőzésen már nem jelennek meg.
- A tényleges API-elutasítás HTTP-státuszkódját nem rögzítettük, ezért a szerveroldali védelmet az elutasított felhasználói műveletek és a meglévő kód alapján lehet megítélni, nem külön HTTP-teszttel.

## 2. Android – MATCH_ADMIN funkcionális UAT

### 1. teszt – Keretkezelés (3/3 sikeres)
- PRE_MATCH állapot elérhető.
- STARTER játékos hozzáadása sikeres.
- SUBSTITUTE játékos hozzáadása sikeres.

### 2. teszt – Mérkőzésindítás és gól (4/4 sikeres)
- PRE_MATCH → LIVE állapotváltás.
- Gól rögzítése.
- Eredmény automatikus frissítése.
- Esemény megjelenése az Events fülön.

### 3. teszt – Lapok és csere (5/5 sikeres)
- Sárga lap rögzítése és megjelenése.
- Közvetlen piros lap rögzítése és megjelenése.
- Játékoscsere rögzítése.
- Csere megjelenése az Events fülön.
- Beállt játékos kiválasztható későbbi eseményhez.

### 4. teszt – Öngól és második sárga (1 sikeres, 3 hibás, 2 nem tesztelt az eredeti APK-val)
- **Hiba:** nem volt elérhető az öngól rögzítésének opciója.
- **Nem tesztelt:** az ellenfél eredményének automatikus növekedése öngólkor.
- **Hiba/UX-eltérés:** a második sárga lap utáni kiállítás az Events nézeten nem a felhasználó által elvárt, egyértelmű sárga → piros jelöléssel jelent meg. A kiállítás egyébként látható volt az eseményeknél és a statisztikában.
- **Sikeres:** a kiállított játékos később már nem választható.
- **Hiba/nem végrehajtható:** a tesztöngól törlése, mert öngólt létrehozni nem lehetett.
- **Nem tesztelt:** öngól törlése utáni eredmény-helyreállítás.

### 5. teszt – Statisztika és félidő (5/5 sikeres)
- Gólok/lapok helyes megjelenése.
- Kaput eltaláló lövések módosítása.
- Labdabirtoklás kezelése.
- LIVE → HALF_TIME.
- HALF_TIME → LIVE.

### 6. teszt – Törlés és lezárás (5/5 sikeres)
- Tesztgól törlése.
- Eredmény automatikus helyreállítása.
- Tesztlap törlése és statisztika frissítése.
- LIVE → FINISHED.
- Lezárt mérkőzés további szerkesztésének tiltása.

### Javítás utáni mobilos újratesztelés (5 sikeres, 1 megjelenítési eltérés)
- Új APK telepítése sikeres.
- Öngól választási opció megjelenik.
- Öngól rögzíthető.
- Az ellenfél eredménye eggyel nő.
- Öngól törlése után az eredmény helyreáll.
- **Nyitott, nem blokkoló UI-igény:** második sárga lap után az Events fülön jelenjen meg a kifejezett **🟨 → 🟥** vizuális jelölés. Az előző javítás utáni megjelenítést a hallgató továbbra sem találta megfelelőnek; a működési szabályok és a kiállítás érvényesülnek. Későbbi fejlesztési lehetőség, nem kerül bele a jelenlegi kiadásba.

**Releváns javító commitok:** mobilos jogosultsági megjelenítés `a47cbacf`; öngól opció `ca796db0`; második sárga megjelenítési kísérlet `ec73264a`. Az utolsó két commit CI-futtatása sikeres volt: https://github.com/ZViktor11/football-intelligence-platform/actions/runs/48559788639

## 3. Web – COMPETITION_ADMIN funkcionális UAT

### 7. teszt – Játékosprofil (5/5 sikeres)
- COMPETITION_ADMIN bejelentkezés.
- Competition administration elérhető.
- Player management elérhető.
- Új játékos létrehozása csapathoz rendelés nélkül.
- A létrehozott játékos megjelenik.

### 8. teszt – Tagság és ütközéskezelés (4/4 sikeres)
- Játékos csapathoz és szezonhoz rendelése.
- Hozzárendelés megjelenik.
- Átfedő időszakú igazolás elutasítva.
- Korábbi igazolás változatlan.

### 9. teszt – Átigazolás és történetiség (5/5 sikeres)
- Első tagság lezárható.
- Későbbi második tagság létrehozható.
- Mindkét tagság megmarad.
- Dátumok és csapatok megfelelőek.
- Korábbi mérkőzés játékosadatai megmaradnak.

### 10. teszt – Időszak és versenyhez kötött jogosultságok (5/5 sikeres)
- Az első csapat korábbi, megfelelő időszakú mérkőzésén a játékos választható.
- Az új csapat megfelelő időszakú mérkőzésén választható.
- Átigazolás után az előző csapat keretébe nem választható.
- Másik bajnoksághoz tartozó csapathoz való jogosulatlan igazolási kísérlet elutasítva.
- Az elutasított kísérlet az adatokat nem módosítja.

### Kiegészítő webes jogosultsági UAT – MATCH_ADMIN (3/3 sikeres)

A hallgató a 10. számozott tesztkör után külön ellenőrizte a webes MATCH_ADMIN jogosultságát:

- Saját, hozzárendelt tesztmérkőzés adminisztrációs felülete elérhető – **sikeres**.
- Nem hozzárendelt tesztmérkőzés adminisztrációs URL-je közvetlen navigációval sem enged szerkesztést – **sikeres**.
- A `System administration` menüpont a MATCH_ADMIN számára nem látható – **sikeres**.

A kézi megfigyelés alapján a hozzáférés elutasítása megfelelő; a szerver HTTP 403-válaszának külön, hálózati szintű rögzítése nem történt meg.

## 4. Összegzés és korlátok

**Az elvégzett 10 számozott funkcionális tesztkör és a javítás utáni ismételt mobilos próba alapján a fő bemutatott funkciók használhatók.** Az Android hat első tesztkörében összesen 28 ellenőrzésből 23 sikeres, 3 hibás, 2 nem tesztelt volt; a javítás után 5 sikeres ellenőrzés és 1 nyitott megjelenítési eltérés szerepelt. A webes 7–10. tesztkör mind a 19 ellenőrzése sikeres. A külön végrehajtott MATCH_ADMIN közvetlen URL-es szerepköri teszt további 3/3 sikeres ellenőrzést adott (összesen 22 sikeres webes ellenőrzés).

Az eredeti hibák közül az öngól funkcióját újratesztelték és sikeresnek jelentették, a második sárga lap kívánt, külön sárga → piros grafikus jelölése **továbbra is nyitott, nem blokkoló fejlesztési igény**.

Ez az összegzés **nem állítja**, hogy az eredeti `docs/player-season-admin-uat.md` összes tételét minden részletében ellenőrizték. Különösen a SYSTEM_ADMIN szerepkör felületi tesztje, valamennyi historikus squad-nézet és a telepített API pontos commit-azonosítója nem került külön dokumentálásra. A tesztfiókok jelszavai szándékosan nem szerepelnek a nyilvános repositoryban.

**Kiadási döntés:** a hallgató a nem blokkoló második-sárga-jelölési eltérés javítását elhalasztotta, és a dokumentáció/leadás előkészítését kérte. A `main` ágra történő összevonás ettől független, külön művelet.
