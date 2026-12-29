# Lingid (saveLinks)

Save the current page’s link from your browser into a Google Doc named **Lingid**, then search, pick a random read, or reorganize entries. You need a **bookmarklet** and **Google Apps Script**; no browser extension is required.

Estonian step-by-step guide: [OPETUS.md](OPETUS.md).

## Contents

- [What it is](#what-it-is)
- [Files](#files)
- [Document structure](#document-structure)
- [Setup](#setup)
- [Bookmarklet and homepage shortcuts](#bookmarklet-and-homepage-shortcuts)
- [Usage](#usage)
- [Updating the code](#updating-the-code)
- [Performance](#performance)
- [Troubleshooting](#troubleshooting)
- [Security](#security)
- [Summary](#summary)
- [Changelog](#changelog)

---

## What it is?

**Lingid** is a small form opened from a bookmarklet click. The current page URL and title are passed into the form. Saved links live in **one Google Doc** organized with headings H1 → H2 → H3.

The form has four tabs:

| Tab | What it does |
|-----|----------------|
| **Salvesta** (Save) | Pick H1 → H2 → H3 or add a new heading. The link is appended under that section. |
| **Loe** (Read) | Picks one random link under H1 **Loe**. |
| **Otsi** (Search) | Searches keywords inside URLs under H1 **Loe**. Up to 3 results. |
| **Korrasta** (Organize) | Moves a link to another heading. Deletes empty H1/H2/H3. |

On **Otsi** and **Loe** you can also **Kustuta** (delete) a URL from the Doc.

---

## Files

Everything is in the `saveLinks/` folder:

- **Code.gs** – server logic (form, save, search, random read, move, delete).
- **LinksHub.html** – UI. In Apps Script the file must be named exactly **LinksHub** (no `.html` suffix).
- **saveLinks-bookmarklet.js** – bookmarklet code (one long `javascript:` line).

---

## Document structure

The Doc must use real Google Docs **heading styles**, not only bold text:

- **Heading 1** – H1 (e.g. `Loe`, `Books`, `Shopping`)
- **Heading 2** – H2 under that H1
- **Heading 3** – H3 under that H2
- Links are normal paragraphs, one per line, like `https://...`

**Loe** and **Otsi** only use links under an H1 named **Loe** (case-insensitive). If that H1 is missing or has no links, **Loe** is empty and **Otsi** finds nothing.

On save, the full Doc is checked for duplicates. If the same URL already exists, you get an orange **“Link on juba olemas!”** message and nothing is added. Comparison ignores `www.` and a trailing slash.

---

## Setup

### 1. Google Doc

Create a Google Doc (e.g. **Lingid**) and share it only with yourself (or whoever should use it).

Add at least one Heading 1, e.g. **Loe**, if you want **Loe** and **Otsi**.

### 2. Doc ID

Open the Doc in the browser. The URL looks like  
`https://docs.google.com/document/d/XXXXXXXXXX/edit`  
Copy **XXXXXXXXXX** (the Doc ID).

### 3. Google Apps Script

- Go to [script.google.com](https://script.google.com).
- **New project**. Name it e.g. **Lingid**.
- Replace the default code with the full **Code.gs** from this repo.
- At the top of **Code.gs**, set `DOC_IDS.lingid` to your Doc ID.

### 4. HTML file in Apps Script

- Left sidebar: **+** → **HTML**.
- Name: **LinksHub** (exactly; do not type `.html`).
- Replace the default content with **LinksHub.html** from this repo.
- Save.

If the HTML file is missing or misnamed, the bookmarklet opens a blank page or an error.

### 5. Publish the web app

- **Deploy** → **New deployment** → type **Web app**.
- **Execute as**: Me (your account).
- **Who has access**: Only myself (or Anyone if you want to share the URL).
- **Deploy** → grant permissions → copy the **Web app URL** (ends with `/exec`).

### 6. Bookmarklet

- Open **saveLinks-bookmarklet.js**.
- Replace the URL inside `base='...'` with your web app URL (inside quotes, no extra spaces).
- Copy **only** the line that starts with `javascript:(function(){` and ends with `})();`. Do not copy `//` comment lines.
- In the browser: show the bookmarks bar (`Ctrl + Shift + B`).
- Right-click the bar → add a bookmark.
- **Name:** e.g. `Lingid`.
- **URL:** paste the `javascript:...` line (not a normal `https://...` link).
- Save.

### 7. First try

Open any web page → click the **Lingid** bookmark → the form should open with that page’s title and URL. On the Save tab, wait for the H1 list to load, pick a location, and click **Salvesta link**.

---

## Bookmarklet and homepage shortcuts

**Save** needs the current page URL, so run it via the bookmarklet on the page you want to save.

**Loe** and **Otsi** work without the bookmarklet. You can add Brave / Chrome new-tab shortcuts:

- Read: `https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec?tab=read`
- Search: `https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec?tab=search`

Replace `YOUR_DEPLOY_ID` with the middle part of your web app URL. Opening `.../exec` with no params opens the **Save** tab (no URL until you use the bookmarklet).

---

## Usage

### Save

1. Open the page to save.
2. Click the **Lingid** bookmarklet.
3. Wait until **“Laen pealkirju...”** finishes.
4. Choose **H1**, optionally **H2** and **H3**.
5. For a new heading, choose **— Uus —** and type a name.
6. Click **Salvesta link**.

The link is added at the **end** of the chosen section. If there is no H1 yet, use **— Uus —** to create one.

If the URL already exists, the button is disabled and you see an orange message with location (e.g. `Loe › Articles`).

### Read

Click **Võta juhuslik link**. One link under H1 **Loe** is shown. **Kustuta** removes that URL from the Doc (all occurrences).

### Search

Enter a keyword (e.g. `youtube`, `twitter`, `x`) and click **Otsi** or press Enter.

- Matches are searched **inside the URL**, only under H1 **Loe**.
- `twitter` matches both `twitter.com` and `x.com`.
- `x` matches host `x.com` only.
- Up to **3** results.
- Each result has **Kustuta**.

Search data is loaded from the Doc once when you open the tab; further keywords are filtered in the browser.

### Organize

**Move a link**

1. Pick **current location** (H1, optionally H2/H3).
2. Pick a link from the list.
3. Pick **new location**.
4. Click **Tõsta link** and confirm.

Only paragraphs where the whole line is a single URL are moved—not mixed text or multiple links in one paragraph.

**Delete empty heading**

1. Click **Laadi pealkirjad**.
2. Use **Kontrolli / kustuta** on a heading.
3. If the section still has content, it is not deleted. If empty, confirm and the heading is removed.

---

## Updating the code

Repo changes do **not** sync to Google automatically. After editing `Code.gs` or `LinksHub.html`:

1. Open [script.google.com](https://script.google.com) and your **Lingid** project.
2. Replace **Code.gs** with `saveLinks/Code.gs`.
3. Replace **LinksHub** with `saveLinks/LinksHub.html`. If an old file **LingidVorm** remains, rename it to **LinksHub** or create **LinksHub** and remove the old one.
4. **Deploy** → **Manage deployments** → pencil (Edit) → **Version: New version** → **Deploy**.

The web app URL usually stays the same; you do not need to update the bookmarklet unless the URL changes. **Ctrl + F5** alone does not switch the deployed Apps Script version—you need **New version**.

---

## Performance

Slowness mostly comes from **reading Google Docs** in Apps Script, not from the browser or bookmarklet. A browser extension does not fix that if the server is unchanged: the form may open faster, but **“Laen pealkirju...”** and **“Salvestan...”** still wait for the Doc on Google’s servers.

### What takes time

| Action | What the server does |
|--------|----------------------|
| **Save** – “Laen pealkirju...” | Reads H1–H3 headings and checks if the current URL already exists. |
| **Save link** | Duplicate check and writes the link into the Doc. |
| **Search** (first time in tab) | Loads URLs under H1 **Loe** (later searches run in the browser). |
| **Read** | Picks one random link under H1 **Loe**. |

Large Docs can take tens of seconds or more per pass because each paragraph read is work on Google’s side.

### What the code does to speed things up (`Code.gs`)

Recent versions reduce repeated reads of the same Doc:

1. **Single pass** – collect child elements once into a local array (`getNumChildren()` + `getChild(i)`), then walk that array instead of re-looping the body for every step. (`Body` has no `getChildren()` in DocumentApp.)
2. **Faster link checks** – saved links are usually one URL per paragraph; duplicates are checked from paragraph link/text first, not character by character.
3. **Cache (~6 h)** – H1–H3 **heading tree** and **URL index** are stored in Apps Script `CacheService`. A second open (or the next save in the same window) should be much faster while the cache is valid.
4. **Invalidate after edits** – after save, move, or delete, the cache is cleared so the next load is not stale.
5. **UI reuse** – if headings are already loaded in the browser, **Korrasta** and **Laadi pealkirjad** do not fetch the tree again unless forced after a big change.

### What to expect

- The **first** “Laen pealkirju...” after deploy or a long idle period may still be slow on a large Doc—the Doc must be scanned at least once.
- A **second** open soon after should be much faster with a warm cache.
- **Saving** is faster when duplicate detection hits the cache; the Doc must still be opened to write the link.
- **Search** and **Read** do not yet use every optimization; they can be improved later the same way.

If the first load is still very slow after deploying the new **Code.gs**, a next step is reading the Doc via the **Advanced Docs Service** (`Docs.Documents.get`), which must be enabled in Apps Script.

---

## Troubleshooting

| Symptom | What to check |
|---------|----------------|
| Blank page after bookmarklet | HTML file is named **LinksHub**. Both files saved. **New version** deployed. |
| No headings in H1 list | Doc uses Heading 1 style, not only bold text. `DOC_IDS.lingid` is correct. |
| **“Laen pealkirju...”** stays long | Large Doc on first read; see [Performance](#performance). If the second open is still slow, deploy new **Code.gs** (**New version**). Check any error message on the form. |
| **Loe** / **Otsi** find nothing | Doc has H1 **Loe** with `https://` links underneath. |
| Save button disabled | Form opened without bookmarklet (no URL) or link already exists. |
| Old tab set | Old HTML still in Apps Script, or deploy without **New version**. |
| Bookmarklet does nothing | Bookmark URL must be the full `javascript:...` line, not `https://...`. |

---

## Security

- Page URL and title go from your browser to **your** Google Apps Script and into **your** Lingid Doc.
- The web app runs as your Google account. Access is controlled by Doc sharing and web app “Who has access”.
- The bookmarklet runs only when you click it.
- **Only myself** limits the form to your logged-in account. **Anyone** lets anyone who knows the URL open it.

---

## Summary

- **What:** Save, search, random read, and organize links in a Google Doc **Lingid**.
- **Where:** `Code.gs` and **LinksHub** → script.google.com; bookmarklet → browser bookmark URL.
- **After changes:** copy both files to Apps Script and **Deploy → Manage deployments → New version**.

---

## Changelog

| Date | Changes |
|------|---------|
| 2025-12-29 | **Fix:** `getBodyChildren_` no longer calls non-existent `body.getChildren()` (Search/Save/Read showed `TypeError`). Children are built with `getNumChildren()` + `getChild(i)` into one array. |
| 2025-12-29 | English **README.md** added (based on OPETUS.md). Changelog sections added to README and OPETUS. |
| 2025-12-29 | **Performance:** `Code.gs` — single child-array pass, faster duplicate detection, `CacheService` for heading tree and URL index (~6 h TTL), cache invalidation on save/move/delete; **LinksHub.html** — reuse loaded heading tree on Organize / load headings; **OPETUS.md** — section “Kiirus ja optimeerimine”. |
| 2025-12-29 | UI HTML renamed to **LinksHub** (Apps Script file name **LinksHub**; replaces **LingidVorm** / **LingidHub** in docs). |