/**
 * Lingid – salvesta link, otsi ja juhuslik Loe (LinksHub.html Apps Scriptis).
 */
var DOC_IDS = {
  'lingid': '1Gvm-Z0rT2G020A_Tnn5dU90ogG_85hcNauciT6IKDIU'
};
var RANDOM_H1 = 'Loe';
var TREE_CACHE_PREFIX = 'saveLinksTree_v3_';
var INDEX_CACHE_PREFIX = 'saveLinksIndex_v3_';
var CACHE_TTL_SEC = 21600;
var CACHE_MAX_CHARS = 90000;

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

function escapeForScript(s) {
  return (s || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
}

function cacheKeyTree_() {
  return TREE_CACHE_PREFIX + (DOC_IDS.lingid || '');
}

function cacheKeyIndex_() {
  return INDEX_CACHE_PREFIX + (DOC_IDS.lingid || '');
}

function getCachedJson_(key) {
  try {
    var raw = CacheService.getScriptCache().get(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function cacheJson_(key, obj) {
  try {
    var json = JSON.stringify(obj);
    if (json.length < CACHE_MAX_CHARS) {
      CacheService.getScriptCache().put(key, json, CACHE_TTL_SEC);
    }
  } catch (e) {}
}

function invalidateLingidCaches_() {
  try {
    var cache = CacheService.getScriptCache();
    cache.remove(cacheKeyTree_());
    cache.remove(cacheKeyIndex_());
  } catch (e) {}
}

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

/** DocumentApp.Body-l pole getChildren(); loe lapsed üks kord massiivi. */
function getBodyChildren_(body) {
  var n = body.getNumChildren();
  var children = [];
  for (var i = 0; i < n; i++) {
    children.push(body.getChild(i));
  }
  return children;
}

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

function getEndIndexForHeading(body, headingIndex) {
  return getEndIndexFromChildren_(getBodyChildren_(body), headingIndex);
}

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

function buildHeadingTree(body, startIdx, maxIdx, level) {
  return buildHeadingTreeFromChildren_(getBodyChildren_(body), startIdx, maxIdx, level);
}

function trimUrlInput_(url) {
  var u = (url || '').toString().replace(/\s+/g, ' ').trim();
  var m = u.match(/https?:\/\/\S+/i);
  return m ? m[0].replace(/[.,;:!?)]+$/, '') : u;
}

function isValidHttpUrlForSave(url) {
  var u = trimUrlInput_(url);
  return /^https?:\/\/[^\s<>"']+$/i.test(u);
}

/** Lõik on üks http(s) URL ilma muu tekstita. */
function isPlainSingleUrl(s) {
  s = (s || '').toString().trim();

  return /^https?:\/\/[^\s<>"']+$/i.test(s);
}

/** Võrdluseks duplikaadil; salvestamisel piisab isValidHttpUrlForSave. */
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

function urlsMatchNorm_(candidate, norm) {
  if (!candidate || !norm) return false;
  var nu = normalizeLinkUrl(candidate);
  if (nu && nu === norm) return true;
  return trimUrlInput_(candidate) === trimUrlInput_(norm);
}

function blockAsTextContainer_(el) {
  if (!el) return null;
  var type = el.getType();
  if (type === DocumentApp.ElementType.PARAGRAPH) return el.asParagraph();
  if (type === DocumentApp.ElementType.LIST_ITEM) return el.asListItem();
  return null;
}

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

function headingPath_(h1, h2, h3) {
  var parts = [];
  if (h1) parts.push(h1);
  if (h2) parts.push(h2);
  if (h3) parts.push(h3);
  return parts.join(' › ');
}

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

function findLinkInBody(body, url) {
  return findLinkInChildren_(getBodyChildren_(body), url);
}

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

function openLingidDoc_() {
  var doc = DocumentApp.openById(DOC_IDS.lingid);
  var body = doc.getBody();
  return { doc: doc, body: body, children: getBodyChildren_(body) };
}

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

function getSaveLinksFormHtml(url, title) {

  var template = HtmlService.createTemplateFromFile(
    'LinksHub'
  );

  template.initialUrl = trimUrlInput_(url || '');
  template.initialTitle = title || '';
  template.initialTab = '';

  // Ära ava Google Docsi rakenduse esmasel laadimisel.
  template.headingTree = [];
  template.existingLink = {
    found: false,
    location: ''
  };

  return template.evaluate().getContent();
}


/**
 * Laadib H1-H2-H3 struktuuri alles siis,
 * kui kasutaja avab Salvesta tabi.
 */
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

function h1NameMatches_(ctxH1, want) {
  return (ctxH1 || '').trim().toLowerCase() === (want || RANDOM_H1).trim().toLowerCase();
}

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

/** Otsi tab – kõik H1 „Loe” lingid (brauser filtreerib märksõna järgi). */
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

function pickRandomLinkUnderH1(h1Name) {
  var docId = DOC_IDS.lingid;
  if (!docId) return { ok: false, empty: true };
  var body = DocumentApp.openById(docId).getBody();
  var pool = getLinksUnderH1_(body, h1Name || RANDOM_H1);
  if (!pool.length) return { ok: false, empty: true };
  var pick = pool[Math.floor(Math.random() * pool.length)];
  return { ok: true, href: pick.href, label: pick.label || pick.href };
}

/**
 * KORRASTA – lingid valitud pealkirja alt
 */

// Tagastab valitud H1, H2 või H3 all olevad URL-lingid.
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
    // Nii ei muudeta kogemata tavalist teksti ega mitut linki korraga.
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


// Kontrollib, kas sama link esineb mujal dokumendis.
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

  // Kontrolli lähtekoha linki.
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

  // Kontrolli sihtkoha struktuuri.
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
  var normUrl = normalizeLinkUrl(url);

  for (var i = 0; i < count; i++) {
    if (i === sourceIndex) continue;
    var block = blockAsTextContainer_(children[i]);
    if (block && elementContainsUrl(block, normUrl)) {
      throw new Error('Sama link on dokumendis teises kohas juba olemas.');
    }
  }

  // Sihtkoht ei tohi olla lähtekoha enda sees.
  if (sourceIndex > destinationPath[destinationPath.length - 1] &&
      sourceIndex <= parentEnd) {
    throw new Error('Link on juba valitud sihtkoha all.');
  }

  // Lisa uus link enne vana kustutamist.
  var insertAt = parentEnd + 1;
  var newParagraph = body.insertParagraph(insertAt, url);

  newParagraph.editAsText().setLinkUrl(0, url.length - 1, url);

  // Kustuta vana link, arvestades indeksite muutumist.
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

/**
 * Kustutab dokumendist kõik sama URL-i esinemised.
 */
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

/**
 * Leiab pealkirja ja kontrollib selle sisu.
 */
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


/**
 * Kustutab ainult tühja pealkirja.
 */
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
