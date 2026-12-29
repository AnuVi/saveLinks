// SaveLinks – salvesta link (praegune leht url+title). Ainult Code.gs deploy.
// Asenda YOUR_DEPLOY_ID oma Web App URLi osaga (.../macros/s/SEE_ID/exec). Mall: .env.example
// Kopeeri javascript: rida järjehoidja aadressiks (nimi: Lingid).

javascript:(function(){try{var base='https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec';var u=location.href;var title=(document.title||'').trim();var url=base+'?url='+encodeURIComponent(u)+'&title='+encodeURIComponent(title);window.open(url,'lingidHub');}catch(err){alert('Lingid viga: '+(err.message||err));}})();