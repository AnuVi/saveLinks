/**
 * Lingid – salvesta link, otsi ja juhuslik Loe (LinksHub.html Apps Scriptis).
 * Lingid – save a link, search, and pick a random Read link (LinksHub.html in Apps Script).
 */
var DOC_IDS = {
  // Asenda Apps Scriptis oma Lingid-doki ID-ga (repo mall: YOUR_LINGID_DOC_ID). Ära committi päris ID-d.
  'lingid': 'YOUR_LINGID_DOC_ID'
};
var RANDOM_H1 = 'Loe';
var TREE_CACHE_PREFIX = 'saveLinksTree_v3_';
var INDEX_CACHE_PREFIX = 'saveLinksIndex_v3_';
var CACHE_TTL_SEC = 21600;
var CACHE_MAX_CHARS = 90000;

// Avab LinksHub vormi; URL, pealkiri ja tab tulevad järjehoidjast või otseteest.
// Opens the LinksHub form; URL, title and tab come from the bookmarklet or shortcut.
function doGet(e) {
  e = e || {};
  var params = e.parameter || {};
  var url = trimUrlInput_((params.url || '').toString());
  var title = (params.title || '').toString();
  var tab = (params.tab || '').toString();
  var t = HtmlService.createTemplateFromFile('LinksHub');
  t.initialUrl = url;
  t.initialTitle = title;
  t.initialTab = tab;
  t.headingTree = [];
  t.existingLink = { found: false, location: '' };
  return t.evaluate()
    .setTitle('Lingid')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Escape'ib teksti, et seda saaks turvaliselt JavaScripti stringi panna.
// Escapes text so it can be placed safely inside a JavaScript string.
function escapeForScript(s) {
  return (s || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
}

// Cache'i võti pealkirjapuu jaoks. / Cache key for the heading tree.
function cacheKeyTree_() {
  return TREE_CACHE_PREFIX + (DOC_IDS.lingid || '');
}

// Cache'i võti URL-ide indeksi jaoks. / Cache key for the URL index.
function cacheKeyIndex_() {
  return INDEX_CACHE_PREFIX + (DOC_IDS.lingid || '');
}

// Loeb JSON-objekti cache'ist; puudumisel või vea korral tagastab null.
// Reads a JSON object from cache; returns null if missing or on error.
function getCachedJson_(key) {
  try {
    var raw = CacheService.getScriptCache().get(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

// Salvestab JSON-objekti cache'i, kui see mahub limiidi sisse.
// Stores a JSON object in cache if it fits within the size limit.
function cacheJson_(key, obj) {
  try {
    var json = JSON.stringify(obj);
    if (json.length < CACHE_MAX_CHARS) {
      CacheService.getScriptCache().put(key, json, CACHE_TTL_SEC);
    }
  } catch (e) {}
}

// Tühjendab pealkirjapuu ja URL-indeksi cache'i pärast Docsi muudatust.
// Clears the heading-tree and URL-index cache after a document change.
function invalidateLingidCaches_() {
  try {
    var cache = CacheService.getScriptCache();
    cache.remove(cacheKeyTree_());
    cache.remove(cacheKeyIndex_());
  } catch (e) {}
}

// Tagastab lõigu pealkirjataseme (1–6) või -1, kui see pole pealkiri.
// Returns the paragraph heading level (1–6), or -1 if it is not a heading.
function getHeadingLevel(p) {
  if (!p || p.getType() !== DocumentApp.ElementType.PARAGRAPH) return -1;
  var h = p.asParagraph().getHeading();
  if (!h) return -1;
  var map = {};
  map[DocumentApp.ParagraphHeading.TITLE] = 0;
  map[DocumentApp.ParagraphHeading.SUBTITLE] = 0;
  map[DocumentApp.ParagraphHeading.HEADING1] = 1;
  map[DocumentApp.ParagraphHeading.HEADING2] = 2;
  map[DocumentApp.ParagraphHeading.HEADING3] = 3;
  map[DocumentApp.ParagraphHeading.HEADING4] = 4;
  map[DocumentApp.ParagraphHeading.HEADING5] = 5;
  map[DocumentApp.ParagraphHeading.HEADING6] = 6;
  return map[h] !== undefined ? map[h] : -1;
}

// Loeb Docsi body lapsed üks kord massiivi (Body'l pole getChildren()).
// Reads document body children once into an array (Body has no getChildren()).
function getBodyChildren_(body) {
  var n = body.getNumChildren();
  var children = [];
  for (var i = 0; i < n; i++) {
    children.push(body.getChild(i));
  }
  return children;
}

// Leiab pealkirja jaotise viimase lapse indeksi laste massiivist.
// Finds the last child index of a heading section from the children array.
function getEndIndexFromChildren_(children, headingIndex) {
  var n = children.length;
  if (headingIndex < 0 || headingIndex >= n) return headingIndex;
  var el = children[headingIndex];
  if (el.getType() !== DocumentApp.ElementType.PARAGRAPH) return headingIndex;
  var level = getHeadingLevel(el.asParagraph());
  if (level < 0) return headingIndex;
  var endIdx = headingIndex;
  for (var j = headingIndex + 1; j < n; j++) {
    var el2 = children[j];
    if (el2.getType() !== DocumentApp.ElementType.PARAGRAPH) { endIdx = j; continue; }
    var lev2 = getHeadingLevel(el2.asParagraph());
    if (lev2 >= 0 && lev2 <= level) break;
    endIdx = j;
  }
  return endIdx;
}

// Leiab pealkirja jaotise lõpu, lugedes enne body lapsed.
// Finds the end of a heading section after reading the body children.
function getEndIndexForHeading(body, headingIndex) {
  return getEndIndexFromChildren_(getBodyChildren_(body), headingIndex);
}

// Ehitab H1–H3 puu laste massiivist.
// Builds the H1–H3 tree from the children array.
function buildHeadingTreeFromChildren_(children, startIdx, maxIdx, level) {
  var result = [];
  var n = children.length;
  var i = startIdx;
  var headTypes = [
    null,
    DocumentApp.ParagraphHeading.HEADING1,
    DocumentApp.ParagraphHeading.HEADING2,
    DocumentApp.ParagraphHeading.HEADING3
  ];
  var targetHead = level <= 3 ? headTypes[level] : null;
  if (!targetHead) return result;
  while (i <= maxIdx && i < n) {
    var el = children[i];
    if (el.getType() !== DocumentApp.ElementType.PARAGRAPH) { i++; continue; }
    var p = el.asParagraph();
    if (p.getHeading() !== targetHead) { i++; continue; }
    var text = p.getText().trim() || '(pealkiri)';
    var endIdx = getEndIndexFromChildren_(children, i);
    var node = { text: text, index: i, endIndex: endIdx, children: [] };
    if (level < 3) {
      node.children = buildHeadingTreeFromChildren_(children, i + 1, endIdx, level + 1);
    }
    result.push(node);
    i = endIdx + 1;
  }
  return result;
}

// Ehitab H1–H3 puu body'st. / Builds the H1–H3 tree from the document body.
function buildHeadingTree(body, startIdx, maxIdx, level) {
  return buildHeadingTreeFromChildren_(getBodyChildren_(body), startIdx, maxIdx, level);
}

// Puhastab sisendi ja võtab sealt esimese http(s) URL-i.
// Cleans the input and extracts the first http(s) URL.
function trimUrlInput_(url) {
  var u = (url || '').toString().replace(/\s+/g, ' ').trim();
  var m = u.match(/https?:\/\/\S+/i);
  return m ? m[0].replace(/[.,;:!?)]+$/, '') : u;
}

// Kontrollib, kas URL on salvestamiseks sobiv http(s) link.
// Checks whether the URL is a valid http(s) link for saving.
function isValidHttpUrlForSave(url) {
  var u = trimUrlInput_(url);
  return /^https?:\/\/[^\s<>"']+$/i.test(u);
}

// Kontrollib, kas lõik on üks http(s) URL ilma muu tekstita.
// Checks whether a paragraph is a single http(s) URL with no other text.
function isPlainSingleUrl(s) {
  s = (s || '').toString().trim();

  return /^https?:\/\/[^\s<>"']+$/i.test(s);
}

// Normaliseerib URL-i duplikaadivõrdluseks (www, lõpukaldkriips).
// Normalizes a URL for duplicate comparison (www, trailing slash).
function normalizeLinkUrl(url) {
  var u = trimUrlInput_(url);
  if (!u || !/^https?:\/\//i.test(u)) return '';
  try {
    if (typeof URL !== 'undefined') {
      var parsed = new URL(u);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      var host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      var path = (parsed.pathname || '').replace(/\/+$/, '');
      return parsed.protocol.toLowerCase() + '//' + host + path + (parsed.search || '') + (parsed.hash || '');
    }
  } catch (err) {}
  return u.replace(/\/+$/, '');
}

// Võrdleb kandidaat-URL-i normaliseeritud siht-URL-iga.
// Compares a candidate URL with the normalized target URL.
function urlsMatchNorm_(candidate, norm) {
  if (!candidate || !norm) return false;
  var nu = normalizeLinkUrl(candidate);
  if (nu && nu === norm) return true;
  return trimUrlInput_(candidate) === trimUrlInput_(norm);
}

// Tagastab lõigu või loendi elemendi tekstikonteinerina.
// Returns a paragraph or list item as a text container.
function blockAsTextContainer_(el) {
  if (!el) return null;
  var type = el.getType();
  if (type === DocumentApp.ElementType.PARAGRAPH) return el.asParagraph();
  if (type === DocumentApp.ElementType.LIST_ITEM) return el.asListItem();
  return null;
}

// Kontrollib, kas element sisaldab otsitavat URL-i.
// Checks whether an element contains the target URL.
function elementContainsUrl(el, norm) {
  if (!el || !norm) return false;
  var block = blockAsTextContainer_(el) || el;
  var plain = '';
  try { plain = block.getText() || ''; } catch (e0) { return false; }
  var trimmed = plain.trim();
  if (!trimmed) return false;

  var whole = '';
  try { whole = block.getLinkUrl() || ''; } catch (e1) { whole = ''; }
  if (whole && urlsMatchNorm_(whole, norm)) return true;
  if (isPlainSingleUrl(trimmed) && urlsMatchNorm_(trimmed, norm)) return true;
  if (!whole && !/https?:\/\//i.test(plain)) return false;

  var text = null;
  try { text = block.editAsText(); } catch (e3) { return false; }
  var s = text.getText() || '';
  var i = 0;
  while (i < s.length) {
    var u = '';
    try { u = text.getLinkUrl(i) || ''; } catch (e4) { u = ''; }
    if (!u) { i++; continue; }
    if (urlsMatchNorm_(u, norm)) return true;
    var j = i + 1;
    while (j < s.length) {
      var u2 = '';
      try { u2 = text.getLinkUrl(j) || ''; } catch (e5) { break; }
      if (u2 !== u) break;
      j++;
    }
    i = j;
  }
  return false;
}

// Kogub lõigust URL-id; lihtsa URL-rea puhul ilma tähemärgi-tsüklita.
// Collects URLs from a block; skips the character loop for a simple URL line.
function collectUrlsFromBlockFast_(block) {
  var out = [];
  if (!block) return out;
  var plain = '';
  try { plain = block.getText() || ''; } catch (e0) { return out; }
  var trimmed = plain.trim();
  var whole = '';
  try { whole = block.getLinkUrl() || ''; } catch (e1) { whole = ''; }

  if (whole && isValidHttpUrlForSave(whole)) {
    out.push(trimUrlInput_(whole));
    return out;
  }
  if (isPlainSingleUrl(trimmed) && isValidHttpUrlForSave(trimmed)) {
    out.push(trimUrlInput_(trimmed));
    return out;
  }
  if (!whole && !/https?:\/\//i.test(plain)) return out;

  var text;
  try { text = block.editAsText(); } catch (e2) { return out; }
  var s = text.getText() || '';
  var j = 0;
  while (j < s.length) {
    var href = '';
    try { href = text.getLinkUrl(j) || ''; } catch (e3) { href = ''; }
    if (!href) { j++; continue; }
    var end = j + 1;
    while (end < s.length) {
      var nextHref = '';
      try { nextHref = text.getLinkUrl(end) || ''; } catch (e4) { break; }
      if (nextHref !== href) break;
      end++;
    }
    if (isValidHttpUrlForSave(href)) out.push(trimUrlInput_(href));
    j = end;
  }
  return out;
}

// Ühendab H1 › H2 › H3 asukohatekstiks.
// Joins H1 › H2 › H3 into a location string.
function headingPath_(h1, h2, h3) {
  var parts = [];
  if (h1) parts.push(h1);
  if (h2) parts.push(h2);
  if (h3) parts.push(h3);
  return parts.join(' › ');
}

// Otsib URL-i laste massiivist ja tagastab asukoha, kui see on olemas.
// Searches the children array for a URL and returns its location if found.
function findLinkInChildren_(children, url) {
  var norm = normalizeLinkUrl(url);
  if (!norm || !children) return null;
  var h1 = '', h2 = '', h3 = '';
  for (var i = 0; i < children.length; i++) {
    var el = children[i];
    var block = blockAsTextContainer_(el);
    if (!block) continue;
    if (el.getType() === DocumentApp.ElementType.PARAGRAPH) {
      var lv = getHeadingLevel(block);
      var t = block.getText().trim();
      if (lv === 1) { h1 = t; h2 = ''; h3 = ''; }
      else if (lv === 2) { h2 = t; h3 = ''; }
      else if (lv === 3) { h3 = t; }
    }
    if (elementContainsUrl(block, norm)) {
      return { found: true, location: headingPath_(h1, h2, h3) };
    }
  }
  return null;
}

// Otsib URL-i kogu Docsi body'st. / Searches the whole document body for a URL.
function findLinkInBody(body, url) {
  return findLinkInChildren_(getBodyChildren_(body), url);
}

// Ehitab normaliseeritud URL-ide indeksi koos asukohaga.
// Builds an index of normalized URLs with their locations.
function buildUrlIndexFromChildren_(children) {
  var urls = {};
  var h1 = '', h2 = '', h3 = '';
  for (var i = 0; i < children.length; i++) {
    var el = children[i];
    var block = blockAsTextContainer_(el);
    if (!block) continue;
    if (el.getType() === DocumentApp.ElementType.PARAGRAPH) {
      var lv = getHeadingLevel(block);
      var t = block.getText().trim();
      if (lv === 1) { h1 = t; h2 = ''; h3 = ''; }
      else if (lv === 2) { h2 = t; h3 = ''; }
      else if (lv === 3) { h3 = t; }
    }
    var found = collectUrlsFromBlockFast_(block);
    var loc = headingPath_(h1, h2, h3);
    for (var k = 0; k < found.length; k++) {
      var norm = normalizeLinkUrl(found[k]);
      if (norm && !urls.hasOwnProperty(norm)) urls[norm] = loc;
    }
  }
  return { urls: urls };
}

// Otsib URL-i cache'itud indeksist; null, kui indeksit pole.
// Looks up a URL in the cached index; null if the index is missing.
function lookupCachedUrl_(url) {
  var idx = getCachedJson_(cacheKeyIndex_());
  if (!idx || !idx.urls) return null;
  var norm = normalizeLinkUrl(url);
  if (!norm) return { found: false, location: '' };
  if (Object.prototype.hasOwnProperty.call(idx.urls, norm)) {
    return { found: true, location: idx.urls[norm] || '' };
  }
  return { found: false, location: '' };
}

// Avab Lingid-doki ja loeb body lapsed. / Opens the Lingid doc and reads body children.
function openLingidDoc_() {
  var doc = DocumentApp.openById(DOC_IDS.lingid);
  var body = doc.getBody();
  return { doc: doc, body: body, children: getBodyChildren_(body) };
}

// Tagastab pealkirjapuu cache'ist või ehitab selle Docist ja cache'ib.
// Returns the heading tree from cache, or builds it from the doc and caches it.
function loadHeadingTreeCached_() {
  var cached = getCachedJson_(cacheKeyTree_());
  if (cached && cached.length) return cached;
  var snap = openLingidDoc_();
  var tree = buildHeadingTreeFromChildren_(
    snap.children,
    0,
    snap.children.length - 1,
    1
  );
  if (tree.length) cacheJson_(cacheKeyTree_(), tree);
  cacheJson_(cacheKeyIndex_(), buildUrlIndexFromChildren_(snap.children));
  return tree;
}

// Kontrollib, kas URL on juba Docis; eelistab cache'i, muidu loeb Docsi.
// Checks whether the URL is already in the doc; prefers cache, otherwise reads Docs.
function findExistingLink_(url) {
  if (!url) return null;
  var cached = lookupCachedUrl_(url);
  if (cached) return cached.found ? cached : null;
  var snap = openLingidDoc_();
  var index = buildUrlIndexFromChildren_(snap.children);
  cacheJson_(cacheKeyIndex_(), index);
  var treeCached = getCachedJson_(cacheKeyTree_());
  if (!treeCached || !treeCached.length) {
    var tree = buildHeadingTreeFromChildren_(
      snap.children,
      0,
      snap.children.length - 1,
      1
    );
    if (tree.length) cacheJson_(cacheKeyTree_(), tree);
  }
  var norm = normalizeLinkUrl(url);
  if (norm && index.urls && Object.prototype.hasOwnProperty.call(index.urls, norm)) {
    return { found: true, location: index.urls[norm] || '' };
  }
  return findLinkInChildren_(snap.children, url);
}

// Tagastab LinksHub HTML-i ilma Docsi esmasel laadimisel avamata.
// Returns LinksHub HTML without opening the Google Doc on first load.
function getSaveLinksFormHtml(url, title) {

  var template = HtmlService.createTemplateFromFile(
    'LinksHub'
  );

  template.initialUrl = trimUrlInput_(url || '');
  template.initialTitle = title || '';
  template.initialTab = '';

  // Docsi ei avata vormi esmasel laadimisel. / The doc is not opened on first form load.
  template.headingTree = [];
  template.existingLink = {
    found: false,
    location: ''
  };

  return template.evaluate().getContent();
}


// Laadib H1–H3 puu ja kontrollib, kas URL on juba olemas.
// Loads the H1–H3 tree and checks whether the URL already exists.
function getLingidFormTree(url) {

  var tree = loadHeadingTreeCached_();

  var existing = {
    found: false,
    location: ''
  };

  if (url) {
    var hit = findExistingLink_(url);

    if (hit) {
      existing = hit;
    }
  }

  return {
    tree: tree,
    existing: existing
  };
}

// Lisab lingi valitud pealkirja alla; duplikaati uuesti ei salvesta.
// Adds a link under the selected heading; does not save a duplicate again.
function addLinkUnderHeading(url, data) {
  var docId = DOC_IDS.lingid;
  if (!docId) throw new Error('Lingid doc puudub.');
  url = trimUrlInput_(url);
  if (!isValidHttpUrlForSave(url)) {
    throw new Error('Vigane URL. Kasuta HTTP või HTTPS linki.');
  }

  var cachedHit = lookupCachedUrl_(url);
  if (cachedHit && cachedHit.found) {
    return { already: true, location: cachedHit.location || '' };
  }

  var snap = openLingidDoc_();
  var doc = snap.doc;
  var body = snap.body;
  var children = snap.children;

  if (!cachedHit) {
    var hit = findLinkInChildren_(children, url);
    if (hit && hit.found) {
      cacheJson_(cacheKeyIndex_(), buildUrlIndexFromChildren_(children));
      return { already: true, location: hit.location || '' };
    }
  }

  var linkText = url;
  var path = (data && data.path) ? data.path : [];
  var newText = data && data.newText ? data.newText.trim() : null;
  var newLevel = (data && data.newLevel) ? data.newLevel : 0;
  var insertAt;
  if (newText && newLevel >= 1) {
    var parentEnd = path.length > 0 ? getEndIndexFromChildren_(children, path[path.length - 1]) : -1;
    insertAt = parentEnd + 1;
    var headTypes = [null, DocumentApp.ParagraphHeading.HEADING1, DocumentApp.ParagraphHeading.HEADING2, DocumentApp.ParagraphHeading.HEADING3];
    var newHead = body.insertParagraph(insertAt, newText);
    newHead.setHeading(headTypes[newLevel] || DocumentApp.ParagraphHeading.HEADING1);
    insertAt++;
  } else if (path.length > 0) {
    insertAt = getEndIndexFromChildren_(children, path[path.length - 1]) + 1;
  } else {
    insertAt = 0;
  }
  var linkP = body.insertParagraph(insertAt, '');
  linkP.appendText(linkText).setLinkUrl(url);
  doc.saveAndClose();
  invalidateLingidCaches_();
  return { ok: true };
}

// Võrdleb H1 nime soovitud nimega, suur- ja väiketähti arvestamata.
// Compares an H1 name with the wanted name, ignoring case.
function h1NameMatches_(ctxH1, want) {
  return (ctxH1 || '').trim().toLowerCase() === (want || RANDOM_H1).trim().toLowerCase();
}

// Kogub lõigu lingid, kui praegune H1 on soovitud jaotis.
// Collects links from a block when the current H1 is the wanted section.
function collectLinksFromParagraph_(block, ctx, h1Want, out) {
  if (!h1NameMatches_(ctx.h1, h1Want)) return;
  var urls = collectUrlsFromBlockFast_(block);
  var label = '';
  try { label = (block.getText() || '').trim(); } catch (e) { label = ''; }
  for (var i = 0; i < urls.length; i++) {
    out.push({
      href: urls[i],
      label: label || urls[i]
    });
  }
}

// Kogub kõik lingid antud H1 jaotise alt.
// Collects all links under the given H1 section.
function getLinksUnderH1_(body, h1Name) {
  var out = [];
  var h1 = '', h2 = '', h3 = '';
  var children = getBodyChildren_(body);
  for (var i = 0; i < children.length; i++) {
    var el = children[i];
    var block = blockAsTextContainer_(el);
    if (!block) continue;
    if (el.getType() === DocumentApp.ElementType.PARAGRAPH) {
      var lv = getHeadingLevel(block);
      var t = block.getText().trim();
      if (lv === 1) { h1 = t; h2 = ''; h3 = ''; }
      else if (lv === 2) { h2 = t; h3 = ''; }
      else if (lv === 3) { h3 = t; }
    }
    var ctx = { h1: h1, h2: h2, h3: h3 };
    collectLinksFromParagraph_(block, ctx, h1Name, out);
  }
  return out;
}

// Tagastab Otsi tabi jaoks kõik H1 „Loe” lingid; brauser filtreerib märksõna.
// Returns all H1 “Loe” links for the Search tab; the browser filters by keyword.
function getSearchLinks(forceRefresh) {
  var docId = DOC_IDS.lingid;
  if (!docId) return [];
  var body = DocumentApp.openById(docId).getBody();
  var links = getLinksUnderH1_(body, RANDOM_H1);
  var seen = {};
  var rows = [];
  for (var i = 0; i < links.length; i++) {
    var url = links[i].href;
    if (!url || seen[url]) continue;
    seen[url] = true;
    rows.push({ url: url, label: links[i].label || url });
  }
  return rows;
}

// Valib H1 alt ühe juhusliku lingi (vaikimisi „Loe”).
// Picks one random link under an H1 (defaults to “Loe”).
function pickRandomLinkUnderH1(h1Name) {
  var docId = DOC_IDS.lingid;
  if (!docId) return { ok: false, empty: true };
  var body = DocumentApp.openById(docId).getBody();
  var pool = getLinksUnderH1_(body, h1Name || RANDOM_H1);
  if (!pool.length) return { ok: false, empty: true };
  var pick = pool[Math.floor(Math.random() * pool.length)];
  return { ok: true, href: pick.href, label: pick.label || pick.href };
}

// Tagastab valitud H1, H2 või H3 all olevad eraldi URL-lingid.
// Returns standalone URL links under the selected H1, H2 or H3.
function getMoveLinksForHeading(headingIndex) {
  var body = DocumentApp.openById(DOC_IDS.lingid).getBody();
  var children = getBodyChildren_(body);
  headingIndex = Number(headingIndex);

  if (!Number.isInteger(headingIndex) ||
      headingIndex < 0 ||
      headingIndex >= children.length) {
    throw new Error('Vigane pealkiri.');
  }

  var heading = children[headingIndex];
  if (heading.getType() !== DocumentApp.ElementType.PARAGRAPH ||
      getHeadingLevel(heading.asParagraph()) < 1 ||
      getHeadingLevel(heading.asParagraph()) > 3) {
    throw new Error('Valitud element pole H1, H2 ega H3.');
  }

  var end = getEndIndexFromChildren_(children, headingIndex);
  var results = [];

  for (var i = headingIndex + 1; i <= end; i++) {
    var el = children[i];
    var block = blockAsTextContainer_(el);
    if (!block) continue;

    var value = (block.getText() || '').trim();
    if (!value) continue;

    var href = '';
    try {
      href = block.getLinkUrl() || '';
    } catch (e) {}
    if (!href) {
      try { href = block.editAsText().getLinkUrl(0) || ''; } catch (e2) {}
    }

    // Korrastame ainult eraldi URL-i sisaldavaid lõike.
    // Only standalone URL paragraphs are organized, so normal text is left unchanged.
    if (href && value === href && isValidHttpUrlForSave(href)) {
      results.push({
        index: i,
        url: href,
        label: value
      });
    }
  }

  return results;
}


// Kontrollib, kas sama link esineb mujal dokumendis, jättes ühe indeksi välja.
// Checks whether the same link exists elsewhere, excluding one index.
function findDuplicateExceptIndex_(body, url, exceptIndex) {
  var norm = normalizeLinkUrl(url);
  var children = getBodyChildren_(body);

  for (var i = 0; i < children.length; i++) {
    if (i === exceptIndex) continue;
    var block = blockAsTextContainer_(children[i]);
    if (block && elementContainsUrl(block, norm)) return true;
  }

  return false;
}



// Liigutab salvestatud lingi uue H1–H3 asukoha alla.
// Moves a saved link under a new H1–H3 location.
function moveSavedLink(sourceIndex, url, destinationPath) {
  var doc = DocumentApp.openById(DOC_IDS.lingid);
  var body = doc.getBody();
  var children = getBodyChildren_(body);

  sourceIndex = Number(sourceIndex);
  url = trimUrlInput_(url);
  destinationPath = (destinationPath || []).map(Number);

  if (!isValidHttpUrlForSave(url)) {
    throw new Error('Vigane URL.');
  }

  if (!destinationPath.length || destinationPath.length > 3) {
    throw new Error('Vali uus H1 asukoht.');
  }

  var count = children.length;

  if (!Number.isInteger(sourceIndex) ||
      sourceIndex < 0 || sourceIndex >= count) {
    throw new Error('Lähtekoht pole enam kehtiv. Laadi uuesti.');
  }

  // Kontrolli lähtekoha linki. / Check the source link.
  var source = children[sourceIndex];
  var sourceBlock = blockAsTextContainer_(source);

  if (!sourceBlock) {
    throw new Error('Lähtekoha linki ei leitud.');
  }

  var sourceText = sourceBlock.editAsText();
  var sourceContent = sourceText.getText().trim();
  var sourceUrl = '';
  try { sourceUrl = sourceBlock.getLinkUrl() || ''; } catch (e0) { sourceUrl = ''; }
  if (!sourceUrl) sourceUrl = sourceText.getLinkUrl(0) || '';

  if (sourceContent !== url ||
      normalizeLinkUrl(sourceUrl) !== normalizeLinkUrl(url)) {
    throw new Error('Link on muutunud. Laadi lingid uuesti.');
  }

  // Kontrolli sihtkoha struktuuri. / Check the destination heading structure.
  var parentEnd = -1;

  for (var p = 0; p < destinationPath.length; p++) {
    var idx = destinationPath[p];

    if (!Number.isInteger(idx) ||
        idx < 0 || idx >= count ||
        idx === sourceIndex) {
      throw new Error('Sihtkoha pealkiri pole enam kehtiv.');
    }

    if (p > 0 &&
        (idx <= destinationPath[p - 1] || idx > parentEnd)) {
      throw new Error('Sihtkoha pealkirjade struktuur ei klapi.');
    }

    var destEl = children[idx];

    if (destEl.getType() !== DocumentApp.ElementType.PARAGRAPH ||
        getHeadingLevel(destEl.asParagraph()) !== p + 1) {
      throw new Error('Vali korrektne H1 → H2 → H3 asukoht.');
    }

    parentEnd = getEndIndexFromChildren_(children, idx);
  }

  // Kontrolli duplikaate, jättes lähtekoha välja.
  // Check for duplicates, excluding the source location.
  var normUrl = normalizeLinkUrl(url);

  for (var i = 0; i < count; i++) {
    if (i === sourceIndex) continue;
    var block = blockAsTextContainer_(children[i]);
    if (block && elementContainsUrl(block, normUrl)) {
      throw new Error('Sama link on dokumendis teises kohas juba olemas.');
    }
  }

  // Sihtkoht ei tohi olla lähtekoha enda sees.
  // The destination must not be inside the source heading itself.
  if (sourceIndex > destinationPath[destinationPath.length - 1] &&
      sourceIndex <= parentEnd) {
    throw new Error('Link on juba valitud sihtkoha all.');
  }

  // Lisa uus link enne vana kustutamist. / Insert the new link before deleting the old one.
  var insertAt = parentEnd + 1;
  var newParagraph = body.insertParagraph(insertAt, url);

  newParagraph.editAsText().setLinkUrl(0, url.length - 1, url);

  // Kustuta vana link, arvestades indeksite muutumist.
  // Delete the old link, accounting for index shifts.
  var adjustedSourceIndex = sourceIndex;

  if (insertAt <= sourceIndex) {
    adjustedSourceIndex++;
  }

  body.removeChild(body.getChild(adjustedSourceIndex));

  doc.saveAndClose();
  invalidateLingidCaches_();

  return {
    ok: true,
    message: 'Link liigutatud.'
  };
}

// Kustutab dokumendist kõik sama URL-i esinemised.
// Deletes every occurrence of the same URL from the document.
function deleteAllLinksByUrl(url) {
  url = trimUrlInput_(url);

  if (!isValidHttpUrlForSave(url)) {
    throw new Error('Vigane URL.');
  }

  var doc = DocumentApp.openById(DOC_IDS.lingid);
  var body = doc.getBody();

  var target = normalizeLinkUrl(url);
  var deleted = 0;

  // Tagurpidi läbimine, et indeksid ei nihkuks.
  // Walk backwards so indexes do not shift.
  for (var i = body.getNumChildren() - 1; i >= 0; i--) {
    var el = body.getChild(i);
    var block = blockAsTextContainer_(el);
    if (!block) continue;

    var txt = block.editAsText();
    var content = txt.getText() || '';
    var whole = '';
    try { whole = block.getLinkUrl() || ''; } catch (e0) { whole = ''; }

    if (normalizeLinkUrl(content.trim()) === target) {
      body.removeChild(el);
      deleted++;
      continue;
    }

    if (!whole && !/https?:\/\//i.test(content)) continue;

    var ranges = [];

    for (var j = content.length - 1; j >= 0;) {
      var href = txt.getLinkUrl(j) || '';

      if (!href) {
        j--;
        continue;
      }

      var end = j;
      var start = j;

      while (start > 0 &&
             txt.getLinkUrl(start - 1) === href) {
        start--;
      }

      if (normalizeLinkUrl(href) === target) {
        ranges.push({start: start, end: end});
      }

      j = start - 1;
    }

    // Kustuta URL-id tekstist ja lingivormingust.
    // Remove the URLs from the text and link formatting.
    ranges.forEach(function(r) {
      txt.deleteText(r.start, r.end);
      deleted++;
    });
  }

  doc.saveAndClose();
  invalidateLingidCaches_();

  return {
    ok: true,
    deleted: deleted
  };
}

// Leiab pealkirja ja kontrollib, kas selle all on veel sisu.
// Finds a heading and checks whether it still has content under it.
function getHeadingDeleteInfo(index) {
  var doc = DocumentApp.openById(DOC_IDS.lingid);
  var body = doc.getBody();
  var children = getBodyChildren_(body);

  index = Number(index);

  if (index < 0 || index >= children.length) {
    throw new Error('Pealkirja indeks pole kehtiv.');
  }

  var el = children[index];

  if (el.getType() !== DocumentApp.ElementType.PARAGRAPH) {
    throw new Error('Pealkirja ei leitud.');
  }

  var level = getHeadingLevel(el.asParagraph());

  if (level < 1 || level > 3) {
    throw new Error('Lubatud on ainult H1, H2 ja H3.');
  }

  var end = getEndIndexFromChildren_(children, index);
  var hasContent = false;

  for (var i = index + 1; i <= end; i++) {
    var child = children[i];
    var block = blockAsTextContainer_(child);

    if (!block) {
      hasContent = true;
      break;
    }

    if (block.getText().trim()) {
      hasContent = true;
      break;
    }
  }

  return {
    index: index,
    level: level,
    title: el.asParagraph().getText(),
    hasContent: hasContent
  };
}


// Kustutab ainult tühja H1, H2 või H3 pealkirja.
// Deletes only an empty H1, H2 or H3 heading.
function deleteEmptyHeading(index) {
  var doc = DocumentApp.openById(DOC_IDS.lingid);
  var body = doc.getBody();

  index = Number(index);

  var info = getHeadingDeleteInfo(index);

  if (info.hasContent) {
    throw new Error(
      'Pealkirja all on veel sisu. Seda ei saa kustutada.'
    );
  }

  body.removeChild(body.getChild(index));

  doc.saveAndClose();
  invalidateLingidCaches_();

  return {
    ok: true,
    message: 'Pealkiri kustutatud: ' + info.title
  };
}
