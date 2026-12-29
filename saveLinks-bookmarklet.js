// SaveLinks – salvesta link (praegune leht url+title). Ainult Code.gs deploy.
// Deploy ID: saveLinks/.env (LINGID_DEPLOY_ID). Brauser ei loe .env-i – genereeri järjehoidja:
//   powershell -File saveLinks/build-bookmarklet.ps1
// Kopeeri väljund või saveLinks-bookmarklet.local.js javascript: rida järjehoidja aadressiks (nimi: Lingid).

javascript:(function(){try{var base='https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec';var u=location.href;var title=(document.title||'').trim();var url=base+'?url='+encodeURIComponent(u)+'&title='+encodeURIComponent(title);window.open(url,'lingidHub');}catch(err){alert('Lingid viga: '+(err.message||err));}})();