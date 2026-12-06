# UAT-jegyzőkönyv – Football Intelligence Platform

**Állapot:** összesített, részben visszamenőleg dokumentált elfogadási tesztek  
**Összeállítás:** 2026-12-06  
**Alkalmazás:** https://football-intelligence-platform-apps.vercel.app/  
**API:** https://football-intelligence-platform-hk02.onrender.com/  
**Fejlesztési ág:** `architecture-rebuild`

> Az itt szereplő **SIKERES – KÉZI** esetek korábbi, a fejlesztővel közösen dokumentált tényleges próbákon alapulnak. Az **AUTOMATIZÁLT** eredményeket külön jelöljük. Az **ELLENŐRIZENDŐ** tételeket nem tekintjük sikeres elfogadási tesztnek. A kézi próbáknál nem minden esethez készült önálló, időbélyegzett képernyőkép; ezt a bizonyítékmezőben jelezzük.

## 1. Módszer és állapotok

- **SIKERES – KÉZI:** a jelzett műveletet a telepített alkalmazásban megpróbálták, a megfigyelt eredményt visszaigazolták.
- **SIKERES – AUTOMATIZÁLT:** az adott viselkedésre létezik kapcsolódó teszt vagy zöld CI; ez nem jelent önálló kézi UAT-t.
- **ELLENŐRIZENDŐ:** nincs elegendő közvetlen bizonyíték; szerepelhet tervként.
- **ISMERT ELTÉRÉS:** a várt működés és a jelenlegi implementáció egy része eltér.

A tesztek nem helyettesítik a terheléses vagy penetrációs tesztet. Az éles demonstrációs adatbázison kerülendő a már bemutatott történeti rekordok destruktív módosítása.

## 2. Végrehajtott, bizonyított kézi próbák

### UAT-001 – Felhasználói regisztráció
- **Előfeltétel:** nyilvános webes regisztráció és elérhető API.
- **Lépések:** három külön demo felhasználó regisztrálása az `/auth/register` végponton keresztül.
- **Elvárt:** egyedi fiókok létrejönnek.
- **Megfigyelt:** a PowerShell-regisztrációk sikeresek voltak, a fejlesztő mindhárom sikerességét visszaigazolta.
- **Eredmény:** **SIKERES – KÉZI**.
- **Korlát:** a fiókok későbbi belépését és az adminszerepek kiosztását ez önmagában nem bizonyítja.

### UAT-002 – Játékosprofil létrehozása
- **Előfeltétel:** megfelelő adminisztrátori jogosultság; `/admin/players`.
- **Lépések:** új, csapattól független játékos létrehozása.
- **Elvárt:** profil megjelenik az adminisztrációban.
- **Megfigyelt:** `Teszt Játékos`, játékosazonosító **57**, létrejött.
- **Eredmény:** **SIKERES – KÉZI**, 2026-12-04.

### UAT-003 – Szezonális igazolás létrehozása
- **Lépések:** játékos #57 hozzárendelése a Demo Szeged FC-hez, 2026/27-es szezon, kezdete 2026-07-01.
- **Elvárt:** külön csapattagsági rekord és látható előzmény.
- **Megfigyelt:** a tagság megjelent.
- **Eredmény:** **SIKERES – KÉZI**, 2026-12-04.

### UAT-004 – Játékos mérkőzéskeretbe helyezése
- **Lépések:** játékos #57 felvétele a Demo Szeged FC – Demo Kecskemét FC mérkőzés (#3) keretébe `SUBSTITUTE` szereppel; oldal frissítése.
- **Elvárt:** a kerettagság és szerepkör megmarad.
- **Megfigyelt:** bejegyzés **#113**, játékos **#57**, csapat **#1**, mérkőzés **#3**, szerep **SUBSTITUTE**.
- **Eredmény:** **SIKERES – KÉZI**, 2026-12-04.

### UAT-005 – Igazolás lezárása és átigazolás
- **Lépések:** Demo Szeged FC-igazolás lezárása 2026-12-04-én; új tagság létrehozása Demo Budapest FC-hez 2026-12-05-től.
- **Elvárt:** két nem átfedő időintervallum, változatlan játékosazonosító.
- **Megfigyelt:** mindkét időszak szerepelt az adminisztrációban.
- **Eredmény:** **SIKERES – KÉZI**, 2026-12-04.

### UAT-006 – Korábbi mérkőzéskeret láthatósága átigazolás után, web
- **Lépések:** visszalépés a korábbi szegedi mérkőzés szerkesztőjébe a játékos átigazolása után.
- **Elvárt:** a játékos a korábbi csapatnál, korábbi szereppel jelenik meg.
- **Megfigyelt:** először a webes felület kihagyta az elmentett játékost. A `be1ae021` javítás után ismét megjelent, a szerepkör **Substitute** volt.
- **Eredmény:** **SIKERES – KÉZI a javítás után**; előtte reprodukált megjelenítési hiba.
- **Bizonyíték:** [javító commit](https://github.com/ZViktor11/football-intelligence-platform/commit/be1ae02197fc305992c15bdbaffcd08be3893422), [CI](https://github.com/ZViktor11/football-intelligence-platform/actions/runs/47368081272).
- **Megjegyzés:** a megtartott `MatchSquadPlayer`-rekord történeti adat; a jelenlegi igazolás nem írhatja át.

### UAT-007 – Nyilvános mérkőzések újra elérhetők migrációjavítás után
- **Lépések:** migráció állapotának ellenőrzése és helyreállítása, alkalmazás újbóli elérése.
- **Elvárt:** a backend elindul, a weboldal ismét mérkőzéseket tölt be.
- **Megfigyelt:** a Neon `PlayerTeamMembership` táblában 56 történeti tagság megvolt; a javítás után a Render telepítés elindult, a mérkőzések betöltődtek.
- **Eredmény:** **SIKERES – KÉZI/ÜZEMELTETÉSI ELLENŐRZÉS**, 2026-12-04.
- **Korlát:** ez nem teljes terheléses vagy adatbázis-visszaállítási teszt.

## 3. Korábbi, dokumentált próbák és automatikus ellenőrzések

- **2026-11-20:** nézői kedvencek, kézi lövésszámláló, időalapú labdabirtoklás: technikai és részleges manuális ellenőrzési leírás a [fejlesztési naplóban](2026-11-20-fejlesztes-es-teszteles.md).
- **2026-11-20–22:** biztonsági jogosultságok, korábbi események átértékelése, második sárga, párhuzamos kérés, tabella és CI: [projektátvizsgálás és utókövetés](2026-11-20-projekt-atvizsgalas.md).
- **2026-12-04:** [szezonális játékoskezelési UAT-terv](player-season-admin-uat.md); a korábbi állítás, miszerint nem volt éles teszt, **a fenti UAT-002–007 kézi próbákra már nem érvényes**.
- **2026-12-04:** `be1ae021` commit [GitHub Actions futása](https://github.com/ZViktor11/football-intelligence-platform/actions/runs/47368081272) sikeres. A CI backend-, adatbázisos, webes és mobil ellenőrzése nem helyettesíti a fizikai telefonon végzett UAT-t.

## 4. Még ellenőrizendő elfogadási esetek

| Azonosító | Teszt | Elvárt működés | Állapot |
| --- | --- | --- | --- |
| UAT-008 | Viewer, MATCH_ADMIN, COMPETITION_ADMIN belépés | Három fiók a megfelelő menüket és jogosultságokat kapja | **ELLENŐRIZENDŐ** – fiókregisztráció igen, szerepkiosztás / tényleges belépés nem dokumentált |
| UAT-009 | Tiltott admin URL közvetlen megnyitása | Objektumszintű 403, szerkesztés nélkül | **ELLENŐRIZENDŐ** kézzel; külön automatikus jogosultsági tesztek léteznek |
| UAT-010 | Átfedő szezonális igazolás | Az API elutasítja | **ELLENŐRIZENDŐ** kézzel; szerveroldali kódban ellenőrzés van |
| UAT-011 | Mérkőzésdátumon kívüli keretbe helyezés | Az API elutasítja | **ELLENŐRIZENDŐ** kézzel; szerveroldali ellenőrzés van |
| UAT-012 | Állapotváltások teljes webes sora | SCHEDULED → PRE_MATCH → LIVE → HALF_TIME → LIVE → FINISHED | **KORÁBBAN DOKUMENTÁLT**, külön friss kézi jegyzőkönyv ajánlott |
| UAT-013 | Gól, öngól, lap, csere és eredmény | Konzisztens idővonal és eredmény | **KORÁBBAN DOKUMENTÁLT**, friss kézi bizonyíték ajánlott |
| UAT-014 | Labdabirtoklás Pause, félidő, meccsvég | Időmérés helyes lezárása, szünet kezelése | **ELLENŐRIZENDŐ** friss éles próbával |
| UAT-015 | Kaput eltalált lövések | Kézi +/- számláló; 0 alá nem csökken | **ELLENŐRIZENDŐ** friss éles próbával |
| UAT-016 | Regisztrált néző kedvencei | Saját kedvencek, másik felhasználótól elkülönítve | **ELLENŐRIZENDŐ** friss éles próbával |
| UAT-017 | Android alapvető eseménykezelés | Mobil kliens ugyanazt az API-t használja; adatok weben is láthatók | **KORÁBBAN DOKUMENTÁLT**, konkrét APK/build ellenőrzendő |
| UAT-018 | Android történeti keret átigazolás után | Mentett keret a korábbi csapatnál is megjelenik | **ISMERT ELTÉRÉS / JAVÍTANDÓ** |
| UAT-019 | Lejárt token, hálózati hiba | Értelmes hibajelzés, biztonságos visszalépés | **ELLENŐRIZENDŐ** |
| UAT-020 | Végső `main` build és telepítés | Main és éles demo megfelelő, egyező kiadás | **ELLENŐRIZENDŐ** a merge után |

## 5. Kockázatok és korlátok

1. A több szerepkörű tanári fiókok jogosultságkiosztását a sikeres regisztráció nem bizonyítja.
2. Az Android-felületen a mentett történeti keret és az aktuális jogosultsági lista egyesítésére még nincs ugyanaz a webes megoldás; mobil UAT szükséges.
3. A nyilvános webadatok időszakos REST-lekérdezéssel frissülnek, nem WebSocketen.
4. A lövésszámláló adminisztratív kézi adat, nem minden góleseménnyel automatikusan szinkronizált számláló.
5. A labdabirtoklás adminisztrátor által jelzett időmérés, nem szenzoros adat.
6. Az automatizált tesztek és CI nem igazolják az összes felhasználói folyamat hibamentességét.

## 6. Végső leadási ellenőrzőlista

- [ ] Tanári szerepkörök tényleges kiosztásának és belépésének igazolása.
- [ ] Éles webes alapfolyamatok újrapróbálása a végső kiadáson.
- [ ] Android `MatchSquadEditor` történeti megjelenítés rendezése és eszközpróba.
- [ ] A `main` ágra történő összevonás utáni zöld CI-link rögzítése.
- [ ] Képernyőképek vagy naplófájlok becsatolása a releváns UAT-khez.
- [ ] A dolgozat tesztelési fejezetének összehangolása a ténylegesen igazolt eredményekkel.

**Kapcsolódó dokumentumok:** [README](../README.md), [AI-napló](ai-log.md), [részletes játékos UAT](player-season-admin-uat.md).
