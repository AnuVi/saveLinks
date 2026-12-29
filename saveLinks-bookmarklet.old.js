// SaveLinks – salvesta praeguse lehe link Docsi (ilma valitud tekstita).
// Kasutab sama Web App URLi mis highlighter. Asenda base oma Web App URLiga.
// Kopeeri 4. rida järjehoidja aadressiks (nimi nt "Save link").

javascript:(function(){try{var base='https://script.google.com/macros/s/AKfycbwkzQfl2U0XHIpgiIDTMrLYETBWKgo7ZzyD5pofogVaVaoTTkrYiLPIDeS32u95qzqAIA/exec';var u=location.href;var title=(document.title||'').trim();var url=base+'?mode=saveLinks&url='+encodeURIComponent(u)+'&title='+encodeURIComponent(title);window.open(url,'highlighterForm');}catch(err){alert('SaveLinks viga: '+(err.message||err));}})();
