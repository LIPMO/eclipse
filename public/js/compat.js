// 1.83 : navigateur trop ancien ou WebGL 2 indisponible → message clair au lieu d'une page noire.
// Écrit en vieux JavaScript (sans module) pour que même un ancien Firefox puisse l'exécuter.
(function () {
  var importmap = false, gl2 = false;
  try { importmap = !!(window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('importmap')); } catch (e) { importmap = false; }
  try { var c = document.createElement('canvas'); gl2 = !!(c.getContext('webgl2')); } catch (e) { gl2 = false; }
  if (importmap && gl2) return;
  var ua = navigator.userAgent, ff = (ua.match(/Firefox\/(\d+)/) || [])[1], linux = /Linux/.test(ua) && !/Android/.test(ua);
  var titre, texte;
  if (!importmap) {
    titre = 'Ton navigateur est trop ancien pour ECLIPSE';
    texte = (ff ? 'Tu utilises Firefox ' + ff + '. ' : '') + 'Il faut Firefox 115 ou plus récent, ou Chrome / Edge 89 ou plus récent.' +
      (linux ? '<br><br><b>Sur SliTaz</b>, dans un terminal administrateur (su) :<br><code>tazpkg recharge</code><br><code>tazpkg search firefox</code><br>puis installe Firefox ESR (par exemple <code>tazpkg get-install firefox-esr</code>).' : '');
  } else {
    titre = 'WebGL 2 n\'est pas disponible';
    texte = 'Le jeu a besoin de WebGL 2 pour afficher la 3D. Ta carte graphique est peut-être bloquée par le navigateur.' +
      (ff ? '<br><br><b>Dans Firefox</b> : tape <code>about:config</code> dans la barre d\'adresse, cherche <code>webgl.force-enabled</code>, mets-le à <b>true</b>, puis redémarre Firefox.' : '') +
      (linux ? '<br><br>Le lanceur ECLIPSE pour SliTaz fait ce réglage tout seul : eclipseee.online/telecharger' : '');
  }
  function montrer() {
    if (document.getElementById('compat-box')) return;
    var d = document.createElement('div');
    d.id = 'compat-box';
    d.setAttribute('role', 'alert');
    d.innerHTML = '<div class="compat-in"><div class="compat-logo">ECLIPSE</div><h1>' + titre + '</h1><p>' + texte + '</p>' +
      '<p class="compat-btns"><a class="compat-btn" href="/telecharger">Télécharger le lanceur</a> <button type="button" class="compat-btn ghost" id="compat-try">Essayer quand même</button></p></div>';
    document.body.appendChild(d);
    var b = document.getElementById('compat-try');
    if (b) b.onclick = function () { d.parentNode.removeChild(d); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montrer); else montrer();
})();
