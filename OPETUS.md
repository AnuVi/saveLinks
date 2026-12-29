# Lingid (saveLinks) – õpetus

Brauserist praeguse lehe lingi salvestamine Google Docsi **Lingid**, sealt otsimine, juhuslik lugemine ja korrastamine. Vajalik on **järjehoidja** (bookmarklet) ja **Google Apps Script**. Brauserilaiendit ei ole vaja.

## Sisukord

- [Mis see on?](#mis-see-on)
- [Vajalikud failid](#vajalikud-failid)
- [Lingid-dokumendi struktuur](#lingid-dokumendi-struktuur)
- [Sammud: kuidas endale tööle panna](#sammud-kuidas-endale-tööle-panna)
- [Järjehoidja ja avalehe otseteed](#järjehoidja-ja-avalehe-otseteed)
- [Kasutamine](#kasutamine)
- [Koodi uuendamine](#koodi-uuendamine)
- [Kiirus ja optimeerimine](#kiirus-ja-optimeerimine)
- [Kui midagi ei tööta](#kui-midagi-ei-tööta)
- [Turvalisus ja tundlikud ID-d](#turvalisus-ja-tundlikud-id-d)
- [Kokkuvõte](#kokkuvõte)
- [Muudatuste logi](#muudatuste-logi)

Ingliskeelne ülevaade: [README.md](README.md).

---

## Mis see on?

**Lingid** on väike vorm, mis avaneb järjehoidja klõpsuga. Praeguse lehe URL ja pealkiri lähevad vormile kaasa. Salvestatud lingid hoitakse **ühes Google Docis**, mille pealkirjad on H1 → H2 → H3.

Vormil on neli tabi:

| Tab | Mida teeb |
|-----|-----------|
| **Salvesta** | Vali H1 → H2 → H3 või lisa uus pealkiri. Link läheb valitud koha lõppu. |
| **Loe** | Võtab H1 **Loe** alt ühe juhusliku lingi. |
| **Otsi** | Otsib märksõna H1 **Loe** all olevate URL-ide seest. Kuni 3 tulemust. |
| **Korrasta** | Tõstab lingi ühe pealkirja alt teise. Kustutab tühja H1/H2/H3. |

Otsi ja Loe tabidel saab lingi ka **Kustuta** nupuga Docist eemaldada.

---

## Vajalikud failid

Kõik on kaustas `saveLinks/`:

- **Code.gs** – kogu serveriloogika (vormi avamine, salvestus, otsing, Loe, liigutamine, kustutamine).
- **LinksHub.html** – vormi kasutajaliides. Apps Scriptis peab faili nimi olema täpselt **LinksHub** (ilma `.html` laiendita).
- **saveLinks-bookmarklet.js** – järjehoidja kood (üks pikk `javascript:` rida).

---

## Lingid-dokumendi struktuur

Doc peab kasutama Google Docsi **päris pealkirjastiile**, mitte ainult paksu teksti:

- **Heading 1** – H1 (nt `Loe`, `Raamatud`, `Ostud`)
- **Heading 2** – H2 selle H1 all
- **Heading 3** – H3 selle H2 all
- Lingid ise on tavalised lõigud, igaüks eraldi real, kujul `https://...`

**Loe** ja **Otsi** loevad ainult H1 nimega **Loe** (suur- ja väiketäht ei loe). Kui seda H1-d pole või selle all pole linke, on Loe tühi ja Otsi ei leia vasteid.

Salvestamisel võrreldakse URL-i kogu dokiga. Kui sama link on juba olemas, tuleb oranž teade **„Link on juba olemas!”** ja linki uuesti ei lisata. Võrdlus ignoreerib `www.` ja lõpus olevat kaldkriipsu.

---

## Sammud: kuidas endale tööle panna

### 1. Google Doc

Loo Google Doc nimega näiteks **Lingid** (või kasuta olemasolevat). Jaga ligipääsu ainult iseendale (või kellele soovid).

Lisa vähemalt üks Heading 1, näiteks **Loe**, kui tahad Loe ja Otsi tabisid kasutada.

### 2. Doc ID

Ava Doc brauseris. URL on kujul  
`https://docs.google.com/document/d/XXXXXXXXXX/edit`  
Kopeeri **XXXXXXXXXX** (see on Doc ID). Hoiad seda hiljem **Code.gs**-is (`DOC_IDS.lingid`) ja võid kirjutada ka kohalikku **`.env`** faili (`LINGID_DOC_ID` – mall `.env.example`).

### 3. Google Apps Script

- Mine [script.google.com](https://script.google.com).
- **New project** (Uus projekt). Anna projektile nimi, nt **Lingid**.
- Kustuta vaikne kood ja kopeeri sinna **kogu** faili **Code.gs** sisu.
- **Code.gs** alguses asenda `YOUR_LINGID_DOC_ID` oma Lingid-doki ID-ga (repo mallis päris ID-d ei ole).

### 4. HTML-fail Apps Scriptis

- Vasakul: **+** → **HTML**.
- Nimi: **LinksHub** (täpselt nii; `.html` ära kirjuta).
- Kustuta vaikne sisu ja kopeeri sinna **kogu** faili **LinksHub.html** sisu.
- Salvesta.

Kui HTML-fail puudub või nimi on vale, avaneb järjehoidjast tühi/valge leht või viga.

### 5. Web appi avaldamine

- **Deploy** → **New deployment** → tüübiks **Web app**.
- **Execute as**: Me (sinu konto).
- **Who has access**: Only myself (või Anyone, kui soovid linki jagada).
- **Deploy** → kinnita õigused → kopeeri **Web app URL** (lõpeb `/exec`).

### 6. Järjehoidja

- Ava fail **saveLinks-bookmarklet.js**.
- Asenda **`YOUR_DEPLOY_ID`** oma Web app URLi keskel olev deploy ID-ga (`.../macros/s/SEE_ID/exec`; võib olla ka kohalikus `.env` failis – `LINGID_DEPLOY_ID`).
- Kopeeri **ainult** rida, mis algab `javascript:(function(){` ja lõpeb `})();`. Kommentaaride ridu (`//`) ära kopeeri.
- Brauseris: järjehoidjate riba nähtavaks `Ctrl + Shift + B`.
- Ribal paremklõps → **Lisa leht** (või Add bookmark).
- **Nimi:** nt `Lingid`.
- **Aadress / URL:** kleepi kopeeritud `javascript:...` rida (mitte tavaline `https://...` link).
- Salvesta.

### 7. Esimene proov

Ava suvaline veebileht → klõpsa järjehoidjat **Lingid** → peaks avanema vorm praeguse lehe pealkirja ja URLiga. Salvesta tabis oota, kuni H1 nimekiri laetakse, vali koht ja vajuta **Salvesta link**.

---

## Järjehoidja ja avalehe otseteed

**Salvesta** vajab praeguse lehe URL-i, seega seda käivitatakse järjehoidjaga lehel, mida tahad salvestada.

**Loe** ja **Otsi** töötavad ka ilma järjehoidjata. Need võib panna Brave’i / Chrome’i uue vahelehe otseteeks:

- Loe: `https://script.google.com/macros/s/SINU_DEPLOY_ID/exec?tab=read`
- Otsi: `https://script.google.com/macros/s/SINU_DEPLOY_ID/exec?tab=search`

Asenda `SINU_DEPLOY_ID` oma Web app URLi osaga. Kui avad lihtsalt `.../exec` ilma parameetriteta, avaneb **Salvesta** tab (URL-i pole, salvestada ei saa enne, kui avad vormi järjehoidjaga).

---

## Kasutamine

### Salvesta

1. Ava leht, mida tahad salvestada.
2. Klõpsa järjehoidjat **Lingid**.
3. Oota, kuni kaob **„Laen pealkirju...”**.
4. Vali **H1**. Soovi korral vali ka **H2** ja **H3**.
5. Uue pealkirja jaoks vali **— Uus —** ja kirjuta nimi.
6. Vajuta **Salvesta link**.

Link lisatakse valitud pealkirja jaotise **lõppu**. Kui Docis pole ühtegi H1-d, vali **— Uus —** ja loo esimene H1.

Kui sama URL on juba Docis, on nupp väljas ja näed oranži teadet koos asukohaga (nt `Loe › Artiklid`).

### Loe

Vajuta **Võta juhuslik link**. Avaneb üks link H1 **Loe** alt. **Kustuta** eemaldab selle URL-i Docist (kõik sama URL-i esinemised).

### Otsi

Sisesta märksõna (nt `youtube`, `twitter`, `x`) ja vajuta **Otsi** või Enter.

- Otsitakse **URL-i seest**, ainult H1 **Loe** alt.
- `twitter` leiab nii `twitter.com` kui `x.com`.
- `x` leiab ainult hosti `x.com`.
- Näidatakse kuni **3** tulemust.
- Iga tulemuse juures on **Kustuta**.

Otsinguandmed laaditakse Docist üks kord tabi avamisel; järgmised märksõnad filtreeritakse brauseris.

### Korrasta

**Lingi tõstmine**

1. Vali **praegune asukoht** (H1, vajadusel H2/H3).
2. Vali link nimekirjast.
3. Vali **uus asukoht**.
4. Vajuta **Tõsta link** ja kinnita.

Liigutatakse ainult lõike, kus terve rida on üks URL. Tavalist teksti ega mitut linki ühes lõigus ei liigutata.

**Tühja pealkirja kustutamine**

1. Vajuta **Laadi pealkirjad**.
2. Valitud pealkirja juures **Kontrolli / kustuta**.
3. Kui pealkirja all on veel sisu, seda ei kustutata. Kui pealkiri on tühi, küsitakse kinnitust ja pealkiri eemaldatakse.

---

## Koodi uuendamine

Repo muudatused **ei** lähe ise Google’isse. Pärast `Code.gs` või `LinksHub.html` muutmist:

1. Ava [script.google.com](https://script.google.com) ja **Lingid** projekt.
2. Asenda **Code.gs** sisu repo failiga `saveLinks/Code.gs`.
3. Asenda **LinksHub** sisu repo failiga `saveLinks/LinksHub.html`. Kui Apps Scriptis on veel vana fail **LingidVorm**, nimeta see ümber **LinksHub**-iks või loo uus HTML nimega **LinksHub** ja kustuta vana.
4. **Deploy** → **Manage deployments** → pliiats (Edit) → **Version: New version** → **Deploy**.

Web app URL jääb samaks, järjehoidjat uuendama ei pea. Kui URL muutub (uus deployment), uuenda `base='...'` järjehoidjas.

Kui vorm näitab vana vaadet, tee **Manage deployments → New version**. `Ctrl + F5` üksi ei vaheta Apps Scripti avaldatud versiooni.

---

## Kiirus ja optimeerimine

Aeglus tuleb peamiselt **Google Docsi lugemisest** Google Apps Scriptis, mitte brauserist ega järjehoidjast. Brave’i laiendus ei tee seda päriselt kiiremaks, kui server jääb samaks: vorm avaneb võib-olla kiiremini, aga **„Laen pealkirju...”** ja **Salvestan...** ootavad ikka, kuni Doc on serveris läbi loetud või muudetud.

### Mis võtab aega

| Tegevus | Mida server teeb |
|--------|-------------------|
| **Salvesta** – „Laen pealkirju...” | Loetakse Lingid-doci pealkirjad (H1–H3) ja kontrollitakse, kas praegune URL on juba olemas. |
| **Salvesta link** | Kontrollitakse duplikaati ja kirjutatakse link Docisse. |
| **Otsi** (esimene kord tabis) | Loetakse H1 **Loe** all olevad URL-id (järgmised otsingud filtreeritakse brauseris). |
| **Loe** | Loetakse juhuslik link H1 **Loe** alt. |

Suures dokis võib üks selline läbiminek võtta kümneid sekundeid või kauem, sest iga lõigu lugemine on Google’i serveris eraldi töö.

### Mida kood teeb kiiremaks (`Code.gs`)

Uuem versioon vähendab sama Dociga tehtavaid korduslugemisi:

1. **Üks läbiv lugemine** – doci lastakse ühe lapsmassiivina läbi (`getNumChildren()` + `getChild(i)` kogutakse kord ühte massiivi), mitte iga funktsioon eraldi tsüklit alustades.
2. **Kiirem linkide kontroll** – salvestatud lingid on tavaliselt terve rida ühe URL-iga; duplikaati otsitakse esmalt lõigu lingi ja teksti järgi, mitte iga tähemärgi kaupa.
3. **Cache (~6 h)** – H1–H3 **pealkirjapuu** ja **URL-ide nimekiri** salvestatakse Apps Scripti `CacheService`i. Teine avamine (või järgmine salvestus sama sessiooni jooksul) peaks olema märgatavalt kiirem, kui cache on veel kehtiv.
4. **Värskendamine pärast muudatusi** – pärast lingi salvestamist, liigutamist või kustutamist cache tühjendatakse, et järgmine laadimine ei näitaks vana struktuuri.
5. **Vorm ei lae puud mitu korda** – kui pealkirjad on juba brauseris laetud, ei küsi **Korrasta** tab ega **Laadi pealkirjad** neid serverist uuesti (välja arvatud pärast suurt muudatust).

### Mida oodata

- **Esimene** „Laen pealkirju...” pärast deployd või pärast pikka pausi võib suures dokis ikka võtta aega – Doc tuleb vähemalt korra läbi skaneerida.
- **Teine** avamine lühikese aja jooksul (cache kehtib) peaks olema palju kiirem.
- **Salvestamine** on kiirem, kui duplikaadi kontroll saab vastuse cache’ist; Doc tuleb ikkagi avada, et link sinna kirjutada.
- **Otsi** ja **Loe** ei kasuta veel kõiki neid optimeerimisi täiel määral; neid saab hiljem samade trikkidega kiirendada.

Kui pärast uue `Code.gs` deployd on esimene laadimine endiselt väga pikk, võib järgmine samm olla Docsi lugemine **Advanced Docs Service**’iga (`Docs.Documents.get`) – see nõuab Apps Scriptis teenuse sisselülitamist ja on arendaja-tase samm.

---

## Kui midagi ei tööta

| Märk | Mida kontrollida |
|------|------------------|
| Valge leht järjehoidja järel | HTML-faili nimi on **LinksHub**. Mõlemad failid on salvestatud. Tehtud on **New version**. |
| H1 nimekirjas pole pealkirju | Docis on Heading 1 stiil, mitte ainult paks tekst. `DOC_IDS.lingid` on õige Doc ID. |
| **„Laen pealkirju...”** jääb pikaks | Suur Doc loetakse Apps Scriptis; esimene kord võib võtta kaua. Vaata [Kiirus ja optimeerimine](#kiirus-ja-optimeerimine). Kui teine avamine on ikka aeglane, kontrolli et uus `Code.gs` on deploytud (**New version**). Kui viga tuleb, vaata teadet vormil. |
| Loe / Otsi ei leia midagi | Docis on H1 **Loe** ja selle all on `https://` lingid. |
| Salvesta nupp on väljas | Vorm avati ilma järjehoidjata (URL puudub) või link on juba olemas. |
| Vana tabide komplekt | Apps Scriptis on veel vana HTML, või deploy pole **New version**. |
| Järjehoidja ei tee midagi | Aadressiväljal peab olema kogu `javascript:...` rida, mitte `https://...`. |

---

## Turvalisus ja tundlikud ID-d

### Mis ei ole saladus, mis ikka peab kinni olema

| Väärtus | Kus | Kas GitHubi? |
|--------|-----|----------------|
| **Lingid Doc ID** | `DOC_IDS.lingid` **Apps Scriptis** | Reposis on mall **`YOUR_LINGID_DOC_ID`**; päris ID kohalikult (`.env` → `LINGID_DOC_ID`) või ainult script.google.com |
| **Web App deploy ID** | Järjehoidja URL | Reposis mall **`YOUR_DEPLOY_ID`**; päris väärtus `.env` (`LINGID_DEPLOY_ID`, fail gitignore’is) |
| **Lingid-doki sisu** | Google Docs | Jagamine **ainult sulle** (või väikele ringile). Ära „Anyone with the link”, kui sisu on isiklik. |

**Doc ID** on dokumendi tunnus URL-is. Keegi, kes teab ID, saab proovida doci avada – kas õnnestub, sõltub **Doc jagamisest**, mitte ID peitmisest. Privaatne doc jääb kinni ka siis, kui ID oleks kuskil näha. Siiski **ära lisa päris Doc ID-d avalikku repot**: see on hea komme ja aitab, kui jagamine kunagi laiemaks läheb.

**Deploy ID** on osa Web App URL-ist. URLi teades saab keegi vormi **proovida** avada; tegelik kaitse on **Execute as: Me** ja **Who has access: Only myself**.

### Üldine

- Andmed (lehe URL ja pealkiri) lähevad sinu brauserist **Google Apps Scripti** ja salvestuvad **sinu** Lingid-dokki.
- Web app käivitub sinu Google-kontol. Ligipääsu kontrollid on Doc’i ja Web appi seadetest.
- Järjehoidja töötab ainult siis, kui sa ise seda klõpsad.
- Kui **Who has access** on **Only myself**, saab vormi avada ainult sisselogitud sinu konto. **Anyone** korral võib vormi avada igaüks, kes teab URLi.

**Teine arvuti:** ära jaga `.env` faili avalikult. Logi samasse Google kontosse, võta Doc ID doki URL-ist ja deploy ID **Deploy → Manage deployments** lehelt (või hoia mõlemas kohas paroolihalduri märkuses).

---

## Kokkuvõte

- **Mis:** Praeguse lehe lingi salvestamine, otsimine, juhuslik lugemine ja korrastamine Google Docis **Lingid**.
- **Kuhu:** `Code.gs` ja HTML **LinksHub** → script.google.com; järjehoidja kood → brauseri järjehoidja aadress.
- **Pärast muudatust:** kopeeri mõlemad failid Apps Scripti ja tee **Deploy → Manage deployments → New version**.

---

## Muudatuste logi

| Kpv | Muudatus |
|-----|----------|
| 2025-12-29 | **Turvalisus:** `Code.gs` repo mallis `YOUR_LINGID_DOC_ID`; OPETUS/README – Doc ID, Deploy ID, GitHub ja teine arvuti. `.env.example` + `LINGID_DOC_ID`. |
| 2025-12-29 | Git: `.gitignore` – `.env`, `build-bookmarklet.ps1`, `.local.js`; järjehoidja mall `YOUR_DEPLOY_ID`. |
| 2025-12-29 | **Parandus:** `getBodyChildren_` ei kasuta enam olematut `body.getChildren()` (Otsi/Loe/Salvesta andsid `TypeError`). Lapsed kogutakse `getNumChildren()` + `getChild(i)` tsükliga ühte massiivi. |
| 2025-12-29 | Lisatud ingliskeelne **README.md** (põhineb OPETUS.md-l). Mõlemasse faili lisatud muudatuste logi. |
| 2025-12-29 | **Kiirus:** `Code.gs` — üks lapsmassiivi läbimine, kiirem duplikaadikontroll, `CacheService` pealkirjapuule ja URL-indeksile (~6 h), cache tühjendamine salvestamisel/liigutamisel/kustutamisel; **LinksHub.html** — laetud puu taaskasutus Korrasta / Laadi pealkirjad; **OPETUS.md** — peatükk „Kiirus ja optimeerimine”. |
| 2025-12-29 | Vormi HTML nimi **LinksHub** (Apps Scriptis fail **LinksHub**; vana **LingidVorm** / **LingidHub** asendatud dokumentatsioonis). |
