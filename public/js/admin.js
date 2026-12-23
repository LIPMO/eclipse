const TOUR_MAPS = [['random', 'Aléatoire'], ['hauteneige', 'HAUTE-NEIGE (BR)'], ['ville', 'BOURG (BR)'], ['vallee', 'VALLÉE (BR)'], ['sapins', 'LES TILLEULS (BR)'], ['bellevue', 'BELLEVUE (BR)'], ['valfleuri', 'VAL-FLEURI (BR)'], ['dune', 'DUNE'], ['neon', 'NÉON'], ['glacier', 'GLACIER'], ['temple', 'TEMPLE'], ['azur', 'AZUR'], ['braise', 'BRAISE'], ['patio', 'PATIO'], ['fosse', 'FOSSE'], ['cube', 'CUBE'], ['igloo', 'IGLOO']];
const TMODE = { duel: 'Duel 1v1 (tableau)', br: 'Battle Royale solo', br2: 'BR Duo', br4: 'BR Escouades' };
const tMapName = t => t.map && t.map !== 'random' ? (t.map) : 'carte aléatoire';
const tFormat = t => /^br/.test(t.mode || '') ? `${TMODE[t.mode]} · ${t.target} partie(s) · ${tMapName(t)}` : `Duel 1v1 · premier à ${t.target} manches · ${tMapName(t)}`;
// Panneau d'administration ECLIPSE
import { AGENTS, SKINS, WEAPONS, isFfa } from '/shared/data.js';
import { masteryOf } from '/shared/progress.js';
import { MAP_INFO, mapsForMode } from '/shared/maps.js';
import { TITLES, REPORT_REASONS, RANKS } from '/shared/progress.js';

const $ = id => document.getElementById(id);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROLE = { owner: 'Propriétaire', admin: 'Admin', mod: 'Modérateur', player: 'Joueur' };
const MODE = { assault: 'Assaut 5v5', duel: 'Duel 1v1', ffa: 'Mêlée', gungame: 'Gun Game', lives: 'Dernier debout', br: 'Battle Royale', br2: 'BR Duo', br4: 'BR Escouades' };
const PHASE = { warmup: 'Préparation', buy: 'Achat', live: 'En cours', planted: 'Noyau posé', end: 'Fin de manche', over: 'Terminée' };
const DIFF = { easy: 'Facile', normal: 'Normal', hard: 'Difficile', expert: 'Expert' };
const LB_KINDS = [['level', 'Niveau'], ['week', 'Semaine'], ['elo', 'Elo duel'], ['kills', 'Éliminations'], ['wins', 'Victoires']];
const toLocalInput = t => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const TAGS = { surveille: ['Surveillé', 'danger'], suspect: ['Suspect', 'danger'], vip: ['VIP', 'admin'], testeur: ['Testeur', ''], createur: ['Créateur', 'admin'], partenaire: ['Partenaire', 'ok'] };
const tagBadges = tags => (tags || []).map(t => TAGS[t] ? `<span class="badge ${TAGS[t][1]}">${TAGS[t][0]}</span>` : '').join(' ');
const LOG_TYPES = { client: 'Navigateurs', tournoi: 'Tournois', clan: 'Clans', securite: 'Sécurité', systeme: 'Système', auth: 'Connexions', connexion: 'Déconnexions', partie: 'Parties', kill: 'Éliminations', moderation: 'Modération', admin: 'Admin' };
const DURATIONS = [['15', '15 minutes'], ['60', '1 heure'], ['360', '6 heures'], ['1440', '1 jour'], ['4320', '3 jours'], ['10080', '7 jours'], ['43200', '30 jours'], ['0', 'Définitif']];

const S = {
  token: null, me: null, view: 'dashboard', auto: true, ov: null, hist: [], range: 60,
  players: [], rooms: [], acc: { q: '', sort: 'created', dir: 'desc', page: 1, filter: 'all', data: null },
  modTab: 'bans', reportFilter: 'open', logTab: 'events', logType: '', logQ: '', logs: [], chat: [], chatQ: '', chatRoom: '',
  config: null, news: null, drawer: null, lbKind: 'level', matchQ: '', matchMode: '',
};
const lvl = () => S.me?.level || 0;

// ---------- formatage ----------
const pad = n => String(n).padStart(2, '0');
const fmtTime = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const fmtDate = t => t ? new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDay = t => t ? new Date(t).toLocaleDateString('fr-FR') : '—';
function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec));
  const d = Math.floor(sec / 86400), hh = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
  if (d) return `${d} j ${hh} h`; if (hh) return `${hh} h ${m} min`; if (m) return `${m} min`; return `${sec} s`;
}
const fmtBytes = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' Go' : b > 1e6 ? (b / 1e6).toFixed(1) + ' Mo' : Math.round(b / 1e3) + ' Ko';
const fmtCfg = v => v === true ? 'oui' : v === false ? 'non' : v === '' || v == null ? '(vide)' : typeof v === 'number' && v > 1e12 ? fmtDate(v) : String(v);
const flag = cc => /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(c => 0x1F1A5 + c.charCodeAt(0))) : '';
const roleBadge = r => r && r !== 'player' ? `<span class="badge ${r}">${ROLE[r]}</span>` : '';
const kd = (k, d) => d ? (k / d).toFixed(2) : String(k || 0);
const until = t => !t ? '<span class="badge danger">Définitif</span>' : `${fmtDate(t)} <span class="muted small">(${fmtDur((t - Date.now()) / 1000)})</span>`;

// ---------- API ----------
async function api(path, body) {
  const r = await fetch('/admin/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + S.token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'login') { showLogin('Session expirée, reconnecte-toi.'); throw new Error('Session expirée'); }
  if (!r.ok) throw new Error(data.error || `Erreur ${r.status}`);
  return data;
}
async function download(path, name) {
  try {
    const r = await fetch('/admin/api/' + path, { headers: { Authorization: 'Bearer ' + S.token } });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Erreur ${r.status}`);
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Téléchargement lancé');
  } catch (e) { toast(e.message, true); }
}
async function act(path, body, okMsg) {
  try { const r = await api(path, body); if (okMsg) toast(okMsg); await refresh(true); return r; }
  catch (e) { toast(e.message, true); return null; }
}

// ---------- interface : notifications, fenêtres ----------
function toast(text, err = false) {
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = text;
  $('toasts').appendChild(t); setTimeout(() => t.remove(), err ? 6000 : 3000);
}
let modalResolve = null;
function fieldHTML(f) {
  const v = f.value ?? '';
  const help = f.help ? `<div class="help">${h(f.help)}</div>` : '';
  if (f.type === 'checkbox') return `<label class="check"><input type="checkbox" name="${f.name}" ${v ? 'checked' : ''}> ${h(f.label)}</label>`;
  if (f.type === 'select') return `<div class="field"><label>${h(f.label)}</label><select name="${f.name}">${f.options.map(([o, l]) => `<option value="${h(o)}" ${String(o) === String(v) ? 'selected' : ''}>${h(l)}</option>`).join('')}</select>${help}</div>`;
  if (f.type === 'textarea') return `<div class="field"><label>${h(f.label)}</label><textarea name="${f.name}" maxlength="${f.max || 300}" placeholder="${h(f.placeholder || '')}" ${f.required ? 'required' : ''}>${h(v)}</textarea>${help}</div>`;
  return `<div class="field"><label>${h(f.label)}</label><input name="${f.name}" type="${f.type || 'text'}" value="${h(v)}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''} placeholder="${h(f.placeholder || '')}" ${f.required ? 'required' : ''} ${f.maxlength ? `maxlength="${f.maxlength}"` : ''}>${help}</div>`;
}
function modal({ title, body = '', fields = [], ok = 'Valider', danger = false, wide = false, noCancel = false }) {
  const f = $('modal-form');
  f.className = 'modal-in' + (wide ? ' wide' : '');
  f.innerHTML = `<button type="button" class="x" data-modal="cancel">✕</button><h2>${h(title)}</h2>${body}${fields.map(fieldHTML).join('')}
    <div class="foot">${noCancel ? '' : '<button type="button" class="btn ghost" data-modal="cancel">Annuler</button>'}<button type="submit" class="btn ${danger ? 'danger' : 'primary'}">${h(ok)}</button></div>`;
  $('modal').classList.remove('hidden');
  setTimeout(() => (f.querySelector('input:not([type=checkbox]),select,textarea') || f.querySelector('[type=submit]')).focus(), 30);
  return new Promise(res => { if (modalResolve) modalResolve(null); modalResolve = res; });
}
function closeModal(val) { $('modal').classList.add('hidden'); const r = modalResolve; modalResolve = null; if (r) r(val); }
$('modal-form').addEventListener('submit', e => {
  e.preventDefault();
  const vals = {};
  for (const el of e.target.querySelectorAll('[name]')) vals[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  closeModal(vals);
});
$('modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.dataset.modal === 'cancel') closeModal(null); });
const confirmBox = async (text, { danger = true, ok = 'Confirmer' } = {}) => !!(await modal({ title: 'Confirmation', body: `<p>${h(text)}</p>`, ok, danger }));
function openDrawer(kind, id, html) { S.drawer = { kind, id }; $('drawer-body').innerHTML = html; $('drawer').classList.remove('hidden'); }
function closeDrawer() { S.drawer = null; $('drawer').classList.add('hidden'); }
$('drawer').addEventListener('click', e => { if (e.target.id === 'drawer') closeDrawer(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('modal').classList.contains('hidden')) closeModal(null); else if (S.drawer) closeDrawer(); } });

// ---------- graphiques ----------
function lineChart(canvas, series, { yMin = 0, labels = [] } = {}) {
  const dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const pts = series[0]?.points || [];
  g.font = '12px Rajdhani, sans-serif'; g.fillStyle = '#8a93ad';
  if (pts.length < 2) { g.fillText('Pas encore assez de données (un point par minute).', 12, H / 2); return; }
  const L = 34, R = 10, T = 10, B = 22;
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const maxY = Math.max(4, ...series.flatMap(s => s.points.map(p => p.v)));
  const X = t => L + (t - t0) / Math.max(1, t1 - t0) * (W - L - R), Y = v => T + (1 - (v - yMin) / (maxY - yMin)) * (H - T - B);
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const v = yMin + (maxY - yMin) * i / 4, y = Y(v); g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillText(Math.round(v), 4, y + 4); }
  for (let i = 0; i <= 4; i++) { const t = t0 + (t1 - t0) * i / 4; const d = new Date(t); g.fillText(`${pad(d.getHours())}:${pad(d.getMinutes())}`, Math.min(W - 40, X(t) - 14), H - 6); }
  for (const s of series) {
    g.strokeStyle = s.color; g.lineWidth = 2; g.beginPath();
    s.points.forEach((p, i) => (i ? g.lineTo(X(p.t), Y(p.v)) : g.moveTo(X(p.t), Y(p.v))));
    g.stroke();
  }
  let lx = L + 6; for (const s of series) { g.fillStyle = s.color; g.fillRect(lx, T, 10, 3); g.fillStyle = '#c3c9da'; g.fillText(s.label, lx + 14, T + 5); lx += g.measureText(s.label).width + 34; }
  void labels;
}
const bars = (items, empty = 'Aucune donnée pour le moment') => {
  if (!items?.length) return `<div class="muted small">${empty}</div>`;
  const max = Math.max(1, ...items.map(i => i.value));
  return `<div class="bars">${items.map(i => `<div class="bar"><span>${h(i.label)}</span><div class="t"><i style="width:${(i.value / max * 100).toFixed(1)}%"></i></div><span class="n">${i.value}</span></div>`).join('')}</div>`;
};

// ---------- vues ----------
// mise à jour à distance (1.18) : état publié par le service du serveur, bouton pour lancer la mise à jour
const UPD_STATE = { 'a-jour': ['ok', 'À jour'], attente: ['warn', 'En attente'], deploiement: ['warn', 'Installation en cours'], ok: ['ok', 'Installée'], echec: ['danger', 'Échec'], erreur: ['danger', 'Erreur'] };
// connecteur Claude (1.22) : adresse secrète à ajouter dans claude.ai → Connecteurs
function mcpCard(m) {
  return `<div class="card"><h3>Connecteur Claude (MCP)</h3>
    <p class="muted small">Permet à Claude de voir la version, l'état du serveur, les joueurs, les journaux (IP masquées) et les signalements, et de lancer une mise à jour. Il ne peut ni modifier les comptes, ni bannir, ni lire les mots de passe.</p>
    ${S.mcpToken ? `<p><b>Adresse du connecteur</b> (affichée une seule fois, garde-la secrète) :</p><pre class="code" id="mcp-url">${h(location.origin + '/mcp/' + S.mcpToken)}</pre>
      <div class="row"><button class="btn small" data-act="mcpCopy">Copier l'adresse</button></div>
      <ol class="small"><li>Ouvre <b>claude.ai/customize/connectors</b></li><li>« Ajouter un connecteur personnalisé » → nom : <b>ECLIPSE</b> → colle l'adresse → Ajouter</li><li>Démarre une nouvelle conversation ou session : Claude voit le serveur.</li></ol>` : ''}
    <dl class="kv"><dt>État</dt><dd>${m.enabled ? '<span class="badge ok">actif</span>' : '<span class="badge">désactivé</span>'}</dd>
      ${m.enabled ? `<dt>Créé</dt><dd>${fmtDate(m.created)}${m.by ? ' par ' + h(m.by) : ''}</dd><dt>Dernière utilisation</dt><dd>${m.lastUsed ? fmtDate(m.lastUsed) : 'jamais'}</dd><dt>Outils appelés</dt><dd>${m.calls || 0}</dd>` : ''}</dl>
    <div class="row" style="margin-top:10px"><button class="btn primary" data-act="mcpGen">${m.enabled ? 'Générer une nouvelle adresse' : 'Activer et générer l\'adresse'}</button>${m.enabled ? '<button class="btn danger" data-act="mcpOff">Désactiver</button>' : ''}</div>
    ${m.enabled ? '<p class="muted small">Générer une nouvelle adresse rend l\'ancienne inutilisable (à faire si elle a fuité).</p>' : ''}
  </div>`;
}
// liaison rapide (1.73) : lier beaucoup de joueurs d'un coup
function fastLinkCard(o) {
  const sug = S.dcSug, imp = S.dcImp;
  const kindB = x => x.ambiguous ? '<span class="badge warn">à vérifier</span>' : x.kind === 'exact' ? '<span class="badge ok">même nom</span>' : '<span class="badge">nom proche</span>';
  const sugT = sug ? (sug.suggestions.length ? `<div class="row" style="margin:12px 0 6px"><b>${sug.suggestions.length} correspondance(s)</b><span class="muted small">sur ${sug.known} membre(s) Discord connu(s)</span><span class="grow"></span><button class="btn small ghost" data-act="dcSugAll">Tout cocher</button><button class="btn small ghost" data-act="dcSugNone">Tout décocher</button><button class="btn small primary" data-act="dcSugLink">Lier la sélection</button></div>
      <div style="max-height:380px;overflow:auto"><table><thead><tr><th></th><th>Discord</th><th>Compte du jeu</th><th></th></tr></thead><tbody>${sug.suggestions.map((x, i) => `<tr><td><input type="checkbox" data-dcsug="${i}" ${x.kind === 'exact' && !x.ambiguous ? 'checked' : ''}></td><td><b>${h(x.discord)}</b> <span class="muted small">@${h(x.username)}</span></td><td><b>${h(x.account)}</b></td><td>${kindB(x)}</td></tr>`).join('')}</tbody></table></div>`
    : `<p class="muted small" style="margin-top:10px">Aucune correspondance trouvée parmi ${sug.known} membre(s) Discord connu(s).${o.members ? '' : ' Récupère les membres du serveur (outil 4) pour en trouver plus.'}</p>`) : '';
  const impT = imp ? `<div class="row" style="margin:12px 0 6px"><b>${imp.rows.filter(r => !r.error && !r.already).length} ligne(s) prête(s)</b><span class="muted small">${imp.rows.filter(r => r.error).length} en erreur</span><span class="grow"></span><button class="btn small primary" data-act="dcImpLink">Lier la sélection</button></div>
      <div style="max-height:320px;overflow:auto"><table><tbody>${imp.rows.map((r, i) => `<tr><td>${r.error || r.already ? '' : `<input type="checkbox" data-dcimp="${i}" ${r.conflict ? '' : 'checked'}>`}</td><td class="mono small">${h(r.line)}</td><td>${r.error ? `<span class="badge danger">${h(r.error)}</span>` : r.already ? '<span class="badge">déjà lié</span>' : `<b>${h(r.account)}</b> ↔ ${h(r.discord)}${r.conflict ? ` <span class="badge warn">${h(r.conflict)} : coche pour remplacer</span>` : ''}`}</td></tr>`).join('')}</tbody></table></div>` : '';
  const au = o.auto || { mode: 'off', stats: {} }, st = au.stats || {};
  const modeBtn = (m, label, sub) => `<button class="btn ${au.mode === m ? 'primary' : ''}" data-act="dcAuto" data-mode="${m}" style="text-align:left;min-width:200px"><b>${au.mode === m ? '● ' : '○ '}${label}</b><div class="small" style="opacity:.8;font-weight:400">${sub}</div></button>`;
  return `<div class="card" data-keep="auto"><h3>🤖 Liaison automatique <span class="badge ${au.mode === 'off' ? '' : 'ok'}">${{ off: 'désactivée', ask: 'active : demande aux joueurs', direct: 'active : lie directement' }[au.mode]}</span></h3>
    <p class="muted small">Le serveur lie les comptes à ta place, en continu : quand quelqu'un utilise le bot, quand un joueur se connecte au jeu, quand un nouveau membre rejoint ton Discord${au.membersIntent ? '' : ' (avec « Server Members Intent »)'}, et toutes les 30 minutes. Seulement quand le nom Discord et le pseudo du jeu sont <b>exactement les mêmes</b> (majuscules, accents et symboles ignorés), et que ce nom n'est porté que par une seule personne de chaque côté.</p>
    <div class="row" style="gap:10px;flex-wrap:wrap">${modeBtn('off', 'Désactivée', 'Rien d\'automatique')}${modeBtn('ask', 'Demander aux joueurs (recommandé)', 'Le joueur reçoit la demande dans le jeu et clique sur Accepter')}${modeBtn('direct', 'Lier directement', 'Lié tout de suite, le joueur est prévenu')}</div>
    ${au.mode === 'direct' ? '<p class="small" style="color:#ffcf5a;margin-top:8px">⚠ En mode direct, quelqu\'un qui prend le même nom qu\'un joueur sur Discord peut être lié à son compte. Le joueur est prévenu dans le jeu et peut délier ; tu peux aussi tout annuler ci-dessous.</p>' : ''}
    <div class="row" style="margin-top:10px;gap:14px;flex-wrap:wrap"><span class="small">✅ <b>${st.linked || 0}</b> liée(s) automatiquement</span><span class="small">📨 <b>${st.asked || 0}</b> demande(s) envoyée(s)</span><span class="small">✋ <b>${au.declined || 0}</b> refus (plus jamais redemandé)</span>${st.at ? `<span class="muted small">dernier passage ${fmtDate(st.at)}</span>` : ''}<span class="grow"></span>
      <button class="btn small" data-act="dcAutoRun" ${au.mode === 'off' ? 'disabled' : ''}>Lancer maintenant</button>${au.autoLinked ? `<button class="btn small danger" data-act="dcAutoUndo">Annuler les ${au.autoLinked} liaison(s) automatique(s)</button>` : ''}</div>
  </div>
  <div class="card" data-keep="fast"><h3>⚡ Liaison rapide</h3>
    <div class="grid cols-2" style="gap:18px">
      <div><b>1. Correspondances automatiques</b><p class="muted small">Le serveur compare les noms Discord avec les pseudos du jeu (sans tenir compte des majuscules, accents et symboles) et te propose les paires. Tu coches et tu lies tout d'un coup.</p><button class="btn primary" data-act="dcSuggest">Trouver les correspondances</button></div>
      <div><b>2. Coller une liste</b><p class="muted small">Une ligne par joueur : le pseudo du jeu, puis son identifiant Discord ou son @nom.</p><textarea id="dc-list" rows="4" style="width:100%" placeholder="Bravo 312345678901234567&#10;Charlie @charlie_dc"></textarea><button class="btn" data-act="dcImport">Vérifier la liste</button></div>
      <div><b>3. Bouton « Lier mon compte » sur Discord</b><p class="muted small">Le bot publie un message avec un bouton dans le salon de ton choix : chaque joueur clique, écrit son pseudo et accepte dans le jeu. Rien à faire de ton côté.</p><div class="row"><input id="dc-chan" maxlength="22" placeholder="ID du salon (clic droit → Copier l'identifiant)" value="${h(o.panel?.channel || '')}" style="width:280px"><button class="btn" data-act="dcPanel">${o.panel?.message ? 'Republier' : 'Publier'}</button></div>${o.panel?.message ? '<p class="muted small">✓ Message publié.</p>' : ''}</div>
      <div><b>4. Tous les membres du serveur Discord</b><p class="muted small">Pour que les correspondances couvrent tout le monde, pas seulement ceux qui ont déjà utilisé le bot. ${o.members ? `<b>${o.members}</b> membre(s) récupéré(s).` : 'Il faut activer « Server Members Intent » dans le Developer Portal (onglet Bot).'}</p><button class="btn" data-act="dcSync">Récupérer les membres</button></div>
    </div>${sugT}${impT}</div>`;
}
// bot Discord intégré (1.71) : réglages réservés au propriétaire
function discordBotCard(d) {
  if (d.available === false) return '';
  const st = !d.tokenSet ? '<span class="badge">jeton manquant</span>' : !d.enabled ? '<span class="badge">désactivé</span>' : d.connected ? '<span class="badge ok">connecté</span>' : '<span class="badge warn">connexion…</span>';
  return `<div class="card" data-section="dbot"><h3>Bot Discord</h3>
    <p class="muted small">Le bot tourne directement sur le serveur du jeu (plus besoin de laisser une fenêtre ouverte sur un PC). ${d.commands} commandes, dont <b>/register</b> pour lier un compte du jeu (le joueur confirme dans le jeu) et <b>/admin</b>, <b>/annonce</b> pour gérer le serveur à distance (comptes liés de l'équipe uniquement).</p>
    <dl class="kv"><dt>État</dt><dd>${st}${d.bot ? ' · ' + h(d.bot) : ''}</dd>
      <dt>Jeton</dt><dd>${d.tokenSet ? `enregistré (${h(d.tokenHint)})${d.fromEnv ? ' · variable DISCORD_BOT_TOKEN' : ''}` : 'aucun'}</dd>
      <dt>Commandes</dt><dd>${d.commands}${d.guildId ? ' · sur ton serveur Discord (immédiat)' : ' · partout (jusqu\'à 1 h la première fois)'}</dd>
      ${d.cleaned ? `<dt>Doublons supprimés</dt><dd>${d.cleaned} anciennes commandes (ancien bot)</dd>` : ''}
      <dt>Comptes liés</dt><dd>${d.linked}</dd><dt>Commandes traitées</dt><dd>${d.handled} depuis le démarrage</dd>
      ${d.linkRole ? `<dt>Rôle « compte lié »</dt><dd>${d.roleCheck ? (d.roleCheck.ok ? `<span class="badge ok">OK</span>${d.roleCheck.roleName ? ' · ' + h(d.roleCheck.roleName) : ''}` : `<span class="badge danger">à corriger</span><ul class="small" style="margin:4px 0 0 16px">${d.roleCheck.problems.map(x => `<li>${h(x)}</li>`).join('')}</ul>`) : '<span class="muted">pas encore vérifié</span>'}${d.roleSync ? `<div class="small muted">${d.roleSync.running ? 'En cours…' : 'Dernière distribution'} : ${d.roleSync.ok}/${d.roleSync.total} donné(s)${d.roleSync.notMember ? `, ${d.roleSync.notMember} pas sur le serveur` : ''}${d.roleSync.denied ? ', refusé par Discord' : ''}</div>` : ''}<div style="margin-top:6px"><button class="btn small" data-act="dbotRoles">Vérifier et donner le rôle à tous les comptes liés</button></div></dd>` : ''}
      ${d.lastError ? `<dt>Dernière erreur</dt><dd style="color:#ff8a8a">${h(d.lastError)}</dd>` : ''}</dl>
    <div class="field"><label>Jeton du bot</label><input id="dbot-token" type="password" maxlength="120" autocomplete="off" placeholder="${d.tokenSet ? 'laisser vide pour garder le jeton actuel' : 'Developer Portal → ton application → Bot → Reset Token'}"><div class="help">Collé ici seulement, jamais affiché ensuite. Ne le donne à personne (ni dans un chat).</div></div>
    <div class="row"><div class="field"><label>ID du serveur Discord (guilde)</label><input id="dbot-guild" value="${h(d.guildId || '')}" maxlength="22" placeholder="clic droit sur le serveur → Copier l'identifiant"><div class="help">Recommandé : les commandes apparaissent tout de suite sur ce serveur.</div></div>
      <div class="field"><label>ID du rôle « compte lié » (facultatif)</label><input id="dbot-role" value="${h(d.linkRole || '')}" maxlength="22" placeholder="Paramètres du serveur → Rôles → Copier l'identifiant"><div class="help">Donné automatiquement après /register. Le rôle du bot doit être au-dessus.</div></div></div>
    <div class="row"><div class="field"><label>Bonus Discord quotidien (Éclats, 0 = désactivé)</label><input id="dbot-daily" type="number" min="0" max="500" value="${d.dailyEclats}"></div>
      <label class="check"><input type="checkbox" id="dbot-on" ${d.enabled ? 'checked' : ''}> Bot activé</label></div>
    <div class="row" style="margin-top:10px"><button class="btn primary" data-act="dbotSave">Enregistrer</button><button class="btn" data-act="dbotReconnect">Reconnecter</button>${d.tokenSet && !d.fromEnv ? '<button class="btn danger" data-act="dbotClear">Retirer le jeton</button>' : ''}${d.invite ? `<a class="btn" href="${h(d.invite)}" target="_blank" rel="noopener">Inviter le bot sur un serveur</a>` : ''}</div>
    <details class="small" style="margin-top:10px"><summary>Comment faire ?</summary><ol><li>discord.com/developers/applications → ton application → onglet <b>Bot</b> → <b>Reset Token</b> → copie le jeton et colle-le ici.</li><li>Dans Discord : Paramètres → Avancés → active le <b>Mode développeur</b>, puis clic droit sur ton serveur → <b>Copier l'identifiant</b> → colle-le dans « ID du serveur ».</li><li>Enregistre : l'état passe à « connecté ». Clique sur « Inviter le bot » si le bot n'est pas encore sur ton serveur.</li><li>Si l'ancien bot (start.bat) tourne encore sur un PC, ferme-le : un seul bot doit répondre.</li></ol></details>
  </div>`;
}
function updCard(u) {
  const st = u.status, [cls, lab] = UPD_STATE[st?.state] || ['', st?.state || '?'];
  return `<div class="card"><h3>Mise à jour à distance</h3>
    ${!u.installed ? `<p class="muted">Le service de mise à jour à distance n'est pas encore installé sur le serveur. Dans le terminal du serveur, lance une seule fois :</p><pre class="code">sudo bash /opt/eclipse-git/scripts/installer-maj-auto.sh</pre>`
    : `<dl class="kv"><dt>Version en ligne</dt><dd>${h(u.version || '')}</dd>
      <dt>État</dt><dd><span class="badge ${cls}">${h(lab)}</span> ${h(st.msg || '')}</dd>
      <dt>Dernière vérification</dt><dd>${fmtDate(st.at)}</dd>
      <dt>Commit installé</dt><dd><code>${h((st.deployed || '—').slice(0, 7))}</code></dd>
      <dt>Dernier commit GitHub</dt><dd><code>${h((st.latest || '—').slice(0, 7))}</code> ${h(st.latestMsg || '')}</dd></dl>
      ${u.pending ? `<p><span class="badge warn">Demande envoyée</span> par ${h(u.pending.by)} ${fmtDate(u.pending.at)}${u.pending.force ? ' (forcée)' : ''} : le serveur va la traiter dans quelques secondes.</p>` : ''}
      ${lvl() >= 3 ? `<div class="row" style="margin-top:10px"><button class="btn primary" data-act="updNow" ${u.pending ? 'disabled' : ''}>Mettre à jour maintenant</button><label class="check small"><input type="checkbox" id="upd-force"> Forcer (même si des parties sont en cours, ou réessayer un commit en échec)</label></div>
      <p class="muted small">Sans « forcer », la mise à jour attend la fin des parties en cours. Le serveur vérifie aussi GitHub tout seul toutes les 5 minutes. Les comptes ne sont jamais touchés, et en cas d'échec l'ancienne version reste en place.</p>` : '<p class="muted small">Seul le propriétaire peut lancer une mise à jour.</p>'}`}
  </div>`;
}
const VIEWS = {
  dashboard: {
    title: 'Tableau de bord', live: true,
    async load() { const [hst, pk, wp, wk, sp] = await Promise.all([api('history'), api('peaks'), api('weapons'), api('report/week'), api('spectators')]); S.hist = hst.points; S.peaks = pk; S.wstats = wp; S.week = wk; S.specs = sp; },
    render() {
      const o = S.ov; if (!o) return '<div class="empty">Chargement…</div>';
      const k = (v, l, s = '') => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
      const hs = o.totals.kills ? Math.round(o.totals.headshots / o.totals.kills * 100) : 0;
      const tickCls = o.tick.avg > 20 ? 'bad' : o.tick.avg > 10 ? 'warn-t' : 'ok';
      const banner = (o.pendingRestart ? `<div class="banner warn">⟳ Redémarrage programmé par <b>${h(o.pendingRestart.by)}</b> : il aura lieu dès que plus aucune partie n'est en cours. ${lvl() >= 3 ? '<button class="btn small" data-act="restartCancel">Annuler</button>' : ''}</div>` : '')
        + (o.maintSchedule ? `<div class="banner warn">🛠 Maintenance programmée le ${fmtDate(o.maintSchedule.at)} (par ${h(o.maintSchedule.by)})${o.maintSchedule.msg ? ' : ' + h(o.maintSchedule.msg) : ''} ${lvl() >= 2 ? '<button class="btn small" data-act="maintCancel">Annuler</button>' : ''}</div>` : '');
      return banner + `<div class="grid kpis">
        ${k(o.online, 'Joueurs en ligne', `${o.guests} invité(s) · ${o.connections} connexion(s)`)}
        ${k(o.inGame, 'En partie', `${o.matches} partie(s) en cours`)}
        ${k(o.rooms, 'Salons ouverts')}
        ${k(o.accounts, 'Comptes inscrits', `+${o.newToday} aujourd'hui · ${o.staff} membre(s) du staff`)}
        ${k(o.peak, 'Pic de connexions', o.peakAt ? 'le ' + fmtDate(o.peakAt) : '')}
        ${k(fmtDur(o.uptime), 'Serveur en ligne depuis')}
        ${k(o.cpu + ' %', 'Processeur (jeu)', `charge ${o.load.join(' / ')} · ${o.cores} cœurs`)}
        ${k(fmtBytes(o.memory.rss), 'Mémoire du jeu', `système : ${fmtBytes(o.memory.total - o.memory.free)} / ${fmtBytes(o.memory.total)}`)}
        ${k(`<span class="${tickCls}">${o.tick.avg} ms</span>`, 'Calcul par tick', `max ${o.tick.max} ms · budget 33 ms`)}
        ${k(o.net.outKBs + ' Ko/s', 'Trafic sortant', `${o.net.outMsgs} msg/s envoyés · ${o.net.inMsgs} reçus`)}
        ${k(o.totals.matchesToday, 'Parties aujourd\'hui', `${o.totals.matches} depuis le début`)}
        ${k(o.totals.kills, 'Éliminations', `${hs} % à la tête`)}
        ${k(`<span class="${o.openReports ? 'bad' : ''}">${o.openReports}</span>`, 'Signalements ouverts')}
        ${k(o.activeBans, 'Bans actifs', `${o.activeMutes} silence(s) en cours`)}
      </div>
      <div class="grid cols-2" style="margin-top:14px">
        <div class="card" style="grid-column:1/-1"><h3>Joueurs connectés
          <span class="seg">${[[60, '1 h'], [360, '6 h'], [1440, '24 h']].map(([v, l]) => `<button data-act="range" data-v="${v}" class="${S.range === v ? 'active' : ''}">${l}</button>`).join('')}</span></h3>
          <canvas class="chart" id="ch-online"></canvas></div>
        <div class="card"><h3>Modes de jeu joués</h3>${bars(o.topModes)}</div>
        <div class="card"><h3>Cartes les plus jouées</h3>${bars(o.topMaps)}</div>
        <div class="card"><h3>Agents les plus choisis</h3>${bars(o.topAgents)}</div>
        <div class="card"><h3>Éliminations par arme</h3>${bars(o.topWeapons)}</div>
        <div class="card"><h3>Précision par arme</h3>${(S.wstats || []).length ? `<table><thead><tr><th>Arme</th><th>Éliminations</th><th>À la tête</th></tr></thead><tbody>${S.wstats.slice(0, 12).map(w => `<tr><td>${h(w.name)}</td><td>${w.kills}</td><td>${w.kills ? Math.round(w.hs / w.kills * 100) : 0} %</td></tr>`).join('')}</tbody></table>` : '<div class="muted small">Pas encore de données.</div>'}</div>
        <div class="card"><h3>Heures de pointe <span class="muted small">(moyenne de joueurs en ligne)</span></h3>${S.peaks?.samples ? `<div class="hours">${S.peaks.hours.map((v, i) => { const mx = Math.max(1, ...S.peaks.hours); return `<div title="${i} h : ${v}"><i style="height:${Math.round(v / mx * 100)}%"></i><span>${i % 3 === 0 ? i : ''}</span></div>`; }).join('')}</div>` : '<div class="muted small">Les données s\'accumulent minute par minute.</div>'}</div>
        <div class="card"><h3>Rapport des 7 derniers jours</h3>${S.week ? `<dl class="kv"><dt>Nouveaux comptes</dt><dd>${S.week.newAccounts}</dd><dt>Joueurs actifs</dt><dd>${S.week.active}</dd><dt>Parties</dt><dd>${S.week.matches}</dd><dt>Pic de connexions</dt><dd>${S.week.peak}</dd><dt>Signalements</dt><dd>${S.week.reports}</dd><dt>Bans</dt><dd>${S.week.bans}</dd><dt>Meilleurs joueurs</dt><dd>${S.week.top.map(t => `${h(t.name)} <span class="muted small">(${t.xp} XP)</span>`).join(', ') || '—'}</dd></dl>` : ''}</div>
        <div class="card"><h3>Dernières sanctions</h3>${o.recentSanctions?.length ? `<table><tbody>${o.recentSanctions.map(a => `<tr><td class="small">${fmtDate(a.t)}</td><td><b>${h(a.action)}</b><div class="muted small">${h(a.detail)}</div></td><td class="small">${h(a.by)}</td></tr>`).join('')}</tbody></table>` : '<div class="muted small">Aucune sanction récente.</div>'}</div>
        <div class="card"><h3>Observations en cours</h3>${S.specs?.length ? S.specs.map(x => `<div class="small">👁 <b>${h(x.staff)}</b> observe <b>${h(x.target)}</b> <span class="muted">(${h(x.room)})</span></div>`).join('') : '<div class="muted small">Personne n\'observe de partie.</div>'}</div>
        <div class="card"><h3>Glissades et viseurs</h3>${o.usage ? `<dl class="kv"><dt>Glissades</dt><dd>${o.usage.slides.toLocaleString('fr-FR')} <span class="muted small">(${o.usage.matches ? (o.usage.slides / o.usage.matches).toFixed(1) : 0} par partie)</span></dd><dt>Tirs au viseur</dt><dd>${o.usage.adsShots.toLocaleString('fr-FR')} <span class="muted small">(${o.usage.matches ? (o.usage.adsShots / o.usage.matches).toFixed(1) : 0} par partie)</span></dd></dl>` : ''}</div>
        <div class="card"><h3>Inscriptions par jour</h3>${bars(o.regsByDay.map(([d, v]) => ({ label: d.slice(5).split('-').reverse().join('/'), value: v })))}</div>
        <div class="card"><h3>Parties par jour</h3>${bars(o.matchesByDay.map(([d, v]) => ({ label: d.slice(5).split('-').reverse().join('/'), value: v })))}</div>
        <div class="card" style="grid-column:1/-1"><h3>Serveur</h3><dl class="kv">
          <dt>Version du jeu</dt><dd>${h(o.version)}</dd><dt>Node.js</dt><dd>${h(o.node)}</dd>
          <dt>Système</dt><dd>${h(o.platform)}</dd><dt>Machine</dt><dd>${h(o.hostname)}</dd>
          <dt>Maintenance</dt><dd>${o.maintenance ? '<span class="badge danger">ACTIVE</span>' : '<span class="badge ok">non</span>'}</dd></dl></div>
      </div>`;
    },
    after() {
      const c = $('ch-online'); if (!c) return;
      const since = Date.now() - S.range * 60000;
      const pts = S.hist.filter(p => p.t >= since);
      lineChart(c, [
        { label: 'En ligne', color: '#8b5cff', points: pts.map(p => ({ t: p.t, v: p.online })) },
        { label: 'En partie', color: '#19e3c4', points: pts.map(p => ({ t: p.t, v: p.inGame })) },
      ]);
    },
  },

  players: {
    title: 'Joueurs connectés', live: true,
    async load() { S.players = await api('players'); },
    render() {
      return `<div class="toolbar"><input class="grow" data-input="playerQ" placeholder="Rechercher un joueur, une IP, un salon…" value="${h(S.playerQ || '')}"><span class="muted" id="pl-count"></span>${lvl() >= 2 ? '<button class="btn small" data-act="trollSelf" title="Le jeu doit être ouvert avec ton compte">😜 Tester une blague sur moi</button>' : ''}</div><div id="list"></div>`;
    },
    update() {
      const q = (S.playerQ || '').toLowerCase();
      const rows = S.players.filter(p => !q || p.name.toLowerCase().includes(q) || String(p.ip).includes(q) || (p.room?.name || '').toLowerCase().includes(q));
      $('pl-count').textContent = `${rows.length} / ${S.players.length} joueur(s)`;
      $('list').innerHTML = rows.length ? `<div class="tbl-wrap"><table><thead><tr><th>Joueur</th><th>IP</th><th>Salon</th><th>En partie</th><th>Connecté depuis</th><th>Actions</th></tr></thead><tbody>
        ${rows.map(p => `<tr>
          <td><b>${h(p.name)}</b> ${p.guest ? '<span class="badge guest">Invité</span>' : roleBadge(p.role)} ${p.muted ? '<span class="badge danger">Silence</span>' : ''}</td>
          <td class="muted">${h(p.ip)}</td>
          <td>${p.room ? `<a data-act="openRoom" data-id="${h(p.room.id)}">${h(p.room.name)}</a> <span class="badge ${p.room.state === 'playing' ? 'live' : 'lobby'}">${p.room.state === 'playing' ? 'EN JEU' : 'LOBBY'}</span>` : '<span class="muted">Menu</span>'}</td>
          <td>${p.match ? `${p.match.kills}/${p.match.deaths}/${p.match.assists} · ${p.match.alive ? `<span class="ok">${p.match.hp} PV</span>` : '<span class="bad">mort</span>'} · ${h(AGENTS[p.match.agent]?.name || '')}` : '<span class="muted">—</span>'}</td>
          <td>${fmtDur((Date.now() - p.since) / 1000)}</td>
          <td><div class="acts">
            ${p.match ? `<button class="btn small" data-act="watch" data-id="${h(p.id)}" title="Observer sa partie de son point de vue (invisible)">👁 Regarder</button>` : ''}
            <button class="btn small" data-act="pm" data-id="${h(p.id)}" data-name="${h(p.name)}">Message</button>
            <button class="btn small" data-act="kick" data-id="${h(p.id)}" data-name="${h(p.name)}">Expulser</button>
            <button class="btn small" data-act="mute" data-id="${h(p.id)}" data-name="${h(p.name)}">Silence</button>
            <button class="btn small danger" data-act="ban" data-id="${h(p.id)}" data-name="${h(p.name)}">Bannir</button>
            ${p.match?.alive ? `<button class="btn small" data-act="slay" data-id="${h(p.id)}" data-name="${h(p.name)}">Éliminer</button>` : ''}
            ${lvl() >= 2 ? `<button class="btn small" data-act="troll" data-id="${h(p.id)}" data-name="${h(p.name)}">😜 Blague</button>` : ''}
            ${p.account ? `<button class="btn small ghost" data-act="openAccount" data-name="${h(p.name)}">Fiche</button>` : ''}
          </div></td></tr>`).join('')}</tbody></table></div>` : '<div class="tbl-wrap"><div class="empty">Aucun joueur connecté.</div></div>';
    },
  },

  accounts: {
    title: 'Comptes', live: false,
    async load() {
      const a = S.acc;
      a.data = await api(`accounts?q=${encodeURIComponent(a.q)}&sort=${a.sort}&dir=${a.dir}&page=${a.page}&filter=${a.filter}`);
    },
    render() {
      const a = S.acc;
      return `<div class="toolbar">
        <input class="grow" data-input="accQ" placeholder="Rechercher un pseudo…" value="${h(a.q)}">
        <span class="seg">${[['all', 'Tous'], ['online', 'En ligne'], ['staff', 'Staff'], ['banned', 'Bannis']].map(([v, l]) => `<button data-act="accFilter" data-v="${v}" class="${a.filter === v ? 'active' : ''}">${l}</button>`).join('')}</span>
        ${lvl() >= 2 ? '<button class="btn small" data-act="exportAccounts">⇩ Export CSV</button>' : ''}
      </div><div id="list"></div>`;
    },
    update() {
      const a = S.acc, d = a.data; if (!d) return;
      const th = (k, l) => `<th class="sort" data-act="accSort" data-k="${k}">${l}${a.sort === k ? (a.dir === 'asc' ? ' ▲' : ' ▼') : ''}</th>`;
      $('list').innerHTML = `<div class="tbl-wrap"><table><thead><tr>${th('name', 'Pseudo')}${th('role', 'Rôle')}${th('created', 'Inscrit le')}${th('eclats', 'Éclats')}${th('matches', 'Parties')}${th('wins', 'Victoires')}${th('kills', 'Élim.')}<th>K/D</th>${th('skins', 'Skins')}<th>Statut</th></tr></thead><tbody>
        ${d.rows.map(r => `<tr class="click" data-act="openAccount" data-name="${h(r.name)}">
          <td><b>${h(r.name)}</b> ${tagBadges(r.tags)}</td><td>${roleBadge(r.role) || '<span class="muted">Joueur</span>'}</td><td>${fmtDay(r.created)}</td><td>${r.eclats}</td><td>${r.matches}</td><td>${r.wins}</td><td>${r.kills}</td><td>${kd(r.kills, r.deaths)}</td><td>${r.skins}/${SKINS.length}</td>
          <td>${r.online ? '<span class="badge live">En ligne</span>' : ''} ${r.banned ? '<span class="badge danger">Banni</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="10" class="empty">Aucun compte trouvé.</td></tr>'}
        </tbody></table></div>
        <div class="pager"><span class="muted">${d.total} compte(s) · page ${d.page}/${d.pages}</span>
          <button class="btn small" data-act="accPage" data-v="${d.page - 1}" ${d.page <= 1 ? 'disabled' : ''}>◀</button>
          <button class="btn small" data-act="accPage" data-v="${d.page + 1}" ${d.page >= d.pages ? 'disabled' : ''}>▶</button></div>`;
    },
  },

  rooms: {
    title: 'Salons & parties', live: true,
    async load() { S.rooms = await api('rooms'); },
    render() { return `<div class="toolbar">${lvl() >= 2 ? '<button class="btn primary small" data-act="roomCreate">＋ Créer un salon officiel</button>' : ''}<span class="muted" id="rm-count"></span></div><div id="list"></div>`; },
    update() {
      $('rm-count').textContent = `${S.rooms.length} salon(s) · ${S.rooms.filter(r => r.match).length} partie(s) en cours`;
      $('list').innerHTML = S.rooms.length ? `<div class="tbl-wrap"><table><thead><tr><th>Salon</th><th>Mode</th><th>Carte</th><th>État</th><th>Manche</th><th>Score</th><th>Chrono</th><th>Joueurs</th><th>Hôte</th><th></th></tr></thead><tbody>
        ${S.rooms.map(r => `<tr class="click" data-act="openRoom" data-id="${h(r.id)}">
          <td><b>${h(r.name)}</b> ${r.official ? '<span class="badge admin">Officiel</span>' : ''} ${r.quick ? '<span class="badge">Duel rapide</span>' : ''}</td>
          <td>${MODE[r.mode]}</td><td>${h(r.map)}</td>
          <td>${r.match ? `<span class="badge live">${PHASE[r.match.phase] || r.match.phase}</span>${r.match.paused ? ' <span class="badge danger">PAUSE</span>' : ''}` : '<span class="badge lobby">Lobby</span>'}</td>
          <td>${r.match && !isFfa(r.mode) ? r.match.round : '—'}</td>
          <td>${r.match && !isFfa(r.mode) ? `${r.match.score.alpha} – ${r.match.score.beta}` : '—'}</td>
          <td>${r.match ? fmtDur(r.match.timer) : '—'}</td>
          <td>${r.humans} <span class="muted">+ ${r.bots} bot(s) / ${r.max}</span></td><td>${h(r.host)}</td>
          <td><button class="btn small">Gérer</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="tbl-wrap"><div class="empty">Aucun salon ouvert.</div></div>';
    },
  },

  moderation: {
    title: 'Modération', live: true,
    async load() {
      const [bans, mutes, reports, filter, names] = await Promise.all([api('bans'), api('mutes'), api('reports'), api('filter'), api('names')]);
      Object.assign(S, { bans, mutes, reports, filterWords: filter.words, nameWords: names.words });
    },
    render() {
      const open = (S.reports || []).filter(r => !r.resolved).length;
      return `<div class="tabs">${[['bans', `Bans (${S.bans?.length || 0})`], ['mutes', `Silences (${S.mutes?.length || 0})`], ['reports', `Signalements${open ? ` (${open})` : ''}`], ['filter', 'Filtre de mots'], ['names', 'Pseudos interdits']].map(([v, l]) => `<button data-act="modTab" data-v="${v}" class="${S.modTab === v ? 'active' : ''}">${l}</button>`).join('')}</div><div id="list"></div>`;
    },
    update() {
      const t = S.modTab;
      let html = '';
      if (t === 'bans') html = `<div class="toolbar"><button class="btn primary small" data-act="newBan">＋ Nouveau ban</button>${lvl() >= 2 ? '<button class="btn small" data-act="exportBans">⇩ Bans (CSV)</button><button class="btn small" data-act="exportReports">⇩ Signalements (CSV)</button>' : ''}<span class="muted small">Les bans temporaires se lèvent automatiquement à expiration.</span></div>
        <div class="tbl-wrap"><table><thead><tr><th>Cible</th><th>Type</th><th>Raison</th><th>Par</th><th>Le</th><th>Expire</th><th></th></tr></thead><tbody>
        ${S.bans.map(b => `<tr><td><b>${h(b.label)}</b></td><td>${b.type === 'ip' ? 'Adresse IP' : 'Compte'}</td><td>${h(b.reason)}</td><td>${h(b.by)}</td><td>${fmtDate(b.at)}</td><td>${until(b.until)}</td>
          <td><button class="btn small" data-act="unban" data-id="${h(b.id)}" data-name="${h(b.label)}">Débannir</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Aucun ban actif.</td></tr>'}</tbody></table></div>`;
      if (t === 'mutes') html = `<div class="toolbar"><button class="btn primary small" data-act="newMute">＋ Réduire un compte au silence</button></div>
        <div class="tbl-wrap"><table><thead><tr><th>Joueur</th><th>Raison</th><th>Par</th><th>Le</th><th>Expire</th><th></th></tr></thead><tbody>
        ${S.mutes.map(m => `<tr><td><b>${h(m.label)}</b> ${m.key.startsWith('guest:') ? '<span class="badge guest">Invité</span>' : ''}</td><td>${h(m.reason)}</td><td>${h(m.by)}</td><td>${fmtDate(m.at)}</td><td>${until(m.until)}</td>
          <td><button class="btn small" data-act="unmute" data-id="${h(m.id)}" data-name="${h(m.label)}">Lever</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">Personne n\'est réduit au silence.</td></tr>'}</tbody></table></div>`;
      if (t === 'reports') {
        const rows = S.reports.filter(r => S.reportFilter === 'all' || !r.resolved);
        html = `<div class="toolbar"><span class="seg">${[['open', 'À traiter'], ['all', 'Tous']].map(([v, l]) => `<button data-act="reportFilter" data-v="${v}" class="${S.reportFilter === v ? 'active' : ''}">${l}</button>`).join('')}</span>
          <span class="muted small">Les joueurs signalent depuis le jeu (bouton ⚑ du salon, menu pause, profil) ou avec <b>/signaler pseudo raison</b>.</span></div>
          <div class="tbl-wrap"><table><thead><tr><th>Le</th><th>De</th><th>Contre</th><th>Motif</th><th>Détails</th><th>Preuves</th><th>Statut</th><th></th></tr></thead><tbody>
          ${rows.map(r => {
            const n = S.reports.filter(x => x.target?.toLowerCase() === r.target?.toLowerCase()).length;
            const ev = r.evidence;
            const proofs = [ev ? `En partie : ${ev.kills}/${ev.deaths}, ${ev.kills ? Math.round(ev.hs / ev.kills * 100) : 0} % tête, ${ev.shots ? Math.round(ev.hits / ev.shots * 100) : 0} % précision, ${ev.dmg} dégâts${ev.strikes ? `, <b class="bad">${ev.strikes} alerte(s) de mouvement</b>` : ''}` : '',
              r.suspect ? `<b class="bad">${r.suspect} alerte(s) anti-triche</b>` : '',
              r.chat?.length ? `<details><summary>${r.chat.length} message(s) récents</summary>${r.chat.map(m => `<div class="small">${fmtTime(m.t)} · ${h(m.text)}</div>`).join('')}</details>` : ''].filter(Boolean).join('<br>');
            return `<tr><td>${fmtDate(r.t)}</td><td>${h(r.from)}</td><td><b>${h(r.target)}</b>${n > 1 ? ` <span class="badge danger">${n} signalements</span>` : ''}</td><td><span class="badge ${r.category === 'cheat' ? 'danger' : ''}">${h(REPORT_REASONS[r.category] || 'Autre')}</span></td><td>${h(r.reason || '—')}<div class="muted small">${h(r.room)}</div></td><td class="small">${proofs || '<span class="muted">—</span>'}</td>
            <td>${r.resolved ? '<span class="badge ok">Traité</span>' : '<span class="badge danger">À traiter</span>'}</td>
            <td><div class="acts">${r.resolved ? `<button class="btn small" data-act="reportReopen" data-id="${h(r.id)}">Rouvrir</button>` : `<button class="btn small" data-act="reportResolve" data-id="${h(r.id)}">Marquer traité</button>`}
              ${r.targetAccount ? `<button class="btn small ghost" data-act="openAccount" data-name="${h(r.target)}">Fiche</button><button class="btn small" data-act="accWarn" data-name="${h(r.target)}">Avertir</button>` : ''}
              <button class="btn small danger" data-act="reportBan" data-name="${h(r.target)}">Sanctionner</button>
              ${lvl() >= 2 ? `<button class="btn small ghost" data-act="reportDelete" data-id="${h(r.id)}">Supprimer</button>` : ''}</div></td></tr>`;
          }).join('') || '<tr><td colspan="8" class="empty">Aucun signalement.</td></tr>'}</tbody></table></div>`;
      }
      if (t === 'names') html = `<div class="card"><h3>Mots interdits dans les pseudos</h3>
        <p class="muted small">Un mot par ligne (2 caractères minimum). Un pseudo qui contient l'un de ces mots est refusé à l'inscription. Les comptes existants ne sont pas modifiés (utilise « Renommer » dans leur fiche).</p>
        <div class="field"><textarea id="name-words" style="min-height:200px" ${lvl() < 2 ? 'readonly' : ''}>${h((S.nameWords || []).join('\n'))}</textarea></div>
        ${lvl() >= 2 ? '<button class="btn primary" data-act="namesSave">Enregistrer</button>' : ''}</div>`;
      if (t === 'filter') html = `<div class="card"><h3>Mots filtrés dans le chat</h3>
        <p class="muted small">Un mot ou une expression par ligne. Ils sont remplacés par des étoiles dans le chat ; l'original reste visible ici dans le journal du chat.</p>
        <div class="field"><textarea id="filter-words" style="min-height:240px" ${lvl() < 2 ? 'readonly' : ''}>${h((S.filterWords || []).join('\n'))}</textarea></div>
        ${lvl() >= 2 ? '<button class="btn primary" data-act="filterSave">Enregistrer le filtre</button>' : '<span class="muted small">Seuls les administrateurs peuvent modifier le filtre.</span>'}</div>
        <div class="card" style="margin-top:14px"><h3>Tester un message</h3><p class="muted small">Vérifie ce que le filtre ferait d'un message (filtre enregistré), sans rien envoyer.</p>
        <div class="row"><input id="ft-text" class="grow" maxlength="300" placeholder="Écris un message à tester…"><button class="btn" data-act="filterTest">Tester</button></div><div id="ft-out" class="small" style="margin-top:8px"></div></div>`;
      $('list').innerHTML = html;
    },
    keepWhileEditing: true,
  },

  chat: {
    title: 'Chat en direct', live: true,
    async load(full) {
      const last = full ? 0 : (S.chat[S.chat.length - 1]?.id || 0);
      const rows = await api(`chat?since=${last}&q=${encodeURIComponent(S.chatQ)}&room=${encodeURIComponent(S.chatRoom)}`);
      S.chatNew = rows; S.chat = full ? rows : S.chat.concat(rows).slice(-1000);
      if (full) S.rooms = await api('rooms');
    },
    render() {
      return `<div class="toolbar"><input class="grow" data-input="chatQ" placeholder="Rechercher un message ou un joueur…" value="${h(S.chatQ)}">
        <select data-input="chatRoom"><option value="">Tous les salons</option>${S.rooms.map(r => `<option value="${h(r.id)}" ${S.chatRoom === r.id ? 'selected' : ''}>${h(r.name)}</option>`).join('')}</select>
        ${lvl() >= 2 ? '<button class="btn small danger" data-act="chatClear">Vider le journal</button>' : ''}</div>
        <div class="feed" id="feed"></div>`;
    },
    update(full) {
      const feed = $('feed'); if (!feed) return;
      const atBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
      const line = m => `<div class="ln"><span class="tm">${fmtTime(m.t)}</span><span class="small muted">${h(m.roomName)}</span>
        <span><b>${h(m.from)}</b> : ${h(m.text)} ${m.original ? `<span class="badge danger" title="Message original : ${h(m.original)}">filtré</span>` : ''}</span>
        <span class="acts">${m.account ? `<button class="btn small" data-act="chatMute" data-name="${h(m.from)}">Silence</button><button class="btn small danger" data-act="chatBan" data-name="${h(m.from)}">Bannir</button>` : ''}</span></div>`;
      if (full) feed.innerHTML = S.chat.map(line).join('') || '<div class="empty">Aucun message pour le moment.</div>';
      else if (S.chatNew?.length) { if (feed.querySelector('.empty')) feed.innerHTML = ''; feed.insertAdjacentHTML('beforeend', S.chatNew.map(line).join('')); }
      if (atBottom || full) feed.scrollTop = feed.scrollHeight;
    },
    incremental: true,
  },

  announce: {
    title: 'Annonces', live: false,
    async load() { S.players = await api('players'); S.config = (await api('config')).config; S.schedule = await api('schedule'); },
    render() {
      return `<div class="grid cols-2">
        <div class="card" style="grid-column:1/-1"><h3>Annonces programmées</h3>
          <p class="muted small">Envoyées automatiquement à l'heure choisie à tous les joueurs connectés, une seule fois ou à intervalle régulier.</p>
          <div class="row"><div class="field" style="flex:2"><label>Message</label><input id="sc-text" maxlength="300" placeholder="Ex. : Tournoi dans 30 minutes, rejoignez le salon officiel !"></div>
            <div class="field"><label>Date et heure</label><input id="sc-at" type="datetime-local" value="${toLocalInput(Date.now() + 3600000)}"></div>
            <div class="field"><label>Répétition</label><select id="sc-rep"><option value="0">Une seule fois</option><option value="30">Toutes les 30 min</option><option value="60">Toutes les heures</option><option value="180">Toutes les 3 h</option><option value="1440">Tous les jours</option><option value="10080">Toutes les semaines</option></select></div></div>
          <button class="btn primary" data-act="schedAdd">Programmer</button>
          <div class="tbl-wrap" style="margin-top:12px"><table><thead><tr><th>Prochain envoi</th><th>Message</th><th>Répétition</th><th>Par</th><th></th></tr></thead><tbody>
          ${S.schedule.map(a => `<tr><td>${fmtDate(a.at)}</td><td>${h(a.text)}</td><td>${a.repeat ? `toutes les ${a.repeat >= 1440 ? a.repeat / 1440 + ' j' : a.repeat >= 60 ? a.repeat / 60 + ' h' : a.repeat + ' min'}` : 'une fois'}</td><td>${h(a.by)}</td><td><button class="btn small danger" data-act="schedDel" data-id="${h(a.id)}">Supprimer</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty">Aucune annonce programmée.</td></tr>'}</tbody></table></div></div>
        <div class="card"><h3>Annonce à tous les joueurs</h3>
          <p class="muted small">S'affiche immédiatement en haut de l'écran de tous les joueurs connectés, en jeu comme dans les menus.</p>
          <div class="field"><textarea id="bc-text" maxlength="300" placeholder="Ex. : Redémarrage du serveur dans 5 minutes !"></textarea></div>
          <button class="btn primary" data-act="broadcast">Envoyer à ${S.players.length} joueur(s)</button></div>
        <div class="card"><h3>Message du jour (MOTD)</h3>
          <p class="muted small">Bandeau affiché dans le menu JOUER pour tous les joueurs (y compris ceux qui se connectent plus tard).</p>
          <div class="field"><textarea id="motd-text" maxlength="300" placeholder="Ex. : Tournoi samedi à 20 h, inscriptions dans le chat !">${h(S.config.motd)}</textarea></div>
          <div class="row"><button class="btn primary" data-act="motdSave">Publier</button><button class="btn ghost" data-act="motdClear">Retirer</button></div></div>
        <div class="card"><h3>Message privé</h3>
          <div class="field"><label>Destinataire</label><select id="pm-to">${S.players.map(p => `<option value="${h(p.id)}">${h(p.name)}</option>`).join('') || '<option value="">Aucun joueur connecté</option>'}</select></div>
          <div class="field"><textarea id="pm-text" maxlength="300" placeholder="Ton message…"></textarea></div>
          <button class="btn primary" data-act="pmSend" ${S.players.length ? '' : 'disabled'}>Envoyer</button></div>
      </div>`;
    },
  },

  news: {
    title: 'Notes de mise à jour', live: false,
    async load() { S.news = await api('news'); },
    render() {
      return `<div class="toolbar"><button class="btn small" data-act="newsAdd">＋ Nouvelle note</button><button class="btn primary small" data-act="newsSave">Enregistrer et publier</button>
        <span class="muted small">Affichées dans le launcher (onglet NOTES DE MISE À JOUR). La première note est la plus récente.</span></div>
        <div id="news-list">${S.news.map((n, i) => `<div class="news-ed" data-i="${i}">
          <div class="hd"><button class="btn small ghost" data-act="newsUp" data-i="${i}" ${i ? '' : 'disabled'}>▲</button><button class="btn small ghost" data-act="newsDown" data-i="${i}" ${i < S.news.length - 1 ? '' : 'disabled'}>▼</button><button class="btn small danger" data-act="newsDel" data-i="${i}">Supprimer</button></div>
          <div class="row"><div class="field" style="max-width:120px"><label>Version</label><input data-f="version" value="${h(n.version)}" maxlength="12"></div>
            <div class="field" style="max-width:180px"><label>Date</label><input type="date" data-f="date" value="${h(n.date)}"></div>
            <div class="field"><label>Titre</label><input data-f="title" value="${h(n.title)}" maxlength="120"></div></div>
          <div class="field"><label>Points (un par ligne)</label><textarea data-f="items">${h((n.items || []).join('\n'))}</textarea></div></div>`).join('') || '<div class="empty card">Aucune note. Ajoute la première !</div>'}</div>`;
    },
  },

  config: {
    title: 'Configuration', live: false,
    async load() { const [r, hist] = await Promise.all([api('config'), api('config/history')]); S.config = r.config; S.weaponDefaults = r.weaponDefaults; S.weapons = r.weapons; S.cfgHist = hist; },
    render() {
      const c = S.config;
      const chk = (k, l, help = '') => `<label class="check"><input type="checkbox" data-k="${k}" ${c[k] ? 'checked' : ''}> ${l}</label>${help ? `<div class="muted small" style="margin:-6px 0 10px 26px">${help}</div>` : ''}`;
      const num = (k, l, min, max, step = 1, help = '') => `<div class="field"><label>${l}</label><input type="number" data-k="${k}" value="${c[k]}" min="${min}" max="${max}" step="${step}">${help ? `<div class="help">${help}</div>` : ''}</div>`;
      return `<div class="grid cols-2">
        <div class="card" data-section="access"><h3>Accès au serveur</h3>
          ${chk('maintenance', 'Mode maintenance', 'Expulse tous les joueurs (sauf le staff) et bloque les connexions.')}
          <div class="field"><label>Message de maintenance</label><input data-k="maintenanceMsg" value="${h(c.maintenanceMsg)}" maxlength="200"></div>
          ${chk('registrationOpen', 'Inscriptions ouvertes')}
          ${chk('guestsAllowed', 'Connexion en invité autorisée')}
          ${chk('guestRooms', 'Les invités peuvent créer des salons')}
          ${chk('chatEnabled', 'Chat activé', 'Si désactivé, seul le staff peut écrire.')}
          <div class="row">${num('maxPlayers', 'Joueurs connectés max', 1, 5000)}${num('maxRooms', 'Salons max', 1, 500)}</div>
          <button class="btn primary" data-act="cfgSave" data-section="access">Enregistrer</button></div>
        <div class="card" data-section="eco"><h3>Économie</h3>
          ${num('rewardMul', 'Multiplicateur d\'Éclats gagnés', 0, 10, 0.1, '2 = événement « Éclats doublés ». 0 = aucune récompense.')}
          ${num('startEclats', 'Éclats offerts à l\'inscription', 0, 100000)}
          <button class="btn primary" data-act="cfgSave" data-section="eco">Enregistrer</button>
          <h3 style="margin-top:22px">Durées des manches (secondes)</h3>
          <div class="row">${num('buyTime', 'Achat (Assaut)', 5, 120)}${num('roundTime', 'Manche (Assaut)', 20, 600)}${num('fuseTime', 'Noyau posé', 10, 180)}</div>
          <div class="row">${num('duelBuyTime', 'Achat (Duel)', 3, 60)}${num('duelRoundTime', 'Manche (Duel)', 15, 600)}</div>
          ${chk('slide', 'Glissade autorisée (s\'accroupir en courant)', 'Décoche pour la désactiver dans les nouvelles parties.')}
          ${chk('wallJump', 'Saut mural autorisé', 'En l\'air contre un mur : Espace pour rebondir (2 fois max avant de toucher le sol). Nouvelles parties.')}
          ${chk('creatorCodes', 'Codes créateur activés', 'Les joueurs qui soutiennent un créateur lui reversent 50 % de leurs achats de skins.')}
          ${num('creatorDailyCap', 'Plafond d\'Éclats gagnés par créateur et par jour', 0, 1000000, 100)}
          <p class="muted small">S'applique aux nouvelles manches, sans redémarrage.</p>
          <button class="btn primary" data-act="cfgSave" data-section="eco">Enregistrer</button></div>
        <div class="card" style="grid-column:1/-1"><h3>Équilibrage des armes</h3>
          <p class="muted small">Dégâts par balle (par plomb pour le Brute) et multiplicateur de tir à la tête. Appliqué immédiatement par le serveur.</p>
          <div class="tbl-wrap"><table><thead><tr><th>Arme</th><th>Type</th><th>Dégâts</th><th>× Tête</th><th>Par défaut</th><th></th></tr></thead><tbody>
          ${Object.entries(S.weapons).map(([id, w]) => { const d = S.weaponDefaults[id]; const mod = w.damage !== d.damage || w.headMul !== d.headMul; return `<tr data-w="${id}">
            <td><b>${h(w.name)}</b> ${mod ? '<span class="badge admin">modifiée</span>' : ''}</td><td>${h(w.type)}</td>
            <td><input type="number" data-wf="damage" value="${w.damage}" min="1" max="300" style="width:80px"></td>
            <td><input type="number" data-wf="headMul" value="${w.headMul}" min="1" max="6" step="0.1" style="width:80px"></td>
            <td class="muted">${d.damage} · ×${d.headMul}</td><td>${mod ? `<button class="btn small ghost" data-act="wReset" data-id="${id}">Rétablir</button>` : ''}</td></tr>`; }).join('')}
          </tbody></table></div><div style="margin-top:10px"><button class="btn primary" data-act="weaponsSave">Enregistrer l'équilibrage</button></div></div>
        <div class="card" data-section="chatcfg"><h3>Chat et sanctions automatiques</h3>
          ${num('slowMode', 'Mode lent (secondes entre deux messages, 0 = désactivé)', 0, 120)}
          ${chk('blockLinks', 'Bloquer les liens dans le chat', 'Empêche la publicité et les liens piégés (le staff peut toujours en envoyer).')}
          ${chk('autoMute', 'Silence automatique', 'Après plusieurs messages filtrés ou liens en 10 minutes.')}
          <div class="row">${num('autoMuteThreshold', 'Infractions avant silence', 1, 20)}${num('autoMuteMinutes', 'Durée du silence (min)', 1, 1440)}</div>
          ${num('warnBanAt', 'Avertissements avant ban automatique de 24 h (0 = jamais)', 0, 20)}
          <button class="btn primary" data-act="cfgSave" data-section="chatcfg">Enregistrer</button></div>
        <div class="card" data-section="acdiscord"><h3>Anti-triche et alertes Discord</h3>
          ${chk('anticheat', 'Anti-triche activé', 'Contrôle des déplacements impossibles et des statistiques de fin de partie. Aussi pilotable depuis l\'onglet Anti-triche.')}
          ${num('acStrikes', 'Infractions de déplacement avant alerte', 2, 50, 1, 'Plus bas = plus sensible (plus de fausses alertes en cas de mauvaise connexion).')}
          <div class="field"><label>Clé de l'API du bot Discord</label><input data-k="botApiKey" value="${h(c.botApiKey || '')}" maxlength="100" placeholder="au moins 24 caractères (vide = API désactivée)" autocomplete="off"><div class="help">À recopier dans le fichier .env du bot (ECLIPSE_API_KEY). Garde-la secrète.</div></div>
          ${chk('alertSuspectLogin', 'Prévenir le staff quand un compte « Surveillé » ou « Suspect » se connecte')}
          <div class="field"><label>Webhook Discord</label><input data-k="discordWebhook" value="${h(c.discordWebhook || '')}" maxlength="300" placeholder="https://discord.com/api/webhooks/…"><div class="help">Dans Discord : Paramètres du salon → Intégrations → Webhooks → Nouveau webhook → Copier l'URL. Laisse vide pour désactiver.</div></div>
          ${chk('discordCheat', 'Alertes anti-triche')}${chk('discordReports', 'Signalements')}${chk('discordBans', 'Bans')}${chk('discordTournaments', 'Vainqueurs des tournois')}
          <div class="row"><button class="btn primary" data-act="cfgSave" data-section="acdiscord">Enregistrer</button><button class="btn" data-act="discordTest">Envoyer un message de test</button></div></div>
        <div class="card" data-section="regs"><h3>Inscriptions et bonus</h3>
          ${num('maxAccountsPerIp', 'Comptes créés au maximum par connexion (IP) en 24 h (0 = illimité)', 0, 50, 1, 'Limite les comptes multiples et le contournement des bans.')}
          ${chk('weekendXp', 'Bonus d\'XP du week-end (×1,5 le samedi et le dimanche)')}
          ${num('clanMinLevel', 'Niveau requis pour créer un clan', 1, 50, 1, '1 = tout le monde peut créer un clan dès l\'inscription.')}
          <button class="btn primary" data-act="cfgSave" data-section="regs">Enregistrer</button></div>
        <div class="card" data-section="fun"><h3>Blagues et événements</h3>
          ${chk('trollsOn', 'Blagues de l\'administrateur autorisées', 'Effets visuels temporaires envoyés depuis le panneau. Jamais en tournoi ni en duel classé.')}
          ${num('trollMax', 'Durée maximale d\'une blague (secondes)', 5, 120)}
          ${chk('eventBigHead', 'Événement « grosses têtes » (toutes les parties)')}${chk('eventLowGrav', 'Événement « gravité basse » (toutes les parties)')}${chk('eventTurbo', 'Événement « turbo » : vitesse ×1,3 (toutes les parties)')}
          <div class="field"><label>Message d'accueil des nouveaux comptes</label><input data-k="welcomeMsg" value="${h(c.welcomeMsg || '')}" maxlength="300" placeholder="Bienvenue sur ECLIPSE ! Rejoins notre Discord…"><div class="help">Envoyé en message privé juste après l'inscription. Vide = aucun message.</div></div>
          <p class="muted small">Les événements s'appliquent aux nouvelles parties.</p>
          <button class="btn primary" data-act="cfgSave" data-section="fun">Enregistrer</button></div>
        <div class="card" data-section="content"><h3>Contenu : agents, cartes et quêtes</h3>
          <div class="field"><label>Agents désactivés</label><input data-k="disabledAgents" value="${h(c.disabledAgents || '')}" maxlength="300" placeholder="ex. : vanta, orion"><p class="muted small">Identifiants séparés par des virgules : ${h(Object.keys(AGENTS).join(', '))}. Ils ne peuvent plus être choisis (ni par les bots).</p></div>
          <div class="field"><label>Cartes désactivées</label><input data-k="disabledMaps" value="${h(c.disabledMaps || '')}" maxlength="300" placeholder="ex. : temple"><p class="muted small">Identifiants : ${h(Object.keys(MAP_INFO).join(', '))}. Il reste toujours au moins une carte par mode.</p></div>
          ${num('questMul', 'Multiplicateur des récompenses de quêtes', 0, 5, 0.1, '1 = normal, 2 = Éclats et XP des quêtes doublés.')}
          ${lvl() >= 3 ? '<button class="btn" data-act="questsResetAll">Nouvelles quêtes pour tout le monde</button>' : ''}
          <button class="btn primary" data-act="cfgSave" data-section="content">Enregistrer</button></div>
        <div class="card" data-section="perf"><h3>Performances, sauvegardes et limites</h3>
          ${chk('perfAlerts', 'Alerter le staff quand le serveur ralentit', 'Message au staff connecté (et sur Discord si coché) quand le calcul du jeu dépasse le seuil pendant 15 s, ou si la mémoire dépasse 85 %. Au plus une alerte toutes les 10 minutes.')}
          ${num('perfTickMs', 'Seuil de lenteur (ms par image de jeu)', 5, 200, 1, 'Le budget est de 33 ms. 30 ms = le jeu commence à saccader.')}
          ${chk('discordPerf', 'Envoyer aussi ces alertes sur Discord')}
          ${chk('autoBackup', 'Sauvegarde automatique chaque jour', 'Comptes, clans, tournois et administration, copiés dans data/backups.')}
          ${num('backupKeep', 'Nombre de sauvegardes conservées', 1, 30)}
          <div class="row">${num('rateChat', 'Messages de chat d\'affilée (par joueur)', 2, 30, 1, 'Défaut : 5. Ensuite, environ 1 message par seconde.')}${num('rateSocial', 'Actions sociales d\'affilée', 4, 60, 1, 'Profil, clan, tournoi, cadeaux. Défaut : 12.')}</div>
          <button class="btn primary" data-act="cfgSave" data-section="perf">Enregistrer</button></div>
        <div class="card"><h3>Maintenance programmée</h3>
          ${c.maintenance ? '<p><span class="badge danger">MAINTENANCE ACTIVE</span> Désactive-la dans « Accès au serveur ».</p>' : ''}
          ${S.ov?.maintSchedule ? `<p>Prévue le <b>${fmtDate(S.ov.maintSchedule.at)}</b>${S.ov.maintSchedule.msg ? ' : ' + h(S.ov.maintSchedule.msg) : ''}</p><button class="btn" data-act="maintCancel">Annuler la maintenance prévue</button>`
            : `<p class="muted small">Les joueurs sont prévenus tout de suite, puis 10, 5 et 1 minute avant. Plus aucune partie ne peut commencer dans les 5 dernières minutes. À l'heure dite, la maintenance s'active et les joueurs (hors staff) sont déconnectés.</p>
          <div class="row"><div class="field"><label>Dans (minutes)</label><input type="number" id="mt-min" value="15" min="1" max="1440"></div><div class="field grow"><label>Message (facultatif)</label><input id="mt-msg" maxlength="200" placeholder="Mise à jour du jeu"></div></div>
          <button class="btn primary" data-act="maintSchedule">Programmer</button>`}</div>
        <div class="card" style="grid-column:1/-1"><h3>Historique des modifications de la configuration</h3>
          ${S.cfgHist?.length ? `<div class="tbl-wrap" style="max-height:340px"><table><thead><tr><th>Date</th><th>Par</th><th>Réglage</th><th>Avant</th><th>Après</th><th></th></tr></thead><tbody>${S.cfgHist.slice(0, 100).map(x => `<tr><td class="small">${fmtDate(x.t)}</td><td><b>${h(x.by)}</b></td><td>${h(x.label)}</td><td class="muted">${h(fmtCfg(x.old))}</td><td>${h(fmtCfg(x.new))}</td><td>${x.revertable ? `<button class="btn small ghost" data-act="cfgRevert" data-id="${h(x.id)}" data-label="${h(x.label)}" data-old="${h(fmtCfg(x.old))}">Remettre l'ancienne valeur</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="muted small">Aucune modification enregistrée pour l\'instant.</div>'}</div>
        <div class="card danger-zone"><h3>Zone sensible</h3>
          <p class="muted small">Remet à zéro les statistiques globales du tableau de bord (parties, éliminations, popularité). Les comptes ne sont pas touchés.</p>
          <button class="btn danger" data-act="statsReset">Réinitialiser les statistiques globales</button></div>
      </div>`;
    },
  },

  logs: {
    title: 'Journaux', live: true,
    async load(full) {
      if (S.logTab === 'audit') { S.audit = await api(`audit?q=${encodeURIComponent(S.auditQ || '')}&days=${S.auditDays || 0}`); return; }
      const last = full ? 0 : (S.logs[S.logs.length - 1]?.id || 0);
      const rows = await api(`logs?since=${last}&type=${S.logType}&q=${encodeURIComponent(S.logQ)}`);
      S.logsNew = rows; S.logs = full ? rows : S.logs.concat(rows).slice(-1500);
    },
    render() {
      const tabs = `<div class="tabs"><button data-act="logTab" data-v="events" class="${S.logTab === 'events' ? 'active' : ''}">Événements</button>${lvl() >= 2 ? `<button data-act="logTab" data-v="audit" class="${S.logTab === 'audit' ? 'active' : ''}">Actions du staff (audit)</button>` : ''}</div>`;
      if (S.logTab === 'audit') return tabs + '<div id="list"></div>';
      return tabs + `<div class="toolbar"><div class="chips"><span class="chip ${!S.logType ? 'on' : ''}" data-act="logType" data-v="">Tout</span>${Object.entries(LOG_TYPES).map(([k, l]) => `<span class="chip ${S.logType === k ? 'on' : ''}" data-act="logType" data-v="${k}">${l}</span>`).join('')}</div>
        <input class="grow" data-input="logQ" placeholder="Rechercher…" value="${h(S.logQ)}">${lvl() >= 2 ? '<button class="btn small" data-act="exportLogs">⇩ Exporter</button>' : ''}</div><div class="feed" id="feed"></div>`;
    },
    update(full) {
      if (S.logTab === 'audit') {
        const staff = [...new Set((S.audit || []).map(a => a.by))].sort();
        const rows = (S.audit || []).filter(a => !S.auditBy || a.by === S.auditBy);
        $('list').innerHTML = `<div class="toolbar"><label class="muted small">Membre du staff : <select data-input="auditBy"><option value="">Tous</option>${staff.map(n => `<option ${S.auditBy === n ? 'selected' : ''}>${h(n)}</option>`).join('')}</select></label>
          <label class="muted small">Période : <select data-input="auditDays">${[[0, 'Tout'], [1, '24 h'], [7, '7 jours'], [30, '30 jours']].map(([v, l]) => `<option value="${v}" ${+(S.auditDays || 0) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <input class="grow" data-input="auditQ" placeholder="Rechercher une action ou un joueur…" value="${h(S.auditQ || '')}"><span class="muted small">${rows.length} action(s)</span></div><div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Membre</th><th>Action</th><th>Détail</th></tr></thead><tbody>
          ${rows.map(a => `<tr><td>${fmtDate(a.t)}</td><td><b>${h(a.by)}</b></td><td>${h(a.action)}</td><td class="muted">${h(a.detail)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Aucune action enregistrée.</td></tr>'}</tbody></table></div>`;
        return;
      }
      const feed = $('feed'); if (!feed) return;
      const atBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
      const line = l => `<div class="ln"><span class="tm">${fmtTime(l.t)}</span><span class="ty ty-${l.type}">${LOG_TYPES[l.type] || l.type}</span><span>${h(l.text)}</span><span></span></div>`;
      if (full) feed.innerHTML = S.logs.map(line).join('') || '<div class="empty">Aucun événement.</div>';
      else if (S.logsNew?.length) { if (feed.querySelector('.empty')) feed.innerHTML = ''; feed.insertAdjacentHTML('beforeend', S.logsNew.map(line).join('')); }
      if (atBottom || full) feed.scrollTop = feed.scrollHeight;
    },
    incremental: true,
  },

  anticheat: {
    title: 'Anti-triche', live: true,
    async load() { [S.suspects, S.acCfg] = await Promise.all([api('suspects'), lvl() >= 2 ? api('config') : Promise.resolve(null)]); },
    render() { const on = S.acCfg ? S.acCfg.config?.anticheat !== false : true; return `<div class="card ac-switch ${on ? 'on' : 'off'}"><div><b>Anti-triche : ${on ? 'ACTIVÉ' : 'DÉSACTIVÉ'}</b><div class="muted small">${on ? 'Les déplacements impossibles (vitesse, vol, téléportation) sont bloqués et signalés, et les statistiques de fin de partie sont analysées.' : 'Plus aucun contrôle des déplacements ni des statistiques : à n\'utiliser que pour des tests, et à réactiver ensuite.'}</div></div>${lvl() >= 2 ? `<button class="btn ${on ? 'danger' : 'primary'}" data-act="acToggle" data-on="${on ? '0' : '1'}">${on ? 'Désactiver l\'anti-triche' : 'Réactiver l\'anti-triche'}</button>` : ''}</div><div class="toolbar"><span class="muted small">Joueurs ayant déclenché une alerte : déplacement impossible (vitesse, vol, téléportation) ou statistiques anormales en fin de partie (tirs à la tête, précision, éliminations sans mourir). Une alerte n'est pas une preuve : vérifie les signalements et le contexte avant de sanctionner.</span></div><div id="list"></div>`; },
    update() {
      $('list').innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>Joueur</th><th>Alertes</th><th>Dernière</th><th>Signalements</th><th>K/D</th><th>% tête</th><th>Précision</th><th>Dernières alertes</th><th></th></tr></thead><tbody>
        ${(S.suspects || []).map(s => `<tr><td><b>${h(s.name)}</b> ${s.account ? '' : '<span class="badge guest">Invité</span>'} ${s.online ? '<span class="badge live">En ligne</span>' : ''} ${s.banned ? '<span class="badge danger">Banni</span>' : ''}</td>
          <td><b class="${s.count >= 5 ? 'bad' : ''}">${s.count}</b></td><td>${fmtDate(s.last)}</td><td>${s.reports || 0}</td><td>${s.kd ?? '—'}</td><td>${s.hs != null ? s.hs + ' %' : '—'}</td><td>${s.acc != null ? s.acc + ' %' : '—'}</td>
          <td class="small">${s.alerts.slice(0, 3).map(a => `<div>${fmtDate(a.t)} — ${h(a.reason)}</div>`).join('')}</td>
          <td><div class="acts">${s.account ? `<button class="btn small ghost" data-act="openAccount" data-name="${h(s.name)}">Fiche</button><button class="btn small danger" data-act="accBan" data-name="${h(s.name)}">Bannir</button>` : ''}${s.cid ? `<button class="btn small" data-act="watch" data-id="${h(s.cid)}">👁 Regarder</button>` : ''}<button class="btn small ghost" data-act="suspectClear" data-key="${h(s.key)}">Effacer</button></div></td></tr>`).join('') || '<tr><td colspan="9" class="empty">Aucune alerte. 👍</td></tr>'}</tbody></table></div>`;
    },
  },

  tournaments: {
    title: 'Tournois', live: true,
    async load() { S.tours = (await api('tournaments')).list; },
    render() { return `<div class="toolbar">${lvl() >= 2 ? '<button class="btn" data-act="tourCreate">＋ Nouveau tournoi</button>' : ''}<span class="muted small">Duel 1v1 en tableau, ou Battle Royale (solo, duo, escouades) en série de parties avec classement aux points. Choix de la carte, inscriptions par toi ou par les joueurs, gestion complète de chaque tournoi.</span></div><div id="list"></div>`; },
    update() {
      const ST = { open: 'Inscriptions', running: 'En cours', done: 'Terminé', cancelled: 'Annulé' };
      $('list').innerHTML = (S.tours || []).map(t => `<div class="card" style="margin-bottom:14px"><div class="toolbar" style="margin:0 0 8px"><h3 style="margin:0">${h(t.name)}</h3><span class="badge">${ST[t.status]}</span>
          <span class="muted small">${t.count}/${t.size} joueurs · ${tFormat(t)} · ${t.prize} Éclats${t.locked ? ' · <b>inscriptions verrouillées</b>' : ''}${t.minLevel > 1 ? ` · niv. ${t.minLevel}+` : ''} · créé par ${h(t.by || '?')} le ${fmtDate(t.created)}${t.startAt && t.status === 'open' ? ` · départ ${fmtDate(t.startAt)}` : ''}</span><span class="grow"></span>
          ${lvl() >= 2 && t.status === 'open' ? `<button class="btn small" data-act="tourStart" data-id="${h(t.id)}">Lancer maintenant</button>` : ''}
          ${lvl() >= 2 && t.status !== 'cancelled' ? `<button class="btn small" data-act="tourEdit" data-id="${h(t.id)}">Modifier</button>` : ''}
          ${(t.status === 'open' || (t.status === 'running' && /^br/.test(t.mode || ''))) ? `<button class="btn small" data-act="tourAdd" data-id="${h(t.id)}">＋ Inscrire un joueur</button>` : ''}
          ${t.status === 'open' ? `<button class="btn small ghost" data-act="tourLock" data-id="${h(t.id)}" data-locked="${t.locked ? '' : '1'}">${t.locked ? 'Rouvrir les inscriptions' : 'Verrouiller les inscriptions'}</button>` : ''}
          ${t.status === 'open' || t.status === 'running' ? `<button class="btn small ghost" data-act="tourMsg" data-id="${h(t.id)}">📣 Message</button>` : ''}
          ${t.status === 'running' && /^br/.test(t.mode || '') ? `<button class="btn small" data-act="tourForce" data-id="${h(t.id)}">▶ Lancer la partie</button><button class="btn small ghost" data-act="tourReset" data-id="${h(t.id)}">↺ Relancer la partie</button>` : ''}
          ${lvl() >= 2 ? `<button class="btn small ghost" data-act="tourDup" data-id="${h(t.id)}">Dupliquer</button>` : ''}
          ${lvl() >= 2 && (t.status === 'open' || t.status === 'running') ? `<button class="btn small danger" data-act="tourCancel" data-id="${h(t.id)}">Annuler</button>` : ''}
          ${lvl() >= 2 && (t.status === 'done' || t.status === 'cancelled') ? `<button class="btn small ghost" data-act="tourDelete" data-id="${h(t.id)}">Supprimer</button>` : ''}</div>
        ${t.status === 'done' ? `<p>🏆 <b>${h(t.champion)}</b> · finaliste : ${h(t.runnerUp || '—')}</p>` : ''}${t.cancelReason ? `<p class="muted small">Annulé : ${h(t.cancelReason)}</p>` : ''}
        ${t.status === 'open' || t.status === 'running' ? `<p class="small">Inscrits : ${t.players.map(n => `<span class="chip">${h(n)} <a href="#" data-act="tourKick" data-id="${h(t.id)}" data-name="${h(n)}" title="Retirer / disqualifier">✕</a></span>`).join(' ') || '<span class="muted">aucun</span>'}</p>` : ''}
        ${t.standings?.length ? `<div class="small"><b>Classement</b> · ${t.games.map(g => `partie ${g.n} : ${{ wait: 'à venir', ready: 'ouverte', playing: 'en cours', done: 'terminée' }[g.status]}`).join(' · ')}<table><tbody>${t.standings.map(r => `<tr><td>${r.pos}</td><td>${h(r.name)}</td><td><b>${r.pts}</b> pts</td><td>${lvl() >= 2 && t.status === 'running' ? `<a href="#" data-act="tourPts" data-id="${h(t.id)}" data-name="${h(r.name)}">± points</a>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${t.rounds.length ? `<div class="tr-adm">${t.rounds.map(rd => `<div><div class="muted small"><b>${h(rd.name)}</b></div>${rd.matches.map(m => `<div class="tr-adm-m">${[m.p1, m.p2].map(n => n ? `<span class="${m.winner === n ? 'ok' : m.winner ? 'muted' : ''}">${h(n)}</span>${t.status === 'running' && m.p1 && m.p2 && !m.winner ? ` <a href="#" data-act="tourWinner" data-id="${h(t.id)}" data-match="${h(m.id)}" data-name="${h(n)}" title="Déclarer vainqueur">✓</a>` : ''}` : `<span class="muted">${m.bye ? 'exempté' : '—'}</span>`).join(' <span class="muted">vs</span> ')}${t.status === 'running' && m.p1 && m.p2 && !m.winner ? ` <a href="#" data-act="tourReset" data-id="${h(t.id)}" data-match="${h(m.id)}" title="Relancer ce match">↺</a>` : ''}${m.forfeit ? ' <span class="muted small">(forfait)</span>' : ''}${m.status === 'playing' ? ' <span class="badge live">en cours</span>' : ''}</div>`).join('')}</div>`).join('')}</div>` : ''}
      </div>`).join('') || '<div class="empty">Aucun tournoi. Crée le premier avec le bouton ci-dessus.</div>';
    },
  },

  clans: {
    title: 'Clans', live: false,
    async load() { S.clanData = (await api('clans')).clans; },
    render() { return `<div class="toolbar"><input class="grow" data-input="clanQ" placeholder="Rechercher un clan ou un membre…" value="${h(S.clanQ || '')}"><span class="muted small">Le chef et les officiers gèrent leur clan en jeu ; ici tu peux renommer un clan au nom inapproprié, retirer un membre ou dissoudre un clan.</span></div><div id="list"></div>`; },
    update() {
      const q = (S.clanQ || '').toLowerCase();
      const rows = (S.clanData || []).filter(c => !q || c.tag.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.members.some(m => m.name.toLowerCase().includes(q)));
      const role = { owner: '★ ', officer: '◆ ', member: '' };
      $('list').innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>#</th><th>Clan</th><th>Chef</th><th>Membres</th><th>XP</th><th>Victoires</th><th>Créé le</th><th></th></tr></thead><tbody>
        ${rows.map((c, i) => `<tr><td>${i + 1}</td><td><b>[${h(c.tag)}]</b> ${h(c.name)}${c.desc ? `<div class="muted small">${h(c.desc)}</div>` : ''}</td><td>${h(c.owner)}</td>
          <td class="small">${c.members.map(m => `<span>${role[m.role] || ''}${h(m.name)}${m.role !== 'owner' ? ` <a href="#" data-act="clanKick" data-tag="${h(c.tag)}" data-name="${h(m.name)}" title="Retirer du clan">✕</a>` : ''}</span>`).join(' · ')}</td>
          <td>${c.xp}</td><td>${c.wins}/${c.matches}</td><td>${fmtDate(c.created)}</td>
          <td><div class="acts"><button class="btn small ghost" data-act="clanRename" data-tag="${h(c.tag)}" data-name="${h(c.name)}">Renommer</button><button class="btn small danger" data-act="clanDisband" data-tag="${h(c.tag)}">Dissoudre</button></div></td></tr>`).join('') || '<tr><td colspan="8" class="empty">Aucun clan.</td></tr>'}</tbody></table></div>`;
    },
  },

  matches: {
    title: 'Historique des parties', live: false,
    async load() { S.matchData = await api(`matches?q=${encodeURIComponent(S.matchQ)}&mode=${S.matchMode}`); },
    render() {
      return `<div class="toolbar"><input class="grow" data-input="matchQ" placeholder="Rechercher un salon ou un joueur…" value="${h(S.matchQ)}">
        <span class="seg">${[['', 'Tous'], ['assault', 'Assaut'], ['duel', 'Duel'], ['ffa', 'Mêlée'], ['gungame', 'Gun Game'], ['lives', 'Dernier debout'], ['br', 'Battle Royale'], ['br2', 'BR Duo'], ['br4', 'BR Escouades']].map(([v, l]) => `<button data-act="matchMode" data-v="${v}" class="${S.matchMode === v ? 'active' : ''}">${l}</button>`).join('')}</span>
        ${lvl() >= 2 ? '<button class="btn small" data-act="exportMatches">⇩ Export CSV</button>' : ''}</div><div id="list"></div>`;
    },
    update() {
      const d = S.matchData; if (!d) return;
      $('list').innerHTML = `<div class="card" style="margin-bottom:14px"><h3>Équilibrage des agents (joueurs humains)</h3>
        ${d.agents.length ? `<table><thead><tr><th>Agent</th><th>Parties</th><th>Victoires</th><th>Taux de victoire</th><th>K/D</th></tr></thead><tbody>${d.agents.sort((a, b) => b.played - a.played).map(a => `<tr><td><b>${h(a.name)}</b></td><td>${a.played}</td><td>${a.won}</td><td><span class="${a.played >= 10 && (a.winRate > 60 || a.winRate < 40) ? 'bad' : ''}">${a.winRate} %</span></td><td>${kd(a.kills, a.deaths)}</td></tr>`).join('')}</tbody></table><p class="muted small">Un taux de victoire durablement au-dessus de 60 % ou sous 40 % (sur au moins 10 parties) signale un agent à rééquilibrer.</p>` : '<div class="muted small">Pas encore de données.</div>'}</div>
        <div class="tbl-wrap"><table><thead><tr><th>Fin</th><th>Salon</th><th>Mode</th><th>Carte</th><th>Durée</th><th>Score</th><th>Vainqueur</th><th>MVP</th><th>Joueurs</th></tr></thead><tbody>
        ${d.rows.map(m => `<tr><td>${fmtDate(m.t)}</td><td>${h(m.room)}</td><td>${MODE[m.mode] || m.mode}</td><td>${h(MAP_INFO[m.map]?.name || m.map)}</td><td>${fmtDur(m.duration)}</td><td>${h(m.score || '—')}</td><td>${h(m.winner)}</td><td>${h(m.mvp)}</td>
          <td class="small">${m.players.map(p => `<span class="${p.team === 'alpha' ? 'ok' : p.team === 'beta' ? 'bad' : ''}">${h(p.name)}</span> ${p.kills}/${p.deaths}`).join(' · ') || '<span class="muted">bots uniquement</span>'}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">Aucune partie terminée.</td></tr>'}</tbody></table></div>`;
    },
  },

  progression: {
    title: 'Progression & saisons', live: false,
    async load() {
      const jobs = [api('seasons'), api('leaderboard?kind=' + S.lbKind)];
      if (lvl() >= 2) jobs.push(api('config'), api('quests'));
      const [seasons, lb, cfg, quests] = await Promise.all(jobs);
      Object.assign(S, { seasons, lb }); if (cfg) S.config = cfg.config; if (quests) S.quests = quests.quests;
    },
    render() {
      const se = S.seasons, c = S.config || {};
      const admin = lvl() >= 2;
      const chk = (k, l, help = '') => `<label class="check"><input type="checkbox" data-k="${k}" ${c[k] ? 'checked' : ''} ${admin ? '' : 'disabled'}> ${l}</label>${help ? `<div class="muted small" style="margin:-6px 0 10px 26px">${help}</div>` : ''}`;
      const num = (k, l, min, max, step = 1, help = '') => `<div class="field"><label>${l}</label><input type="number" data-k="${k}" value="${c[k] ?? ''}" min="${min}" max="${max}" step="${step}" ${admin ? '' : 'disabled'}>${help ? `<div class="help">${help}</div>` : ''}</div>`;
      const evOn = c.eventUntil > Date.now();
      return `<div class="grid cols-2">
        <div class="card"><h3>${h(se.season.name)} <span class="muted small">depuis le ${fmtDay(se.season.started)}</span></h3>
          <p class="muted small">Le classement Elo ne concerne que les duels entre deux joueurs inscrits. À la fin de la saison, chaque joueur classé reçoit des Éclats selon son rang, puis son Elo est rapproché de 1 000 de moitié.</p>
          ${bars(se.distribution, 'Aucun joueur classé pour le moment')}
          <div class="small muted" style="margin-top:8px">${RANKS.map(r => `${r.name} ≥ ${r.min} : ${r.reward} Éclats`).join(' · ')}</div>
          ${admin ? '<button class="btn primary" data-act="seasonNew" style="margin-top:12px">Terminer la saison et en lancer une nouvelle</button>' : ''}
          ${se.history.length ? `<h3 style="margin-top:18px">Saisons passées</h3><table><thead><tr><th>Saison</th><th>Fin</th><th>Classés</th><th>Champion</th><th>Éclats distribués</th></tr></thead><tbody>${se.history.map(x => `<tr><td>${h(x.name)}</td><td>${fmtDay(x.ended)}</td><td>${x.players}</td><td>${h(x.top?.[0]?.name || '—')} ${x.top?.[0] ? `(${x.top[0].elo})` : ''}</td><td>${x.rewarded}</td></tr>`).join('')}</tbody></table>` : ''}</div>
        <div class="card" data-section="event"><h3>Événement temporaire ${evOn ? '<span class="badge live">EN COURS</span>' : ''}</h3>
          <p class="muted small">Multiplie l'XP et/ou les Éclats gagnés jusqu'à la date choisie. Une bannière s'affiche pour tous les joueurs.</p>
          <div class="field"><label>Nom de l'événement</label><input data-k="eventName" value="${h(c.eventName || '')}" maxlength="60" placeholder="Week-end XP double" ${admin ? '' : 'disabled'}></div>
          <div class="row">${num('eventXpMul', 'XP ×', 0, 10, 0.1)}${num('eventEclatsMul', 'Éclats ×', 0, 10, 0.1)}</div>
          <div class="field"><label>Fin de l'événement</label><input type="datetime-local" data-k="eventUntil" value="${toLocalInput(c.eventUntil)}" ${admin ? '' : 'disabled'}></div>
          ${admin ? `<div class="row"><button class="btn primary" data-act="cfgSave" data-section="event">${evOn ? 'Mettre à jour' : 'Lancer l\'événement'}</button>${evOn ? '<button class="btn danger" data-act="eventStop">Arrêter maintenant</button>' : ''}</div>` : ''}
          <h3 style="margin-top:22px">Réglages permanents</h3>
          <div data-section="prog">${num('xpMul', 'Multiplicateur d\'XP permanent', 0, 10, 0.1)}
          ${chk('weaponUnlocks', 'Déblocage des armes par niveau', 'Assaut et Duel uniquement (en Mêlée, tout le monde a l\'équipement complet). Niveau 2 : Viper et Brute · 3 : Tempest et Lancer · 5 : Longbow. Les invités sont considérés niveau 1 ; les bots suivent le niveau du joueur le plus bas.')}
          ${chk('dailyBonus', 'Bonus de connexion quotidien', '50 à 400 Éclats selon la série de jours consécutifs (7 jours).')}
          ${admin ? '<button class="btn primary" data-act="cfgSave" data-section="prog">Enregistrer</button>' : ''}</div></div>
        ${admin && S.quests ? `<div class="card" style="grid-column:1/-1"><h3>Catalogue des quêtes</h3>
          <p class="muted small">Chaque joueur reçoit 3 quêtes du jour et 3 de la semaine parmi les quêtes actives. Laisse une récompense vide pour garder la valeur par défaut.</p>
          <div class="tbl-wrap"><table><thead><tr><th>Active</th><th>Quête</th><th>Type</th><th>Objectif</th><th>Éclats</th><th>XP</th></tr></thead><tbody>
          ${S.quests.map(q => `<tr data-q="${q.id}"><td><input type="checkbox" data-qf="on" ${q.off ? '' : 'checked'}></td><td>${h(q.label)}</td><td>${q.kind === 'daily' ? 'Jour' : 'Semaine'}</td><td>${q.goal}</td>
            <td><input type="number" data-qf="eclats" value="${q.eclats ?? ''}" placeholder="${q.base.eclats}" min="0" style="width:90px"></td><td><input type="number" data-qf="xp" value="${q.xp ?? ''}" placeholder="${q.base.xp}" min="0" style="width:90px"></td></tr>`).join('')}</tbody></table></div>
          <button class="btn primary" data-act="questsSave" style="margin-top:10px">Enregistrer les quêtes</button></div>` : ''}
        <div class="card" style="grid-column:1/-1"><h3>Classements <span class="seg">${LB_KINDS.map(([v, l]) => `<button data-act="lbKind" data-v="${v}" class="${S.lbKind === v ? 'active' : ''}">${l}</button>`).join('')}</span></h3>
          <div class="tbl-wrap"><table><thead><tr><th>#</th><th>Joueur</th><th>Niveau</th><th>Valeur</th><th>Rang Elo</th></tr></thead><tbody>
          ${S.lb.rows.map(r => `<tr class="click" data-act="openAccount" data-name="${h(r.name)}"><td>${r.pos}</td><td><b>${h(r.name)}</b> ${r.title ? `<span class="badge">${h(r.title)}</span>` : ''}</td><td>${r.level}</td><td>${r.v}</td><td style="color:${r.rankColor}">${h(r.rank)} (${r.elo})</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Aucun joueur classé.</td></tr>'}</tbody></table></div></div>
      </div>`;
    },
  },

  feedback: {
    title: 'Bugs et idées', live: false,
    async load() { S.fb = (await api('feedback')).items; },
    render() {
      const f = S.fb || [], open = f.filter(x => !x.done);
      return `<div class="toolbar"><span class="muted">${open.length} à traiter · ${f.length} au total</span></div>
      <div class="tbl-wrap">${f.length ? `<table><thead><tr><th>Date</th><th>Joueur</th><th>Type</th><th>Message</th><th></th></tr></thead><tbody>${f.map(x => `<tr class="${x.done ? 'muted' : ''}"><td class="small">${fmtDate(x.t)}</td><td><a data-act="openAccount" data-name="${h(x.name)}">${h(x.name)}</a></td><td>${x.kind === 'bug' ? '<span class="badge danger">🐞 Bug</span>' : '<span class="badge ok">💡 Idée</span>'}</td><td>${h(x.text)}${x.where ? ` <span class="muted small">(${h(x.where)})</span>` : ''}</td><td><div class="acts"><button class="btn small" data-act="fbDone" data-id="${h(x.id)}">${x.done ? 'Rouvrir' : '✔ Traité'}</button><button class="btn small ghost" data-act="fbDel" data-id="${h(x.id)}">Supprimer</button></div></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Aucun retour pour le moment. Les joueurs peuvent écrire depuis le menu pause ou l\'onglet PROFIL.</div>'}</div>`;
    },
  },
  discord: {
    title: 'Discord', live: true,
    async load() { S.dc = await api('discordbot/overview'); },
    render() {
      const o = S.dc; if (!o) return '<div class="empty">Bot Discord indisponible.</div>';
      const i = o.info, q = (S.dcQ || '').toLowerCase();
      const k = (v, l, sub = '') => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;
      const ago = t => t ? fmtDate(t) : '—';
      const dname = (n, u, id) => `<b>${h(n || '?')}</b>${u ? ` <span class="muted small">@${h(u)}</span>` : ''}<div class="muted small mono">${h(id)}</div>`;
      const pick = S.dcPick;
      const searchRows = S.dcSearch ? (S.dcSearch.results.length ? S.dcSearch.results.map(x => `<tr><td>${dname(x.global_name || x.username, x.username, x.id)}</td><td class="small">${x.source === 'serveur' ? 'membre du serveur' : 'a utilisé le bot'}</td><td>${x.linkedTo ? `<span class="badge">lié à ${h(x.linkedTo)}</span>` : ''}</td><td><button class="btn small" data-act="dcPick" data-id="${h(x.id)}" data-name="${h(x.global_name || x.username)}">Choisir</button></td></tr>`).join('') : '<tr><td class="muted">Personne trouvé.</td></tr>') : '';
      return `<div class="grid kpis">
        ${k(i.connected ? '🟢' : i.tokenSet ? '🟠' : '⚪', i.connected ? 'Bot connecté' : i.tokenSet ? 'Connexion…' : 'Bot non configuré', i.bot ? h(i.bot) : '')}
        ${k(o.linked.length, 'Comptes liés', `${o.linked.filter(x => x.by !== 'joueur').length} liés par l'administration`)}
        ${k(`${i.commands}/${i.commandsTotal}`, 'Commandes actives')}${k(i.handled, 'Commandes traitées', 'depuis le démarrage')}</div>
      ${fastLinkCard(o)}
      <div class="grid cols-2">
        <div class="card" data-keep="link"><h3>Lier un compte à la main</h3>
          <p class="muted small">Pour lier le Discord d'un pote à son compte du jeu sans qu'il ait à faire /register. Il reçoit un message dans le jeu et peut délier depuis son profil.</p>
          <div class="field"><label>Pseudo dans le jeu</label><input id="dc-acc" maxlength="16" placeholder="ex. Bravo" autocomplete="off"></div>
          <div class="field"><label>Son Discord</label>${pick ? `<div class="row"><span class="badge ok">${h(pick.name)}</span><span class="muted small mono">${h(pick.id)}</span><button class="btn small ghost" data-act="dcPickClear">Changer</button></div>`
            : `<div class="row"><input id="dc-s" class="grow" maxlength="32" placeholder="Chercher un nom Discord…" value="${h(S.dcSearchQ || '')}" autocomplete="off"><button class="btn small" data-act="dcSearch">Chercher</button></div>
            <div class="help">Ou colle son identifiant : <input id="dc-id" maxlength="22" placeholder="ex. 312345678901234567" style="width:220px" autocomplete="off"> <span class="muted">(Discord → clic droit sur la personne → Copier l'identifiant)</span></div>`}</div>
          ${searchRows ? `<table style="margin:8px 0"><tbody>${searchRows}</tbody></table>${S.dcSearch.note ? `<p class="muted small">${h(S.dcSearch.note)}</p>` : ''}` : ''}
          <button class="btn primary" data-act="dcLink">Lier</button>
          <p class="muted small">Aussi sur Discord : <b>/admin action:Lier un membre membre:@ton_pote pseudo:SonPseudo</b></p></div>
        ${discordBotCard(i)}
      </div>
      <div class="card"><h3>Comptes liés (${o.linked.length})</h3>
        <div class="toolbar"><input id="dc-q" class="grow" placeholder="Filtrer par pseudo, nom Discord ou identifiant…" value="${h(S.dcQ || '')}" autocomplete="off"></div>
        ${o.linked.length ? `<table><thead><tr><th>Joueur</th><th>Discord</th><th>Lié le</th><th>Par</th><th>Dernière commande</th><th></th></tr></thead><tbody>${o.linked.map(x => { const key = `${x.account} ${x.discord} ${x.username} ${x.discordId}`.toLowerCase(); return `<tr data-dcrow="${h(key)}" ${q && !key.includes(q) ? 'class="hidden"' : ''}><td><b>${h(x.account)}</b>${x.nth ? ` <span class="badge">Discord ${x.nth}</span>` : ''} ${x.online ? '<span class="badge ok">en ligne</span>' : ''}<div class="muted small">niveau ${x.level}${x.role !== 'player' ? ' · ' + h(x.role) : ''}</div></td><td>${dname(x.discord, x.username, x.discordId)}</td><td class="small">${ago(x.at)}</td><td class="small">${x.by === 'joueur' ? '/register' : x.by === 'auto' ? '<span class="badge">automatique</span>' : x.by === 'auto-ok' ? 'automatique (accepté)' : h(x.by.replace(/^admin:/, ''))}</td><td class="small">${x.lastUse ? `${ago(x.lastUse)} · ${x.uses} commande(s)` : '—'}</td><td><button class="btn small danger" data-act="dcUnlink" data-account="${h(x.account)}" data-discord="${h(x.discord)}" data-discordid="${h(x.discordId)}">Délier</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="muted">Aucun compte lié pour le moment.</p>'}</div>
      ${o.pending.length ? `<div class="card"><h3>Demandes /register en attente (${o.pending.length}) <button class="btn small primary" data-act="dcApproveAll" style="float:right">Tout valider</button></h3><table><tbody>${o.pending.map(p => `<tr><td>${dname(p.discord, p.username, p.discordId)}</td><td>${p.auto ? '<span class="badge">auto</span> proposé à' : 'veut lier'} <b>${h(p.account)}</b></td><td class="small">expire ${fmtDate(p.exp)}</td><td><button class="btn small primary" data-act="dcApprove" data-id="${h(p.id)}">Valider</button> <button class="btn small ghost" data-act="dcCancel" data-id="${h(p.id)}">Annuler</button></td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="grid cols-2">
        <div class="card"><h3>Membres Discord vus par le bot (${o.seen.length})</h3>
          ${o.seen.length ? `<div style="max-height:420px;overflow:auto"><table><tbody>${o.seen.map(x => `<tr><td>${dname(x.global_name || x.username, x.username, x.id)}</td><td class="small">${x.n} commande(s)<div class="muted">${ago(x.at)}</div></td><td>${x.linkedTo ? `<span class="badge ok">${h(x.linkedTo)}</span>` : `<button class="btn small" data-act="dcPick" data-id="${h(x.id)}" data-name="${h(x.global_name || x.username)}">Lier…</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Les membres apparaissent ici dès qu\'ils utilisent une commande du bot.</p>'}</div>
        <div class="card" data-keep="cmds"><h3>Commandes (${i.commands}/${i.commandsTotal} actives)</h3>
          <p class="muted small">Décoche une commande pour la retirer de Discord. /aide et /admin restent toujours actives.</p>
          <div style="max-height:420px;overflow:auto"><table><tbody>${o.commands.map(c => `<tr><td><label class="check" style="margin:0"><input type="checkbox" data-dccmd="${h(c.name)}" ${c.disabled ? '' : 'checked'} ${c.locked ? 'disabled' : ''}> <b>/${h(c.name)}</b></label><div class="muted small">${h(c.description)}</div></td><td class="small" style="text-align:right">${c.uses} utilisation(s)</td></tr>`).join('')}</tbody></table></div>
          <div class="row" style="margin-top:10px"><button class="btn primary" data-act="dcCmdSave">Enregistrer</button><button class="btn ghost" data-act="dcCmdAll">Tout cocher</button></div></div>
      </div>
      <div class="card"><h3>Activité récente</h3>${o.activity.length ? `<div style="max-height:320px;overflow:auto;display:grid;gap:4px">${o.activity.map(a => `<div class="small">${fmtDate(a.t)} · <b>${h(a.user)}</b>${a.account ? ` (${h(a.account)})` : ''} · /${h(a.cmd)} ${a.ok ? '<span class="badge ok">ok</span>' : `<span class="badge warn">refusée</span> <span class="muted">${h(a.err)}</span>`}</div>`).join('')}</div>` : '<p class="muted small">Aucune commande depuis le démarrage du serveur.</p>'}</div>`;
    },
    after() {
      const f = $('dc-q');
      if (f) f.oninput = () => { S.dcQ = f.value; const q = f.value.toLowerCase(); document.querySelectorAll('[data-dcrow]').forEach(r => r.classList.toggle('hidden', !!q && !r.dataset.dcrow.includes(q))); };
      const s2 = $('dc-s'); if (s2) s2.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ACT.dcSearch(); } };
    },
  },
  events: {
    title: 'Saisons & événements', live: false,
    async load() { S.sea = await api('seasonal'); },
    render() {
      const o = S.sea, s = o.season, ov = o.overrides || {};
      const fmt = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
      const y = new Date().getFullYear(), asDate = md => md ? `${y}-${md}` : '';
      const act = o.events.map(e => `<span class="badge ok">${h(e.emoji)} ${h(e.name)} · jusqu'au ${fmt(e.end - 1)}${e.forced ? ' (test)' : ''}</span>`).join(' ') || '<span class="muted">aucun</span>';
      const up = o.upcoming.map(e => `${h(e.emoji)} ${h(e.name)} le ${fmt(e.start + 3600000)}`).join(' · ') || '—';
      const row = d => { const v = ov[d.id] || {}, on = v.on ?? !d.custom;
        return `<tr data-ev="${d.id}"><td><label class="check" style="margin:0"><input type="checkbox" data-f="on" ${on ? 'checked' : ''}> <b>${h(d.emoji)} ${h(d.name)}</b></label>${d.custom ? `<div class="row" style="margin-top:4px"><input data-f="name" placeholder="Nom" value="${h(v.name || '')}" maxlength="30" style="width:150px"><input data-f="emoji" placeholder="⭐" value="${h(v.emoji || '')}" maxlength="4" style="width:50px"><input data-f="greet" placeholder="Message aux joueurs" value="${h(v.greet || '')}" maxlength="160" style="width:260px"></div>` : ''}</td>
          <td><input type="date" data-f="start" value="${asDate(v.start || d.start)}" ${d.easter && !v.start ? `title="Calculé chaque année d'après Pâques (${d.easter[0]} à ${d.easter[1]} jours)"` : ''}></td><td><input type="date" data-f="end" value="${asDate(v.end || d.end)}"></td>
          <td><input type="number" data-f="xp" min="1" max="3" step="0.05" value="${v.xp ?? d.xp}" style="width:70px"></td><td><input type="number" data-f="eclats" min="1" max="3" step="0.05" value="${v.eclats ?? d.eclats}" style="width:70px"></td></tr>`; };
      return `<div class="grid cols-2">
        <div class="card"><h3>Saison en cours</h3>
          <p class="muted small">Affichée dans le menu, sur l'écran de chargement et dans l'intro animée. Le changement de saison classée (récompenses de rang) se fait dans « Progression & saisons ».</p>
          <div class="row"><div class="field"><label>Chapitre</label><input type="number" id="se-ch" min="1" max="99" value="${s.chapter}" style="width:90px"></div><div class="field"><label>Saison n°</label><input type="number" id="se-n" min="1" max="999" value="${s.n}" style="width:80px" title="Changer le numéro remet le pass de combat de tout le monde à zéro"></div><div class="field grow"><label>Nom</label><input id="se-name" maxlength="40" value="${h(s.name)}"></div></div>
          <div class="row"><div class="field"><label>Thème visuel</label><select id="se-theme">${Object.entries(o.themes).map(([k, n]) => `<option value="${k}" ${s.theme === k ? 'selected' : ''}>${h(n)}</option>`).join('')}</select></div><div class="field"><label>Fin prévue (facultatif)</label><input type="date" id="se-end" value="${s.endsAt ? new Date(s.endsAt).toISOString().slice(0, 10) : ''}"></div></div>
          <div class="field"><label>Accroche</label><input id="se-tag" maxlength="120" value="${h(s.tagline)}" placeholder="ex. La nuit tombe sur Bellevue…"></div>
          <div class="field"><label>Nouveautés montrées dans l'intro (une par ligne, 4 maximum)</label><textarea id="se-feat" rows="4" placeholder="Vide = les dernières notes de mise à jour">${h((s.features || []).join('\n'))}</textarea></div>
          <div class="row"><button class="btn primary" data-act="seSave">Enregistrer</button><button class="btn" data-act="seIntro">Rejouer l'intro pour tout le monde</button><button class="btn danger" data-act="passReset">Remettre le pass à zéro</button></div>
          <p class="muted small">Le pass de combat repart de zéro pour tout le monde quand le numéro de saison change (un nom « Saison 3 » règle le numéro tout seul). Les récompenses déjà réclamées restent acquises.</p></div>
        <div class="card"><h3>Événements saisonniers</h3>
          <p>En cours : ${act}</p><p class="muted small">Prochains : ${up}</p>
          <div class="field"><label>Tester un événement maintenant (forcé pour tout le monde)</label><select id="ev-force"><option value="">— aucun (calendrier normal) —</option>${o.defs.map(d => `<option value="${d.id}" ${o.force === d.id ? 'selected' : ''}>${h(d.emoji)} ${h(d.name)}</option>`).join('')}</select></div>
          <p class="muted small">Chaque événement revient chaque année aux mêmes dates (l'année des dates est ignorée). Bonus multipliés aux autres bonus. Les joueurs connectés voient le changement tout de suite.</p></div>
      </div>
      ${o.passStats ? `<div class="card"><h3>Pass de combat (${h(o.passStats.id)})</h3><div class="grid kpis">
        <div class="kpi"><div class="v">${o.passStats.players}</div><div class="l">Joueurs qui progressent</div></div><div class="kpi"><div class="v">${o.passStats.premium}</div><div class="l">Pass premium</div></div>
        <div class="kpi"><div class="v">${String(o.passStats.avgTier).replace('.', ',')}</div><div class="l">Niveau moyen</div></div><div class="kpi"><div class="v">${o.passStats.done}</div><div class="l">Pass terminés (niveau 50)</div></div></div>
        ${o.passStats.top.length ? `<p class="small">Meilleurs : ${o.passStats.top.map(x => `<b>${h(x.name)}</b> niveau ${x.tier}${x.premium ? ' ★' : ''}`).join(' · ')}</p>` : '<p class="muted small">Personne n\'a encore progressé cette saison.</p>'}</div>` : ''}
      ${o.xmasStats && (o.xmasStats.active || o.xmasStats.players) ? `<div class="card"><h3>🎄 Chalet de Noël ${o.xmasStats.year}${o.xmasStats.active ? ' <span class="badge ok">OUVERT</span>' : ''}</h3><div class="grid kpis">
        <div class="kpi"><div class="v">${o.xmasStats.players}</div><div class="l">Joueurs qui ont ouvert un cadeau</div></div><div class="kpi"><div class="v">${o.xmasStats.gifts}</div><div class="l">Cadeaux du jour ouverts</div></div>
        <div class="kpi"><div class="v">${o.xmasStats.big}</div><div class="l">Gros cadeaux (niveaux)</div></div><div class="kpi"><div class="v">${o.xmasStats.all}</div><div class="l">Calendrier complet (14/14)</div></div></div>
        <p class="muted small">Un cadeau par jour pendant l'événement Noël (les jours manqués se rattrapent) + 3 gros cadeaux à 2, 5 et 10 niveaux gagnés pendant Noël. Les dates suivent celles de Noël dans le calendrier ci-dessous.</p></div>` : ''}
      <div class="card"><h3>Calendrier</h3><div style="overflow:auto"><table><thead><tr><th>Événement</th><th>Début</th><th>Fin</th><th>XP ×</th><th>Éclats ×</th></tr></thead><tbody>${o.defs.map(row).join('')}</tbody></table></div>
        <div class="row" style="margin-top:10px"><button class="btn primary" data-act="evSave">Enregistrer le calendrier</button></div></div>`;
    },
  },
  polls: {
    title: 'Sondage du jour', live: false,
    async load() { S.polls = await api('polls'); },
    render() {
      const p = S.polls?.poll, hist = S.polls?.history || [];
      const res = x => x.opts.map((o, i) => { const n = x.counts[i] || 0, pc = x.total ? Math.round(n / x.total * 100) : 0; return `<div class="bar"><span>${h(o)}</span><div class="t"><i style="width:${pc}%"></i></div><span class="n">${n} (${pc} %)</span></div>`; }).join('');
      return `<div class="grid cols-2"><div class="card"><h3>Sondage en cours</h3>${p ? `<p><b>${h(p.q)}</b></p><div class="bars">${res(p)}</div><p class="muted small">${p.total} vote(s) · créé par ${h(p.by)} le ${fmtDate(p.created)}</p><button class="btn danger small" data-act="pollClose">Clore le sondage</button>` : '<p class="muted">Aucun sondage en cours.</p>'}</div>
        <div class="card"><h3>Nouveau sondage</h3><div class="field"><label>Question</label><input id="poll-q" maxlength="140" placeholder="Quelle carte voulez-vous voir arriver ?"></div>
          ${[1, 2, 3, 4].map(i => `<div class="field"><label>Réponse ${i}${i > 2 ? ' (facultative)' : ''}</label><input id="poll-o${i}" maxlength="60"></div>`).join('')}
          <button class="btn primary" data-act="pollCreate">Publier (remplace le sondage en cours)</button><p class="muted small">Le sondage s'affiche dans l'onglet JOUER de tous les joueurs connectés.</p></div>
        <div class="card" style="grid-column:1/-1"><h3>Sondages précédents</h3>${hist.length ? hist.map(x => `<div style="margin-bottom:12px"><b>${h(x.q)}</b> <span class="muted small">${x.total} vote(s) · clos le ${fmtDate(x.closed)}</span><div class="bars">${res(x)}</div></div>`).join('') : '<p class="muted small">Aucun.</p>'}</div></div>`;
    },
  },
  economy: {
    title: 'Économie', live: false,
    async load() { [S.eco, S.codes] = await Promise.all([api('economy'), api('codes')]); },
    render() {
      const e = S.eco;
      const k = (v, l, s = '') => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
      const days = arr => arr.map(([d, v]) => ({ label: d.slice(5).split('-').reverse().join('/'), value: v }));
      return `<div class="grid kpis">
        ${k(e.total.toLocaleString('fr-FR'), 'Éclats en circulation', `${e.accounts} compte(s)`)}${k(e.avg.toLocaleString('fr-FR'), 'Éclats par compte (moyenne)')}
        ${k('×' + e.mul.eclats, 'Multiplicateur d\'Éclats actuel', e.event ? 'événement en cours' : '')}${k('×' + e.mul.xp, 'Multiplicateur d\'XP actuel')}</div>
      <div class="grid cols-2" style="margin-top:14px">
        <div class="card"><h3>Éclats gagnés par jour</h3>${bars(days(e.earnByDay))}</div>
        <div class="card"><h3>Éclats dépensés par jour (skins)</h3>${bars(days(e.spendByDay))}</div>
        <div class="card"><h3>Skins possédés</h3>${bars(e.skins)}</div>
        <div class="card"><h3>Répartition des niveaux</h3>${bars(e.levels)}</div>
        <div class="card"><h3>Comptes les plus riches</h3><table><tbody>${e.richest.map(r => `<tr class="click" data-act="openAccount" data-name="${h(r.name)}"><td><b>${h(r.name)}</b></td><td>niv. ${r.level}</td><td>${r.eclats.toLocaleString('fr-FR')} Éclats</td></tr>`).join('')}</tbody></table></div>
        <div class="card"><h3>Cadeau collectif</h3>
          <p class="muted small">Offre des Éclats et/ou de l'XP à tous les comptes (ou seulement aux joueurs connectés). Les joueurs connectés reçoivent une notification.</p>
          <div class="row"><div class="field"><label>Éclats</label><input id="gift-eclats" type="number" value="200" min="0" max="100000"></div><div class="field"><label>XP</label><input id="gift-xp" type="number" value="0" min="0" max="1000000"></div></div>
          <div class="field"><label>Destinataires</label><select id="gift-target"><option value="all">Tous les comptes</option><option value="online">Joueurs connectés uniquement</option></select></div>
          <div class="field"><label>Message (facultatif)</label><input id="gift-msg" maxlength="200" placeholder="Merci de jouer à ECLIPSE !"></div>
          <button class="btn primary" data-act="gift">Envoyer le cadeau</button></div>
        ${codesCard()}
        <div class="card" style="grid-column:1/-1"><h3>Codes créateur <span class="badge ${e.creatorCodes ? 'ok' : 'danger'}">${e.creatorCodes ? 'ACTIVÉS' : 'DÉSACTIVÉS'}</span></h3>
          <p class="muted small">Chaque joueur peut créer son code sur <b>/createur</b>. Ceux qui le soutiennent dans la boutique lui reversent 50 % de leurs dépenses (plafond : ${(+e.creatorDailyCap).toLocaleString('fr-FR')} Éclats par jour et par créateur ; réglable dans Configuration).</p>
          ${e.creators.length ? `<table><thead><tr><th>Code</th><th>Joueur</th><th>Soutiens</th><th>Achats</th><th>Gagné</th><th>Aujourd'hui</th><th></th></tr></thead><tbody>${e.creators.slice(0, 100).map(c => `<tr><td><b>${h(c.code)}</b>${c.disabled ? ' <span class="badge danger">DÉSACTIVÉ</span>' : ''}</td><td><a data-act="openAccount" data-name="${h(c.name)}">${h(c.name)}</a></td><td>${c.supporters}</td><td>${c.sales}</td><td>${c.earned.toLocaleString('fr-FR')}</td><td>${c.today.toLocaleString('fr-FR')}</td><td><button class="btn small ${c.disabled ? '' : 'danger'}" data-act="creatorToggle" data-code="${h(c.code)}" data-off="${c.disabled ? '' : '1'}">${c.disabled ? 'Réactiver' : 'Désactiver'}</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Aucun code créateur pour le moment.</p>'}</div>
      </div>`;
    },
  },

  system: {
    title: 'Système & métriques', live: true,
    async load() {
      const [staff, metrics, health, perms, backups, upd] = await Promise.all([lvl() >= 1 ? api('accounts?filter=staff&sort=role&dir=desc').then(r => r.rows) : [], api('metrics'), api('health'), S.perms ? Promise.resolve(S.perms) : api('permissions'), lvl() >= 3 ? api('backups') : Promise.resolve(null), lvl() >= 2 ? api('updStatus').catch(() => null) : null]);
      S.mcp = lvl() >= 3 ? await api('mcp/status').catch(() => null) : null;
      Object.assign(S, { staff, metrics, health, perms, backups, upd });
    },
    after() {
      const m = S.metrics; if (!m) return;
      const since = Date.now() - S.range * 60000, pts = m.points.filter(p => p.t >= since);
      if ($('ch-ping')) lineChart($('ch-ping'), [{ label: 'Ping moyen des joueurs (ms)', color: '#19e3c4', points: pts.map(p => ({ t: p.t, v: p.ping || 0 })) }]);
      if ($('ch-err')) lineChart($('ch-err'), [{ label: 'Erreurs / min', color: '#ff4f6d', points: pts.map(p => ({ t: p.t, v: p.errors || 0 })) }, { label: 'Tick moyen (ms)', color: '#ffcf5a', points: pts.map(p => ({ t: p.t, v: p.tick || 0 })) }]);
    },
    render() {
      const o = S.ov || {}, m = S.metrics || { now: {}, pings: [], errors: [] }, n = m.now;
      const k = (v, l, s = '') => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
      return `<div class="grid kpis">
        ${k(n.online ?? 0, 'Joueurs connectés', `${n.inGame ?? 0} en partie`)}
        ${k(`<span class="${n.avgPing > 150 ? 'bad' : n.avgPing > 80 ? 'warn-t' : 'ok'}">${n.avgPing ?? 0} ms</span>`, 'Latence moyenne', `max ${n.maxPing ?? 0} ms`)}
        ${k(`<span class="${n.errorsLastHour ? 'bad' : 'ok'}">${n.errorsLastHour ?? 0}</span>`, 'Erreurs (dernière heure)')}
        ${k(`${n.tick ?? 0} ms`, 'Calcul par tick', `max ${n.tickMax ?? 0} ms · budget 33 ms`)}
        ${k((n.cpu ?? 0) + ' %', 'Processeur (jeu)')}${k(n.mem ? fmtBytes(n.mem) : '—', 'Mémoire du jeu')}</div>
      <div class="grid cols-2" style="margin-top:14px">
        <div class="card"><h3>Latence <span class="seg">${[[60, '1 h'], [360, '6 h'], [1440, '24 h']].map(([v, l]) => `<button data-act="range" data-v="${v}" class="${S.range === v ? 'active' : ''}">${l}</button>`).join('')}</span></h3><canvas class="chart" id="ch-ping"></canvas></div>
        <div class="card"><h3>Erreurs et charge du serveur</h3><canvas class="chart" id="ch-err"></canvas></div>
        <div class="card"><h3>Ping des joueurs connectés</h3>${m.pings.length ? `<table><thead><tr><th>Joueur</th><th>Ping</th><th>Salon</th></tr></thead><tbody>${m.pings.slice(0, 30).map(p => `<tr><td>${h(p.name)}</td><td class="${p.ping > 150 ? 'bad' : p.ping > 80 ? 'warn-t' : 'ok'}">${p.ping ? p.ping + ' ms' : '—'}</td><td class="muted">${h(p.room)}</td></tr>`).join('')}</tbody></table>` : '<div class="muted small">Aucun joueur connecté.</div>'}</div>
        <div class="card" style="grid-column:1/-1"><h3>Santé du serveur ${S.health ? `<span class="badge ${S.health.overall === 'ok' ? 'ok' : 'danger'}">${{ ok: 'TOUT VA BIEN', warn: 'À SURVEILLER', bad: 'PROBLÈME' }[S.health.overall]}</span>` : ''}</h3>
          ${S.health ? `<div class="health">${S.health.checks.map(c => `<div class="hc hc-${c.state}"><i>${{ ok: '✔', warn: '!', bad: '✖' }[c.state]}</i><b>${h(c.name)}</b><span class="muted small">${h(c.detail)}</span></div>`).join('')}</div>` : ''}</div>
        <div class="card"><h3>Latence par pays</h3>${m.byCountry?.length ? `<table><thead><tr><th>Pays</th><th>Joueurs</th><th>Ping moyen</th></tr></thead><tbody>${m.byCountry.map(c => `<tr><td>${c.country === '??' ? '<span class="muted">Inconnu</span>' : `${flag(c.country)} ${h(c.country)}`}</td><td>${c.players}</td><td class="${c.avgPing > 150 ? 'bad' : c.avgPing > 80 ? 'warn-t' : 'ok'}">${c.avgPing ? c.avgPing + ' ms' : '—'}</td></tr>`).join('')}</tbody></table><p class="muted small">Le pays est fourni par Cloudflare (sans enregistrer d'adresse). En local, il reste « Inconnu ».</p>` : '<div class="muted small">Aucun joueur connecté.</div>'}</div>
        <div class="card"><h3>Erreurs dans les navigateurs</h3>${m.clientErrors?.length ? `<div class="feed" style="max-height:300px">${m.clientErrors.map(e => `<div class="ln"><span class="tm">${fmtTime(e.t)}</span><span>${h(e.who)}</span><span>${h(e.text)}${e.src ? ` <span class="muted">(${h(e.src)}:${e.line})</span>` : ''}</span><span></span></div>`).join('')}</div>` : '<div class="muted small">Aucune erreur remontée par les joueurs. 👍</div>'}</div>
        <div class="card"><h3>Dernières erreurs</h3>${m.errors.length ? `<div class="feed" style="max-height:300px">${m.errors.map(e => `<div class="ln"><span class="tm">${fmtTime(e.t)}</span><span></span><span>${h(e.text)}</span><span></span></div>`).join('')}</div>` : '<div class="muted small">Aucune erreur enregistrée. 👍</div>'}</div>
      </div>
      <div class="grid cols-2" style="margin-top:14px">
        <div class="card"><h3>Mon compte</h3><dl class="kv"><dt>Pseudo</dt><dd><b>${h(S.me.name)}</b></dd><dt>Rôle</dt><dd>${roleBadge(S.me.role)}</dd></dl>
          <h3 style="margin-top:18px">Ce que chaque rôle peut faire</h3>
          <p class="muted small">Chaque rôle a aussi les droits des rôles en dessous. Un modérateur peut bannir 7 jours au maximum.</p>
          ${S.perms ? `<div class="tbl-wrap" style="max-height:320px"><table class="perms"><thead><tr><th>Action</th>${S.perms.roles.map(r => `<th title="${h(r.label)}">${{ mod: 'Modo', admin: 'Admin', owner: 'Proprio' }[r.id]}</th>`).join('')}</tr></thead><tbody>${S.perms.actions.map(a => `<tr><td>${h(a.label)}</td>${S.perms.roles.map(r => `<td class="${r.level >= a.level ? 'ok' : 'muted'}">${r.level >= a.level ? '✔' : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</div>
        <div class="card"><h3>Équipe (${S.staff.length})</h3>${S.staff.length ? `<table><tbody>${S.staff.map(s => `<tr class="click" data-act="openAccount" data-name="${h(s.name)}"><td><b>${h(s.name)}</b></td><td>${roleBadge(s.role)}</td><td>${s.online ? '<span class="badge live">En ligne</span>' : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="muted">Aucun membre.</div>'}
          <p class="muted small">Pour nommer quelqu'un : Comptes → clic sur le joueur → Changer le rôle.</p></div>
        <div class="card"><h3>Sauvegardes et exports</h3>
          <div class="row" style="align-items:center">${lvl() >= 3 ? '<button class="btn primary" data-act="backup">⇩ Sauvegarde complète</button>' : ''}
          ${lvl() >= 2 ? '<button class="btn" data-act="exportAccounts">⇩ Comptes (CSV)</button><button class="btn" data-act="exportLogs">⇩ Journaux (JSON)</button>' : '<span class="muted small">Réservé aux administrateurs.</span>'}</div>
          ${lvl() >= 2 ? '<div class="row" style="margin-top:8px"><button class="btn" data-act="exportBans">⇩ Bans (CSV)</button><button class="btn" data-act="exportReports">⇩ Signalements (CSV)</button><button class="btn" data-act="exportMatches">⇩ Parties (CSV)</button></div>' : ''}
          <p class="muted small">La sauvegarde complète contient tous les comptes (mots de passe hachés) et la configuration. Garde-la en lieu sûr.</p>
          ${S.backups ? `<h3 style="margin-top:18px">Sauvegardes automatiques ${S.backups.auto ? '<span class="badge ok">actives</span>' : '<span class="badge danger">désactivées</span>'}</h3>
            <p class="muted small">Une par jour dans <code>data/backups</code>, les ${S.backups.keep} plus récentes sont gardées. Dernière : ${S.backups.last ? fmtDate(S.backups.last) : 'aucune'}.</p>
            <button class="btn small primary" data-act="backupNow">Sauvegarder maintenant</button>
            ${S.backups.list.length ? `<table style="margin-top:8px"><tbody>${S.backups.list.map(b => `<tr><td>${h(b.name)}</td><td class="muted small">${fmtBytes(b.size)}</td><td><button class="btn small ghost" data-act="backupGet" data-name="${h(b.name)}">⇩</button></td></tr>`).join('')}</tbody></table>` : ''}` : ''}</div>
        ${S.upd ? updCard(S.upd) : ''}
        ${S.mcp ? mcpCard(S.mcp) : ''}
        ${lvl() >= 3 ? '<div class="card"><h3>Bot Discord</h3><p class="muted small">Réglages du bot, comptes liés, commandes : tout est dans la page <a href="#discord" data-act="goDiscord">Discord</a>.</p></div>' : ''}
        <div class="card danger-zone"><h3>Serveur</h3><dl class="kv"><dt>Version</dt><dd>${h(o.version || '')}</dd><dt>En ligne depuis</dt><dd>${o.uptime != null ? fmtDur(o.uptime) : ''}</dd><dt>Node.js</dt><dd>${h(o.node || '')}</dd><dt>Système</dt><dd>${h(o.platform || '')}</dd></dl>
          ${lvl() >= 3 ? `<div class="row" style="margin-top:12px">${o.pendingRestart ? '<button class="btn" data-act="restartCancel">Annuler le redémarrage programmé</button>' : '<button class="btn primary" data-act="restartWhenEmpty">Redémarrer quand plus personne ne joue</button>'}<button class="btn danger" data-act="restart">Redémarrer maintenant</button></div><p class="muted small">« Quand plus personne ne joue » attend la fin de toutes les parties (aucune nouvelle partie ne peut commencer d'ici là). Les joueurs sont déconnectés quelques secondes, puis le service systemd ou Docker relance le jeu.</p>` : ''}</div>
      </div>`;
    },
    keepWhileEditing: true,
  },
};

// ---------- tiroirs : compte et salon ----------
async function openAccount(name) {
  try {
    const a = await api('account?name=' + encodeURIComponent(name));
    const L = lvl();
    const btn = (act, label, cls = '') => `<button class="btn small ${cls}" data-act="${act}" data-name="${h(a.name)}">${label}</button>`;
    openDrawer('account', a.name, `<h2>${h(a.name)} ${roleBadge(a.role)}</h2>
      <div>${a.online ? '<span class="badge live">En ligne</span>' : '<span class="badge">Hors ligne</span>'} ${a.banned ? '<span class="badge danger">Banni</span>' : ''} ${tagBadges(a.tags)} <a class="small" data-act="accTags" data-name="${h(a.name)}" data-tags="${h((a.tags || []).join(','))}">✎ étiquettes</a></div>
      <div class="quick-bans"><span class="muted small">Ban rapide :</span>${[[60, '1 h'], [1440, '24 h'], [10080, '7 j'], ...(L >= 2 ? [[0, 'définitif']] : [])].map(([m, l]) => `<button class="btn small ${m ? '' : 'danger'}" data-act="quickBan" data-name="${h(a.name)}" data-min="${m}">${l}</button>`).join('')}</div>
      <div class="acts-grid">
        ${btn('accBan', 'Bannir', 'danger')}${btn('accMute', 'Silence')}
        ${btn('accWarn', 'Avertir')}${btn('accNote', 'Ajouter une note')}${btn('accUndo', 'Annuler une sanction')}
        ${L >= 2 ? btn('accCustomTitle', 'Titre personnalisé') : ''}
        ${L >= 2 ? btn('accXp', 'Niveau / XP') + btn('accElo', 'Elo') + btn('accTitle', 'Titres') + (a.warnings ? btn('accWarnReset', 'Effacer les avertissements') : '') + btn('accEclats', 'Éclats') + btn('accSkin', 'Offrir un skin') + btn('accGiveSet', 'Offrir une collection') + btn('accOutfits', a.outfitsAll ? 'Retirer les tenues offertes' : 'Débloquer toutes les tenues') + btn('accResetQuests', 'Nouvelles quêtes') + btn('accSkinsNone', 'Retirer les skins') + btn('accResetStats', 'Remettre les stats à zéro') + btn('accResetPw', 'Nouveau mot de passe') + btn('accRename', 'Renommer') + btn('accRole', 'Changer le rôle') + btn('accLogout', 'Déconnecter partout') + btn('accDelete', 'Supprimer le compte', 'danger') : ''}
      </div>
      <h3>PROGRESSION</h3><dl class="kv">
        <dt>Niveau</dt><dd><b>${a.level}</b> <span class="muted small">(${a.lvlCur} / ${a.lvlNeed} XP · ${a.xp} XP au total)</span></dd>
        <dt>Elo duel</dt><dd>${a.elo} — ${h(a.rank)} <span class="muted small">(record ${a.eloPeak} · ${a.seasonDuels} duel(s) classé(s) cette saison)</span></dd>
        <dt>Titre</dt><dd>${h(a.title || '—')} <span class="muted small">${a.titles.length} débloqué(s)</span></dd>
        <dt>Succès</dt><dd>${a.achievements.length ? a.achievements.map(h).join(', ') : '<span class="muted">aucun</span>'}</dd>
        <dt>Amis</dt><dd>${a.friends.length ? a.friends.map(h).join(', ') : '<span class="muted">aucun</span>'}</dd>
        <dt>Série de connexion</dt><dd>${a.daily?.streak || 0} jour(s) (record ${a.daily?.best || 0})</dd>
        <dt>Titre personnalisé</dt><dd>${a.customTitle ? h(a.customTitle) : '<span class="muted">aucun</span>'}</dd>
        <dt>Victoires d'affilée</dt><dd>${a.winStreak || 0}</dd><dt>Record du défi de visée</dt><dd>${a.aimBest || '—'}</dd></dl>
      <h3>MAÎTRISE</h3><dl class="kv">
        <dt>Maîtrise des agents</dt><dd>${Object.entries(a.agentStats || {}).map(([id, s]) => [id, masteryOf(s)]).sort((x, y) => y[1].pts - x[1].pts).slice(0, 6).map(([id, m]) => `${h(AGENTS[id]?.name || id)} <b>niv. ${m.level}</b>`).join(' · ') || '<span class="muted">aucune partie</span>'}</dd></dl>
      <h3>MODÉRATION</h3><dl class="kv">
        <dt>Avertissements</dt><dd>${a.warnings ? `<b class="bad">${a.warnings}</b>` : '0'}</dd>
        <dt>Signalements reçus</dt><dd>${a.reports ? `<b class="bad">${a.reports}</b>` : '0'}</dd>
        ${a.avg ? `<dt>Comparé au serveur</dt><dd class="small">Tête : <b class="${a.avg.hs != null && a.stats.kills >= 20 && a.stats.hsKills / a.stats.kills * 100 > a.avg.hs * 1.8 ? 'bad' : ''}">${a.stats.kills ? Math.round((a.stats.hsKills || 0) / a.stats.kills * 100) : 0} %</b> (moyenne ${a.avg.hs ?? '—'} %) · Précision : <b class="${a.avg.acc != null && a.stats.shots >= 100 && a.stats.hits / a.stats.shots * 100 > a.avg.acc * 1.8 ? 'bad' : ''}">${a.stats.shots ? Math.round(a.stats.hits / a.stats.shots * 100) : 0} %</b> (moyenne ${a.avg.acc ?? '—'} %) · K/D ${kd(a.stats.kills, a.stats.deaths)} (moyenne ${a.avg.kd ?? '—'}) <span class="muted">— sur ${a.avg.players} joueur(s) ayant 20 éliminations ou plus</span></dd>` : ''}
        <dt>Anti-triche</dt><dd>${a.suspect ? `<b class="bad">${a.suspect.count} alerte(s)</b>${a.suspect.alerts.map(x => `<div class="small muted">${fmtDate(x.t)} — ${h(x.reason)}</div>`).join('')}` : '<span class="muted">aucune alerte</span>'}</dd>
        ${a.linked?.length ? `<dt>Comptes liés (même IP)</dt><dd>${a.linked.map(l => `<a data-act="openAccount" data-name="${h(l.name)}">${h(l.name)}</a>${l.banned ? ' <span class="badge danger">banni</span>' : ''}`).join(', ')}</dd>` : ''}
        ${a.ipHistory?.length ? `<dt>Dernières IP</dt><dd class="small">${a.ipHistory.map(x => `${h(x.ip)} <span class="muted">(${fmtDate(x.t)})</span>`).join('<br>')}</dd>` : ''}</dl>
      <h3>NOTES DU STAFF</h3>${a.notes.length ? a.notes.map(n => `<div class="small note">${fmtDate(n.t)} · <b>${h(n.by)}</b> : ${h(n.text)} <a class="muted" data-act="accNoteDel" data-name="${h(a.name)}" data-id="${h(n.id)}">supprimer</a></div>`).join('') : '<div class="muted small">Aucune note.</div>'}
      <h3>INFORMATIONS</h3><dl class="kv">
        <dt>Inscrit le</dt><dd>${fmtDate(a.created)}</dd><dt>Dernière connexion</dt><dd>${fmtDate(a.lastSeen)}</dd>
        <dt>Temps de jeu</dt><dd>${fmtDur(a.stats.playTime || 0)} en partie · ${fmtDur(a.stats.online || 0)} connecté</dd><dt>Éclats</dt><dd><b>${a.eclats}</b></dd>
        <dt>Parties / victoires</dt><dd>${a.stats.matches} / ${a.stats.wins}</dd><dt>Éliminations / morts</dt><dd>${a.stats.kills} / ${a.stats.deaths} (K/D ${kd(a.stats.kills, a.stats.deaths)})</dd>
        <dt>Duels gagnés</dt><dd>${a.stats.duelWins} / ${a.stats.duels}</dd><dt>Agent le plus joué</dt><dd>${h(AGENTS[a.topAgent]?.name || a.topAgent)}</dd>
        <dt>Skins possédés</dt><dd>${a.owned.map(id => h(SKINS.find(s => s.id === id)?.name || id)).join(', ')}</dd>
        <dt>Sessions actives</dt><dd>${a.sessions}</dd>${a.ips?.length ? `<dt>IP actuelle</dt><dd>${a.ips.map(h).join(', ')}</dd>` : ''}</dl>
      <h3>HISTORIQUE DES SANCTIONS</h3>${a.sanctions?.length ? a.sanctions.map(x => `<div class="small sanc sanc-${h(x.type)}">${fmtDate(x.t)} · <b>${h(x.by)}</b> · ${h(x.text)}</div>`).join('') : '<div class="muted small">Aucune sanction.</div>'}
      <h3>HISTORIQUE DES BANS</h3>${a.bans.length ? a.bans.map(b => `<div class="small">${fmtDate(b.at)} par ${h(b.by)} — ${h(b.reason)} — expire : ${until(b.until)}</div>`).join('') : '<div class="muted small">Aucun ban actif.</div>'}
      <h3>DERNIÈRES PARTIES</h3>${a.history.length ? `<table><tbody>${a.history.slice(0, 10).map(x => `<tr><td class="small">${fmtDate(x.t)}</td><td>${MODE[x.mode] || x.mode}</td><td class="${x.won ? 'ok' : 'bad'}">${x.won ? 'V' : 'D'} ${h(x.result || '')}</td><td>${x.kills}/${x.deaths}/${x.assists}</td><td class="small">${x.dmg} dég.${x.acc != null ? ` · ${x.acc} %` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="muted small">Aucune partie.</div>'}`);
  } catch (e) { toast(e.message, true); }
}

async function openRoom(id, silent) {
  try {
    const r = await api('room?id=' + encodeURIComponent(id));
    const m = r.match;
    const b = (act, label, cls = '', extra = '') => `<button class="btn small ${cls}" data-act="${act}" data-id="${h(r.id)}" ${extra}>${label}</button>`;
    const team = t => t === 'alpha' ? '<span style="color:#19e3c4">Alpha</span>' : t === 'beta' ? '<span style="color:#ff4f6d">Oméga</span>' : '—';
    const html = `<h2>${h(r.name)}</h2>
      <div>${r.official ? '<span class="badge admin">Officiel</span> ' : ''}${r.quick ? '<span class="badge">Duel rapide</span> ' : ''}${m ? `<span class="badge live">${PHASE[m.phase] || m.phase}</span>${m.paused ? ' <span class="badge danger">PAUSE</span>' : ''}` : '<span class="badge lobby">Lobby</span>'}</div>
      <div class="acts-grid">
        ${!m ? b('roomStart', '▶ Lancer la partie', 'primary') + b('roomSettings', 'Réglages') : ''}
        ${m ? b('roomPause', m.paused ? '▶ Reprendre' : '❚❚ Pause', '', `data-paused="${m.paused ? 1 : 0}"`) : ''}
        ${m && !isFfa(r.mode) ? b('roomSkip', 'Annuler la manche') : ''}
        ${m ? b('roomEnd', 'Terminer la partie', 'danger') : ''}
        ${b('roomMsg', 'Message au salon')}${b('roomBotAdd', '＋ Bot')}${r.bots ? b('roomBotDel', '− Bot') : ''}
        ${m && lvl() >= 2 ? b('trollRoom', '😜 Blague pour toute la partie') : ''}
        ${b('roomClose', 'Fermer le salon', 'danger')}
      </div>
      <dl class="kv"><dt>Mode</dt><dd>${MODE[r.mode]}</dd><dt>Carte</dt><dd>${h(r.map)}</dd><dt>Objectif</dt><dd>${r.mode === 'gungame' ? r.target + ' armes' : isFfa(r.mode) ? r.target + ' éliminations' : 'premier à ' + r.target + ' manches'}</dd>
        <dt>Bots</dt><dd>${DIFF[r.difficulty]}</dd><dt>Hôte</dt><dd>${h(r.host)}</dd>
        ${m ? `<dt>Manche</dt><dd>${!isFfa(r.mode) ? m.round + (m.half ? ' (2e mi-temps)' : '') : '—'}</dd><dt>Score</dt><dd>${!isFfa(r.mode) ? `${team('alpha')} ${m.score.alpha} – ${m.score.beta} ${team('beta')}` : '—'}</dd><dt>Chrono</dt><dd>${fmtDur(m.timer)}</dd>` : ''}</dl>
      <h3>JOUEURS (${r.humans} + ${r.bots} bot(s) / ${r.max})</h3>
      <table><thead><tr><th>Joueur</th><th>Équipe</th><th>Agent</th>${m ? '<th>É/M/A</th><th>PV</th>' : ''}<th></th></tr></thead><tbody>
      ${r.members.map(x => `<tr><td><b>${h(x.name)}</b> ${x.isBot ? '<span class="badge guest">Bot</span>' : ''}</td><td>${team(x.team)}</td><td>${h(AGENTS[x.agent]?.name || '')}</td>
        ${m ? `<td>${x.stats ? `${x.stats.kills}/${x.stats.deaths}/${x.stats.assists}` : '—'}</td><td>${x.stats ? (x.stats.alive ? x.stats.hp : '<span class="bad">mort</span>') : '—'}</td>` : ''}
        <td><div class="acts">${m ? `<button class="btn small" data-act="watch" data-id="${h(x.id)}" title="Observer de son point de vue">👁</button>` : ''}${x.isBot ? `<button class="btn small ghost" data-act="roomBotDel" data-id="${h(r.id)}" data-bot="${h(x.id)}">Retirer</button>` : `<button class="btn small" data-act="kick" data-id="${h(x.id)}" data-name="${h(x.name)}">Expulser</button>${x.stats?.alive ? `<button class="btn small" data-act="slay" data-id="${h(x.id)}" data-name="${h(x.name)}">Éliminer</button>` : ''}`}</div></td></tr>`).join('')}
      </tbody></table>`;
    if (silent && S.drawer?.kind !== 'room') return;
    openDrawer('room', r.id, html);
    S.roomCache = r;
  } catch (e) { if (silent) closeDrawer(); toast(e.message, true); }
}

// ---------- codes cadeaux (1.81) ----------
function codesCard() {
  const d = S.codes || { codes: [], skins: [] }, list = d.codes;
  const state = c => c.disabled ? '<span class="badge danger">DÉSACTIVÉ</span>' : c.expired ? '<span class="badge">EXPIRÉ</span>' : c.full ? '<span class="badge">ÉPUISÉ</span>' : '<span class="badge ok">ACTIF</span>';
  const rw = c => [c.eclats ? `${c.eclats.toLocaleString('fr-FR')} Éclats` : '', c.xp ? `${c.xp.toLocaleString('fr-FR')} XP` : '', c.skin ? `skin ${h(c.skinName || c.skin)}` : ''].filter(Boolean).join(' + ');
  return `<div class="card" style="grid-column:1/-1"><h3>🎁 Codes cadeaux</h3>
    <p class="muted small">Crée un code (ex. <b>NOEL2026</b>) à donner sur Discord, en live ou pendant un événement. Les joueurs le tapent dans la <b>BOUTIQUE</b> (ou ouvrent le lien <b>eclipseee.online/?code=…</b>) et reçoivent la récompense, une seule fois par compte. Limite le nombre d'utilisations pour un concours (« les 20 premiers »).</p>
    <div class="row"><div class="field"><label>Code (vide = au hasard)</label><input id="gc-code" maxlength="20" placeholder="NOEL2026" style="width:150px;text-transform:uppercase"></div>
      <div class="field"><label>Éclats</label><input id="gc-eclats" type="number" min="0" max="100000" value="250" style="width:100px"></div>
      <div class="field"><label>XP</label><input id="gc-xp" type="number" min="0" max="1000000" value="0" style="width:100px"></div>
      <div class="field grow"><label>Skin (facultatif)</label><select id="gc-skin"><option value="">— aucun —</option>${d.skins.map(x => `<option value="${h(x.id)}">${h(x.name)} (${x.price})</option>`).join('')}</select></div></div>
    <div class="row"><div class="field"><label>Utilisations max. (0 = illimité)</label><input id="gc-max" type="number" min="0" max="1000000" value="0" style="width:120px"></div>
      <div class="field"><label>Valable (jours, 0 = toujours)</label><input id="gc-days" type="number" min="0" max="365" value="7" style="width:120px"></div>
      <div class="field"><label>Niveau min.</label><input id="gc-lvl" type="number" min="0" max="100" value="0" style="width:90px"></div>
      <div class="field grow"><label>Note (pour toi)</label><input id="gc-note" maxlength="80" placeholder="Concours Discord du 24/12"></div></div>
    <div class="row"><label class="check"><input type="checkbox" id="gc-announce"> Annoncer le code tout de suite aux joueurs connectés</label><button class="btn primary" data-act="codeCreate">Créer le code</button></div>
    ${list.length ? `<div style="overflow:auto;margin-top:10px"><table><thead><tr><th>Code</th><th>Récompense</th><th>Utilisé</th><th>Expire</th><th>État</th><th>Derniers joueurs</th><th></th></tr></thead><tbody>${list.map(c => `<tr>
      <td><b style="font-family:monospace;font-size:14px">${h(c.code)}</b>${c.note ? `<div class="muted small">${h(c.note)}</div>` : ''}${c.minLevel ? `<div class="muted small">niveau ${c.minLevel} min.</div>` : ''}</td><td>${rw(c)}</td>
      <td><b>${c.uses}</b>${c.maxUses ? ` / ${c.maxUses}` : ''}</td><td>${c.expires ? fmtDate(c.expires) : 'jamais'}</td><td>${state(c)}</td>
      <td class="small">${c.who.length ? c.who.slice(0, 5).map(w => `<a data-act="openAccount" data-name="${h(w.name)}">${h(w.name)}</a>`).join(', ') : '<span class="muted">personne</span>'}</td>
      <td style="white-space:nowrap"><button class="btn small" data-act="codeCopy" data-code="${h(c.code)}">Copier le lien</button> <button class="btn small" data-act="codeToggle" data-code="${h(c.code)}">${c.disabled ? 'Réactiver' : 'Désactiver'}</button> <button class="btn small danger" data-act="codeDelete" data-code="${h(c.code)}">Suppr.</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small" style="margin-top:8px">Aucun code pour le moment.</p>'}</div>`;
}

// ---------- blagues de l'administrateur (1.15) ----------
async function trollModal(target, title) {
  let info; try { info = await api('trollLog'); } catch (e) { toast(e.message, true); return; }
  if (!info.on) { toast('Les blagues sont désactivées (Configuration → Blagues et événements).', true); return; }
  const log = info.log.slice(0, 8).map(x => `<div class="small">${fmtDate(x.t)} · <b>${h(x.by)}</b> → ${h(x.target)} : ${h(x.label)}${x.s ? ` (${x.s} s)` : ''}</div>`).join('') || '<div class="muted small">Aucune blague pour le moment.</div>';
  const v = await modal({ title, body: `<p class="muted small">Effet temporaire, visible seulement par le joueur visé (sauf mention). Le joueur voit une pastille « Blague de l'admin ». Jamais en tournoi ni en duel classé.</p><div class="field"><label>Journal des blagues</label>${log}</div>`,
    fields: [{ name: 'kind', label: 'Blague', type: 'select', value: 'spin', options: [...info.kinds.map(k => [k.k, k.name + (k.all ? ' — visible par toute la partie' : '') + (k.max ? ` — ${k.max} s max.` : '')]), ['stop', '⛔ Arrêter toutes les blagues en cours']] },
      { name: 'seconds', label: `Durée (secondes, ${info.max} max.)`, type: 'number', value: '10', min: 3, max: info.max }],
    ok: 'Envoyer' });
  if (!v) return;
  const r = await act('troll', { ...target, kind: v.kind, seconds: +v.seconds });
  if (r) toast(v.kind === 'stop' ? 'Blagues arrêtées' : `Blague envoyée (${r.sent} joueur${r.sent > 1 ? 's' : ''})`);
}

// ---------- actions ----------
const durationField = (value = '60') => ({ name: 'minutes', label: 'Durée', type: 'select', value, options: lvl() >= 2 ? DURATIONS : DURATIONS.filter(([v]) => v !== '0' && +v <= 10080) });
const ACT = {
  refresh: () => refresh(),
  logout,
  closeDrawer,
  range: d => { S.range = +d.v; render(); },
  // joueurs connectés
  async pm(d) { const v = await modal({ title: `Message privé à ${d.name}`, fields: [{ name: 'text', label: 'Message', type: 'textarea', required: true }], ok: 'Envoyer' }); if (v?.text) act('message', { id: d.id, text: v.text }, 'Message envoyé'); },
  async kick(d) { const v = await modal({ title: `Expulser ${d.name}`, fields: [{ name: 'reason', label: 'Raison (affichée au joueur)', maxlength: 200 }], ok: 'Expulser', danger: true }); if (v) act('kick', { id: d.id, reason: v.reason }, `${d.name} a été expulsé`); },
  async mute(d) { const v = await modal({ title: `Réduire ${d.name} au silence`, fields: [durationField('60'), { name: 'reason', label: 'Raison', maxlength: 200 }], ok: 'Appliquer' }); if (v) act('mute', { id: d.id, minutes: +v.minutes, reason: v.reason }, `${d.name} ne peut plus écrire`); },
  async ban(d) {
    const v = await modal({ title: `Bannir ${d.name}`, fields: [durationField('1440'), { name: 'reason', label: 'Raison (affichée au joueur)', maxlength: 200, required: true }, { name: 'withIp', label: 'Bannir aussi son adresse IP', type: 'checkbox' }], ok: 'Bannir', danger: true });
    if (v) act('ban', { id: d.id, minutes: +v.minutes, reason: v.reason, withIp: v.withIp }, `${d.name} a été banni`);
  },
  async slay(d) { if (await confirmBox(`Éliminer ${d.name} dans sa partie en cours ?`, { ok: 'Éliminer' })) act('slay', { id: d.id }, `${d.name} a été éliminé`); },
  // blagues (1.15)
  troll: d => trollModal({ id: d.id }, `Blague pour ${d.name}`),
  trollRoom: d => trollModal({ room: d.id }, 'Blague pour toute la partie'),
  trollSelf: () => trollModal({ self: true }, 'Tester une blague sur moi'),
  async accCustomTitle(d) { const v = await modal({ title: `Titre personnalisé de ${d.name}`, fields: [{ name: 'title', label: 'Titre (24 caractères max., vide = retirer)', maxlength: 24 }], ok: 'Enregistrer' }); if (v) { await act('customTitle', { name: d.name, title: v.title }, 'Titre enregistré'); openAccount(d.name); } },
  fbDone: d => act('feedbackDone', { id: d.id }),
  async fbDel(d) { if (await confirmBox('Supprimer ce message ?')) act('feedbackDone', { id: d.id, remove: true }, 'Supprimé'); },
  pollCreate: () => { const opts = [1, 2, 3, 4].map(i => $('poll-o' + i).value.trim()).filter(Boolean); act('pollCreate', { question: $('poll-q').value.trim(), options: opts }, 'Sondage publié'); },
  async pollClose() { if (await confirmBox('Clore le sondage en cours ?')) act('pollClose', {}, 'Sondage clos'); },
  openAccount: d => openAccount(d.name),
  async creatorToggle(d) { if (!d.off || await confirmBox(`Désactiver le code ${d.code} ? Ses soutiens ne lui rapporteront plus rien.`)) act('creatorToggle', { code: d.code, off: !!d.off }, d.off ? 'Code désactivé' : 'Code réactivé'); },
  openRoom: d => openRoom(d.id),
  // comptes
  accFilter: d => { S.acc.filter = d.v; S.acc.page = 1; show('accounts'); },
  accSort: d => { const a = S.acc; if (a.sort === d.k) a.dir = a.dir === 'asc' ? 'desc' : 'asc'; else { a.sort = d.k; a.dir = d.k === 'name' ? 'asc' : 'desc'; } refresh(); },
  accPage: d => { S.acc.page = +d.v; refresh(); },
  async accBan(d) { const v = await modal({ title: `Bannir le compte ${d.name}`, fields: [durationField('1440'), { name: 'reason', label: 'Raison', required: true, maxlength: 200 }], ok: 'Bannir', danger: true }); if (v && await act('ban', { name: d.name, minutes: +v.minutes, reason: v.reason }, 'Compte banni')) openAccount(d.name); },
  async accMute(d) { const v = await modal({ title: `Silence pour ${d.name}`, fields: [durationField('60'), { name: 'reason', label: 'Raison', maxlength: 200 }], ok: 'Appliquer' }); if (v) act('mute', { name: d.name, minutes: +v.minutes, reason: v.reason }, 'Silence appliqué'); },
  async accEclats(d) {
    const v = await modal({ title: `Éclats de ${d.name}`, fields: [{ name: 'mode', label: 'Opération', type: 'select', value: 'add', options: [['add', 'Ajouter (ou retirer avec un nombre négatif)'], ['set', 'Définir le total']] }, { name: 'value', label: 'Montant', type: 'number', value: 500, required: true }], ok: 'Appliquer' });
    if (v && await act('account/eclats', { name: d.name, mode: v.mode, value: +v.value }, 'Éclats mis à jour')) openAccount(d.name);
  },
  async accSkin(d) {
    const v = await modal({ title: `Offrir un skin à ${d.name}`, fields: [{ name: 'skin', label: 'Skin', type: 'select', value: 'all', options: [['all', '★ Tous les skins'], ...SKINS.filter(s => s.id !== 'default').map(s => [s.id, `${s.name} (${s.price} Éclats)`])] }], ok: 'Offrir' });
    if (v && await act('account/skins', { name: d.name, skin: v.skin }, 'Skin offert')) openAccount(d.name);
  },
  async accGiveSet(d) {
    const sets = [...new Set(SKINS.filter(s => s.set).map(s => s.set))];
    const v = await modal({ title: `Offrir une collection à ${d.name}`, fields: [{ name: 'set', label: 'Collection', type: 'select', options: sets.map(x => [x, x]) }], ok: 'Offrir' });
    if (v?.set && await act('account/giveSet', { name: d.name, set: v.set }, `Collection ${v.set} offerte`)) openAccount(d.name);
  },
  async accOutfits(d) { if (await act('account/outfitsAll', { name: d.name }, 'Tenues mises à jour')) openAccount(d.name); },
  async accResetQuests(d) { if (await confirmBox(`Donner de nouvelles quêtes à ${d.name} ?`, { danger: false })) act('account/resetQuests', { name: d.name }, 'Quêtes renouvelées'); },
  async questsResetAll() { if (await confirmBox('Donner de nouvelles quêtes à TOUS les joueurs (la progression des quêtes en cours est perdue) ?')) act('questsResetAll', {}, 'Quêtes renouvelées pour tous'); },
  async accSkinsNone(d) { if (await confirmBox(`Retirer tous les skins de ${d.name} ?`)) { await act('account/skins', { name: d.name, skin: 'none' }, 'Skins retirés'); openAccount(d.name); } },
  async accResetStats(d) { if (await confirmBox(`Remettre à zéro les statistiques de ${d.name} ?`)) { await act('account/resetStats', { name: d.name }, 'Statistiques remises à zéro'); openAccount(d.name); } },
  async accResetPw(d) {
    if (!await confirmBox(`Générer un nouveau mot de passe pour ${d.name} ? Il sera déconnecté de partout.`)) return;
    const r = await act('account/resetPassword', { name: d.name });
    if (r) await modal({ title: 'Nouveau mot de passe', body: `<p>Transmets ce mot de passe à <b>${h(d.name)}</b> en privé. Il ne sera plus affiché.</p><div class="secret">${h(r.password)}</div>`, ok: 'J\'ai noté le mot de passe', noCancel: true });
  },
  async accRename(d) { const v = await modal({ title: `Renommer ${d.name}`, fields: [{ name: 'newName', label: 'Nouveau pseudo', value: d.name, maxlength: 16, required: true, help: '3 à 16 caractères : lettres, chiffres, _ ou -' }], ok: 'Renommer' }); if (v && await act('account/rename', { name: d.name, newName: v.newName }, 'Compte renommé')) { closeDrawer(); refresh(); } },
  async accRole(d) {
    const opts = lvl() >= 3 ? [['player', 'Joueur'], ['mod', 'Modérateur'], ['admin', 'Administrateur'], ['owner', 'Propriétaire']] : [['player', 'Joueur'], ['mod', 'Modérateur']];
    const v = await modal({ title: `Rôle de ${d.name}`, fields: [{ name: 'role', label: 'Rôle', type: 'select', value: 'mod', options: opts }], ok: 'Appliquer' });
    if (v && await act('account/role', { name: d.name, role: v.role }, 'Rôle mis à jour')) openAccount(d.name);
  },
  async accLogout(d) { if (await confirmBox(`Déconnecter ${d.name} de tous ses appareils ?`, { danger: false })) act('account/logout', { name: d.name }, 'Sessions révoquées'); },
  async accDelete(d) {
    const v = await modal({ title: `Supprimer ${d.name}`, body: '<p>Action <b>définitive</b> : le compte, ses Éclats et ses skins seront perdus.</p>', fields: [{ name: 'confirm', label: `Tape « ${d.name} » pour confirmer` }], ok: 'Supprimer définitivement', danger: true });
    if (v && v.confirm === d.name) { if (await act('account/delete', { name: d.name }, 'Compte supprimé')) closeDrawer(); } else if (v) toast('Confirmation incorrecte', true);
  },
  exportAccounts: () => download('export/accounts', 'eclipse-comptes.csv'),
  async accWarn(d) {
    const v = await modal({ title: `Avertir ${d.name}`, body: `<p class="muted small">Le joueur reçoit le message immédiatement s'il est connecté. ${S.config?.warnBanAt ? '' : ''}Au seuil configuré (Configuration → Chat), un ban de 24 h est appliqué automatiquement.</p>`, fields: [{ name: 'reason', label: 'Motif (affiché au joueur)', required: true, maxlength: 200 }], ok: 'Avertir' });
    if (!v) return;
    const r = await act('warn', { name: d.name, reason: v.reason });
    if (r) { toast(r.banned ? `${d.name} : ${r.warnings} avertissements, ban automatique de 24 h` : `Avertissement n°${r.warnings} envoyé`); if (S.drawer?.kind === 'account') openAccount(d.name); }
  },
  async accWarnReset(d) { if (await confirmBox(`Effacer les avertissements de ${d.name} ?`, { danger: false })) { await act('warn/reset', { name: d.name }, 'Avertissements effacés'); openAccount(d.name); } },
  async accNote(d) { const v = await modal({ title: `Note interne sur ${d.name}`, body: '<p class="muted small">Visible uniquement par l\'équipe.</p>', fields: [{ name: 'text', label: 'Note', type: 'textarea', required: true, max: 500 }], ok: 'Ajouter' }); if (v?.text && await act('account/note', { name: d.name, text: v.text }, 'Note ajoutée')) openAccount(d.name); },
  async accNoteDel(d) { if (await confirmBox('Supprimer cette note ?')) { await act('account/note', { name: d.name, delete: d.id }, 'Note supprimée'); openAccount(d.name); } },
  async accXp(d) {
    const v = await modal({ title: `Niveau de ${d.name}`, fields: [{ name: 'mode', label: 'Opération', type: 'select', value: 'level', options: [['level', 'Définir le niveau'], ['add', 'Ajouter de l\'XP (négatif pour retirer)']] }, { name: 'value', label: 'Valeur', type: 'number', value: 10, required: true }], ok: 'Appliquer' });
    if (v && await act('account/xp', { name: d.name, mode: v.mode, value: +v.value }, 'Progression mise à jour')) openAccount(d.name);
  },
  async accElo(d) { const v = await modal({ title: `Elo de ${d.name}`, fields: [{ name: 'value', label: 'Nouvel Elo', type: 'number', value: 1000, min: 0, max: 5000, required: true }], ok: 'Appliquer' }); if (v && await act('account/elo', { name: d.name, value: +v.value }, 'Elo mis à jour')) openAccount(d.name); },
  async accTitle(d) {
    const v = await modal({ title: `Titres de ${d.name}`, fields: [{ name: 'title', label: 'Titre', type: 'select', value: 'fondateur', options: Object.entries(TITLES) }, { name: 'op', label: 'Action', type: 'select', value: 'add', options: [['add', 'Attribuer'], ['remove', 'Retirer']] }], ok: 'Appliquer' });
    if (v && await act('account/title', { name: d.name, title: v.title, remove: v.op === 'remove' }, 'Titres mis à jour')) openAccount(d.name);
  },
  // anti-triche, parties, progression, économie
  suspectClear: d => act('suspect/clear', { key: d.key }, 'Alertes effacées'),
  async accTags(d) {
    const cur = new Set((d.tags || '').split(',').filter(Boolean));
    const v = await modal({ title: `Étiquettes de ${d.name}`, body: '<p class="muted small">Visibles uniquement par le staff. « Surveillé » et « Suspect » préviennent le staff (et Discord) à chaque connexion.</p>', fields: Object.entries(TAGS).map(([k, [l]]) => ({ name: k, label: l, type: 'checkbox', value: cur.has(k) })), ok: 'Enregistrer' });
    if (!v) return;
    await act('account/tags', { name: d.name, tags: Object.keys(TAGS).filter(k => v[k]) }, 'Étiquettes enregistrées');
    openAccount(d.name);
  },
  async quickBan(d) {
    const m = Number(d.min);
    const v = await modal({ title: `Bannir ${d.name} ${m ? (m >= 1440 ? m / 1440 + ' jour(s)' : m / 60 + ' heure(s)') : 'définitivement'}`, fields: [{ name: 'reason', label: 'Raison (affichée au joueur)', maxlength: 200, required: true }], ok: 'Bannir', danger: true });
    if (!v) return;
    await act('ban', { name: d.name, minutes: m, reason: v.reason }, `${d.name} banni`);
    openAccount(d.name);
  },
  async filterTest() {
    const t = $('ft-text').value; if (!t.trim()) return;
    try { const r = await api('filter/test', { text: t }); $('ft-out').innerHTML = `Résultat : <b>${h(r.out)}</b>${r.hits.length ? ` · mots détectés : ${r.hits.map(h).join(', ')}` : ' · aucun mot filtré'}${r.link ? ' · <span class="bad">contient un lien (bloqué si l\'option est active)</span>' : ''}`; } catch (e) { toast(e.message, true); }
  },
  discordTest: () => act('discord/test', {}, 'Message de test envoyé (vérifie ton salon Discord)'),
  async globalSearch() {
    const q = $('gsearch').value.trim(); if (q.length < 2) return;
    try {
      const r = await api('search?q=' + encodeURIComponent(q));
      const sec = (t, rows) => rows.length ? `<h3>${t}</h3>${rows.join('')}` : '';
      const html = sec('Comptes', r.accounts.map(a => `<div class="sr"><a data-act="openAccount" data-name="${h(a.name)}">${h(a.name)}</a> <span class="muted small">niv. ${a.level}</span>${a.banned ? ' <span class="badge danger">banni</span>' : ''}</div>`))
        + sec('Joueurs en ligne', r.players.map(p => `<div class="sr"><b>${h(p.name)}</b> ${p.inMatch ? `<button class="btn small" data-act="watch" data-id="${h(p.id)}">👁 Regarder</button>` : '<span class="muted small">dans le menu</span>'}</div>`))
        + sec('Salons', r.rooms.map(x => `<div class="sr"><a data-act="openRoom" data-id="${h(x.id)}">${h(x.name)}</a> <span class="muted small">${x.state === 'playing' ? 'en jeu' : 'lobby'}</span></div>`))
        + sec('Clans', r.clans.map(c => `<div class="sr"><b>[${h(c.tag)}]</b> ${h(c.name)}</div>`))
        + sec('Tournois', r.tournaments.map(t => `<div class="sr">${h(t.name)} <span class="muted small">${h(t.status)}</span></div>`));
      openDrawer('search', 'Recherche', `<h2>Recherche : « ${h(q)} »</h2>${html || '<p class="muted">Aucun résultat.</p>'}`);
    } catch (e) { toast(e.message, true); }
  },
  watch: d => { window.open('/?observer=' + encodeURIComponent(d.id), '_blank', 'noopener'); toast('Observation ouverte dans un nouvel onglet (connecte-toi au jeu avec ton compte staff si besoin).'); },
  async acToggle(d) { const on = d.on === '1'; if (on || await confirmBox('Désactiver l\'anti-triche ? Les tricheurs ne seront plus bloqués ni signalés tant qu\'il est désactivé.', { ok: 'Désactiver' })) act('anticheat/toggle', { on }, on ? 'Anti-triche réactivé' : 'Anti-triche désactivé'); },
  async tourEdit(d) {
    const t = (S.tours || []).find(x => x.id === d.id); if (!t) return;
    const open = t.status === 'open';
    const v = await modal({ title: `Modifier « ${t.name} »`, fields: [
      { name: 'name', label: 'Nom', value: t.name, maxlength: 40 },
      ...(open ? [
        { name: 'mode', label: 'Mode', type: 'select', value: t.mode || 'duel', options: Object.entries(TMODE) },
        { name: 'map', label: 'Carte', type: 'select', value: t.map || 'random', options: TOUR_MAPS },
        { name: 'size', label: 'Places (duel : 4/8/16/32 · BR : 4/8/12/16)', type: 'number', value: t.size, min: 4, max: 32 },
        { name: 'target', label: 'Duel : manches pour gagner · BR : nombre de parties', type: 'number', value: t.target, min: 1, max: 7 },
        { name: 'startAt', label: 'Départ automatique', type: 'datetime-local', value: t.startAt ? new Date(t.startAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '' },
      ] : []),
      { name: 'prize', label: 'Éclats pour le vainqueur', type: 'number', value: t.prize, min: 0, max: 100000 },
      { name: 'minLevel', label: 'Niveau minimum (inscriptions par les joueurs)', type: 'number', value: t.minLevel, min: 1, max: 100 },
    ], ok: 'Enregistrer' });
    if (!v) return;
    act('tournament/update', { id: t.id, ...v, ...(open ? { startAt: v.startAt ? new Date(v.startAt).getTime() : null } : {}) }, 'Tournoi modifié');
  },
  async tourAdd(d) { const v = await modal({ title: 'Inscrire un joueur', fields: [{ name: 'name', label: 'Pseudo du compte', required: true, maxlength: 16, help: 'Même si le tournoi est complet ou si son niveau est trop bas.' }], ok: 'Inscrire' }); if (v) act('tournament/addPlayer', { id: d.id, name: v.name }, 'Joueur inscrit'); },
  async tourKick(d) { if (await confirmBox(`Retirer ${d.name} du tournoi ? (pendant un tableau en cours : disqualifié, son adversaire passe)`, { ok: 'Retirer' })) act('tournament/removePlayer', { id: d.id, name: d.name }, 'Joueur retiré'); },
  async tourReset(d) { if (await confirmBox('Relancer ce match / cette partie ? Le salon en cours est fermé et les joueurs doivent revenir.', { danger: false, ok: 'Relancer' })) act('tournament/resetMatch', { id: d.id, match: d.match || '' }, 'Relancé'); },
  tourForce: d => act('tournament/forceGame', { id: d.id }, 'Partie lancée avec les joueurs présents'),
  async tourPts(d) { const v = await modal({ title: `Points de ${d.name}`, fields: [{ name: 'delta', label: 'Ajouter (ou retirer avec un nombre négatif)', type: 'number', value: 0, min: -1000, max: 1000 }], ok: 'Appliquer' }); if (v) act('tournament/points', { id: d.id, name: d.name, delta: +v.delta }, 'Points ajustés'); },
  tourLock: d => act('tournament/lock', { id: d.id, locked: d.locked === '1' }, d.locked === '1' ? 'Inscriptions verrouillées' : 'Inscriptions rouvertes'),
  tourDup: d => act('tournament/duplicate', { id: d.id }, 'Tournoi dupliqué'),
  async tourMsg(d) { const v = await modal({ title: 'Message aux participants', fields: [{ name: 'text', label: 'Message (200 caractères)', required: true, maxlength: 200 }], ok: 'Envoyer' }); if (v) { const r = await act('tournament/message', { id: d.id, text: v.text }); if (r) toast(`Message envoyé à ${r.count} participant(s) connecté(s)`); } },
  async tourCreate() {
    const v = await modal({ title: 'Nouveau tournoi', fields: [
      { name: 'name', label: 'Nom', required: true, maxlength: 40, placeholder: 'Coupe du samedi' },
      { name: 'mode', label: 'Mode', type: 'select', value: 'duel', options: Object.entries(TMODE), help: 'Duel : tableau à élimination directe. Battle Royale : série de parties, classement aux points (place + 2 par élimination).' },
      { name: 'map', label: 'Carte', type: 'select', value: 'random', options: TOUR_MAPS, help: 'BOURG et VALLÉE pour le Battle Royale ; les autres cartes pour les duels.' },
      { name: 'size', label: 'Places', type: 'select', value: '8', options: [['4', '4 joueurs'], ['8', '8 joueurs'], ['12', '12 joueurs (BR)'], ['16', '16 joueurs'], ['32', '32 joueurs (duel)']] },
      { name: 'target', label: 'Duel : manches pour gagner un match · BR : nombre de parties', type: 'select', value: '3', options: [['1', '1 (BR)'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['7', '7 (duel)']] },
      { name: 'prize', label: 'Éclats pour le vainqueur (le finaliste reçoit la moitié)', type: 'number', value: 2000, min: 0, max: 100000 },
      { name: 'minLevel', label: 'Niveau minimum', type: 'number', value: 1, min: 1, max: 100 },
      { name: 'startAt', label: 'Départ automatique (facultatif)', type: 'datetime-local', help: 'Laisse vide pour lancer toi-même. Il faut au moins 2 inscrits.' },
    ], ok: 'Créer' });
    if (!v) return;
    act('tournament/create', { ...v, startAt: v.startAt ? new Date(v.startAt).getTime() : null }, 'Tournoi créé : les joueurs connectés sont prévenus');
  },
  async tourStart(d) { if (await confirmBox('Lancer le tournoi maintenant ? Les inscriptions seront fermées et le tableau tiré au sort.', { danger: false, ok: 'Lancer' })) act('tournament/start', { id: d.id }, 'Tournoi lancé'); },
  async tourCancel(d) { if (await confirmBox('Annuler ce tournoi ? Les matchs en cours seront interrompus, aucune récompense ne sera versée.', { ok: 'Annuler le tournoi' })) act('tournament/cancel', { id: d.id }, 'Tournoi annulé'); },
  async tourDelete(d) { if (await confirmBox('Supprimer ce tournoi de l\'historique ?', { ok: 'Supprimer' })) act('tournament/delete', { id: d.id }, 'Tournoi supprimé'); },
  async tourWinner(d) { if (await confirmBox(`Déclarer ${d.name} vainqueur de ce match ? (litige, déconnexion…)`, { danger: false, ok: 'Confirmer' })) act('tournament/winner', { id: d.id, match: d.match, name: d.name }, 'Match arbitré'); },
  async clanDisband(d) { if (await confirmBox(`Dissoudre le clan [${d.tag}] ? Tous ses membres seront retirés.`, { ok: 'Dissoudre' })) act('clan/disband', { tag: d.tag }, 'Clan dissous'); },
  async clanKick(d) { if (await confirmBox(`Retirer ${d.name} du clan [${d.tag}] ?`, { ok: 'Retirer' })) act('clan/kick', { tag: d.tag, name: d.name }, `${d.name} retiré du clan`); },
  async clanRename(d) { const v = await modal({ title: `Renommer [${d.tag}]`, fields: [{ name: 'name', label: 'Nouveau nom (la description est effacée)', value: d.name, maxlength: 24, required: true }], ok: 'Renommer' }); if (v?.name) act('clan/rename', { tag: d.tag, name: v.name }, 'Clan renommé'); },
  matchMode: d => { S.matchMode = d.v; show('matches'); },
  exportMatches: () => download('export/matches', 'eclipse-parties.csv'),
  lbKind: d => { S.lbKind = d.v; refresh(); },
  async seSave(_, __, replayIntro = false) {
    const end = $('se-end').value;
    const n = Number($('se-n').value), cur = S.sea?.season?.n;
    if (n && cur && n !== cur && !await confirmBox(`Passer à la saison ${n} ? Le pass de combat de tous les joueurs repart du niveau 0 (les récompenses déjà réclamées restent).`, { ok: 'Changer de saison' })) return;
    const r = await act('season/edit', { n, chapter: Number($('se-ch').value), name: $('se-name').value, theme: $('se-theme').value, tagline: $('se-tag').value, features: $('se-feat').value.split('\n').map(x => x.trim()).filter(Boolean), endsAt: end ? new Date(end + 'T23:00:00').getTime() : 0, replayIntro }, replayIntro ? 'Intro rejouée pour tout le monde' : 'Saison enregistrée');
    if (r) { S.sea = { ...S.sea, ...r }; render(); }
  },
  async passReset() { if (await confirmBox('Remettre le pass de combat à zéro pour TOUS les joueurs ? Tout le monde repart du niveau 0 (les récompenses déjà réclamées restent acquises).', { ok: 'Remettre à zéro' })) { const r = await act('season/edit', { passReset: true }, 'Pass de combat remis à zéro'); if (r) { S.sea = await api('seasonal'); render(); } } },
  async seIntro() { if (await confirmBox('Rejouer l\'intro de la saison pour tous les joueurs (à leur prochaine visite du menu) ?', { ok: 'Rejouer', danger: false })) ACT.seSave(null, null, true); },
  async evSave() {
    const events = {};
    document.querySelectorAll('[data-ev]').forEach(tr => { const g = f => tr.querySelector(`[data-f="${f}"]`); const md = v => (v ? v.slice(5) : undefined);
      events[tr.dataset.ev] = { on: g('on').checked, start: md(g('start').value), end: md(g('end').value), xp: Number(g('xp').value), eclats: Number(g('eclats').value), name: g('name')?.value, emoji: g('emoji')?.value, greet: g('greet')?.value }; });
    const r = await act('seasonal/events', { events, force: $('ev-force').value }, 'Calendrier enregistré');
    if (r) { S.sea = await api('seasonal'); render(); }
  },
  async seasonNew() {
    const v = await modal({ title: 'Nouvelle saison', body: `<p>La saison <b>${h(S.seasons.season.name)}</b> se termine : les joueurs classés reçoivent leur récompense de rang, puis leur Elo est rapproché de 1 000 de moitié. Action définitive.</p>`, fields: [{ name: 'name', label: 'Nom de la nouvelle saison', value: `Saison ${S.seasons.season.n + 1}`, maxlength: 40 }, { name: 'rewards', label: 'Distribuer les récompenses de rang', type: 'checkbox', value: true }], ok: 'Lancer la nouvelle saison', danger: true });
    if (v) { const r = await act('season/new', { name: v.name, rewards: v.rewards }); if (r) toast(`${r.season.name} lancée · ${r.rewarded} joueur(s) récompensé(s)`); }
  },
  eventStop: () => act('config/save', { patch: { eventUntil: 0 } }, 'Événement arrêté'),
  async questsSave() {
    const quests = {};
    for (const tr of document.querySelectorAll('tr[data-q]')) quests[tr.dataset.q] = { off: !tr.querySelector('[data-qf=on]').checked, eclats: tr.querySelector('[data-qf=eclats]').value, xp: tr.querySelector('[data-qf=xp]').value };
    await act('quests/save', { quests }, 'Quêtes enregistrées');
  },
  async codeCreate() {
    const body = { code: $('gc-code').value.trim(), eclats: +$('gc-eclats').value || 0, xp: +$('gc-xp').value || 0, skin: $('gc-skin').value, maxUses: +$('gc-max').value || 0, days: +$('gc-days').value || 0, minLevel: +$('gc-lvl').value || 0, note: $('gc-note').value, announce: $('gc-announce').checked };
    const r = await act('codes/create', body, 'Code cadeau créé');
    if (r) { S.codes = await api('codes'); render(); toast(`Code ${r.code.code} créé${r.sent ? ` et annoncé à ${r.sent} joueur(s)` : ''}`); }
  },
  codeCopy(d) { const t = `https://eclipseee.online/?code=${encodeURIComponent(d.code)}`; (navigator.clipboard?.writeText(`Code cadeau ECLIPSE : ${d.code} → ${t}`) || Promise.reject()).then(() => toast('Code et lien copiés : colle-les sur Discord'), () => toast(t)); },
  async codeToggle(d) { const r = await act('codes/toggle', { code: d.code }); if (r) { S.codes = await api('codes'); render(); } },
  async codeDelete(d) { if (await confirmBox(`Supprimer le code ${d.code} ? Il ne marchera plus (ceux qui l'ont déjà utilisé gardent leur récompense).`, { ok: 'Supprimer' })) { const r = await act('codes/delete', { code: d.code }, 'Code supprimé'); if (r) { S.codes = await api('codes'); render(); } } },
  async gift() {
    const eclats = +$('gift-eclats').value || 0, xp = +$('gift-xp').value || 0, target = $('gift-target').value;
    if (!await confirmBox(`Offrir ${eclats} Éclats et ${xp} XP à ${target === 'online' ? 'tous les joueurs connectés' : 'tous les comptes'} ?`, { danger: false, ok: 'Offrir' })) return;
    const r = await act('gift', { eclats, xp, target, message: $('gift-msg').value });
    if (r) toast(`Cadeau envoyé à ${r.count} compte(s)`);
  },
  async schedAdd() {
    const text = $('sc-text').value.trim(), at = new Date($('sc-at').value).getTime();
    if (!text || !at) return toast('Écris un message et choisis une date', true);
    if (await act('schedule/add', { text, at, repeat: +$('sc-rep').value }, 'Annonce programmée')) $('sc-text').value = '';
  },
  schedDel: d => act('schedule/delete', { id: d.id }, 'Annonce supprimée'),
  namesSave: () => act('names/save', { words: $('name-words').value.split('\n') }, 'Liste enregistrée'),
  // salons
  async roomCreate() {
    const v = await modal({ title: 'Créer un salon officiel', body: '<p class="muted small">Un salon officiel reste ouvert même vide ; le premier joueur qui le rejoint en devient l\'hôte.</p>', fields: [
      { name: 'name', label: 'Nom', value: 'Salon officiel', maxlength: 28 },
      { name: 'mode', label: 'Mode', type: 'select', value: 'assault', options: Object.entries(MODE) },
      { name: 'mapId', label: 'Carte', type: 'select', value: 'dune', options: Object.values(MAP_INFO).map(m => [m.id, `${m.name}${m.small ? ' (duel)' : ''}`]), help: 'Si la carte ne correspond pas au mode, une carte adaptée est choisie.' },
      { name: 'difficulty', label: 'Difficulté des bots', type: 'select', value: 'normal', options: Object.entries(DIFF) },
      { name: 'bots', label: 'Nombre de bots', type: 'number', value: 0, min: 0, max: 9 },
    ], ok: 'Créer' });
    if (v) act('room/create', { ...v, bots: +v.bots }, 'Salon créé');
  },
  roomStart: d => act('room/start', { id: d.id }, 'Partie lancée').then(() => openRoom(d.id)),
  roomPause: d => act('room/pause', { id: d.id, paused: d.paused !== '1' }, d.paused === '1' ? 'Partie reprise' : 'Partie en pause').then(() => openRoom(d.id)),
  async roomSkip(d) { if (await confirmBox('Annuler la manche en cours ? Aucune équipe ne marque de point.', { ok: 'Annuler la manche' })) { await act('room/skip', { id: d.id }, 'Manche annulée'); openRoom(d.id); } },
  async roomEnd(d) {
    const r = S.roomCache;
    const opts = [['', 'Aucun vainqueur'], ...(isFfa(r.mode) ? r.members.map(m => [m.id, m.name]) : [['alpha', 'Équipe Alpha'], ['beta', 'Équipe Oméga']])];
    const v = await modal({ title: 'Terminer la partie', fields: [{ name: 'winner', label: 'Vainqueur', type: 'select', value: '', options: opts }], ok: 'Terminer', danger: true });
    if (v) { await act('room/end', { id: d.id, winner: v.winner || null }, 'Partie terminée'); openRoom(d.id); }
  },
  async roomMsg(d) { const v = await modal({ title: 'Message au salon', fields: [{ name: 'text', label: 'Message (affiché dans le chat du salon)', type: 'textarea', required: true }], ok: 'Envoyer' }); if (v?.text) act('room/message', { id: d.id, text: v.text }, 'Message envoyé'); },
  async roomBotAdd(d) {
    const r = S.roomCache;
    let team = '';
    if (!isFfa(r.mode)) { const v = await modal({ title: 'Ajouter un bot', fields: [{ name: 'team', label: 'Équipe', type: 'select', value: '', options: [['', 'Équilibrer automatiquement'], ['alpha', 'Alpha'], ['beta', 'Oméga']] }], ok: 'Ajouter' }); if (!v) return; team = v.team; }
    await act('room/bot', { id: d.id, action: 'add', team }, 'Bot ajouté'); openRoom(d.id);
  },
  roomBotDel: d => act('room/bot', { id: d.id, action: 'remove', botId: d.bot }, 'Bot retiré').then(() => openRoom(d.id)),
  async roomSettings(d) {
    const r = S.roomCache;
    const v = await modal({ title: 'Réglages du salon', fields: [
      { name: 'name', label: 'Nom', value: r.name, maxlength: 28 },
      { name: 'mode', label: 'Mode', type: 'select', value: r.mode, options: Object.entries(MODE), help: 'Changer de mode retire les bots.' },
      { name: 'mapId', label: 'Carte', type: 'select', value: r.mapId, options: mapsForMode(r.mode).map(id => [id, MAP_INFO[id].name]) },
      { name: 'target', label: isFfa(r.mode) ? 'Éliminations pour gagner' : 'Manches pour gagner', type: 'number', value: r.target, min: 2, max: 60 },
      { name: 'difficulty', label: 'Difficulté des bots', type: 'select', value: r.difficulty, options: Object.entries(DIFF) },
    ], ok: 'Enregistrer' });
    if (v) { await act('room/settings', { id: d.id, ...v }, 'Salon mis à jour'); openRoom(d.id); }
  },
  async roomClose(d) { if (await confirmBox('Fermer ce salon ? Les joueurs retournent au menu.', { ok: 'Fermer le salon' })) { if (await act('room/close', { id: d.id }, 'Salon fermé')) closeDrawer(); } },
  // modération
  modTab: d => { S.modTab = d.v; render(); },
  reportFilter: d => { S.reportFilter = d.v; render(); },
  unban: d => act('unban', { id: d.id }, `${d.name} a été débanni`),
  unmute: d => act('unmute', { id: d.id }, `Silence levé pour ${d.name}`),
  async newBan() {
    const v = await modal({ title: 'Nouveau ban', fields: [
      { name: 'type', label: 'Cible', type: 'select', value: 'name', options: [['name', 'Compte (pseudo)'], ['ip', 'Adresse IP']] },
      { name: 'value', label: 'Pseudo ou adresse IP', required: true, maxlength: 45 },
      durationField('1440'), { name: 'reason', label: 'Raison', required: true, maxlength: 200 },
    ], ok: 'Bannir', danger: true });
    if (v) act('ban', { [v.type]: v.value.trim(), minutes: +v.minutes, reason: v.reason }, 'Ban appliqué');
  },
  async newMute() { const v = await modal({ title: 'Réduire un compte au silence', fields: [{ name: 'name', label: 'Pseudo', required: true, maxlength: 16 }, durationField('60'), { name: 'reason', label: 'Raison', maxlength: 200 }], ok: 'Appliquer' }); if (v) act('mute', { name: v.name.trim(), minutes: +v.minutes, reason: v.reason }, 'Silence appliqué'); },
  reportResolve: d => act('report/resolve', { id: d.id, resolved: true }, 'Signalement traité'),
  reportReopen: d => act('report/resolve', { id: d.id, resolved: false }, 'Signalement rouvert'),
  reportDelete: d => act('report/delete', { id: d.id }, 'Signalement supprimé'),
  async reportBan(d) {
    const online = S.players.find(p => p.name.toLowerCase() === d.name.toLowerCase());
    const v = await modal({ title: `Sanctionner ${d.name}`, fields: [{ name: 'kind', label: 'Sanction', type: 'select', value: 'mute', options: [['mute', 'Silence'], ['ban', 'Ban']] }, durationField('60'), { name: 'reason', label: 'Raison', required: true, maxlength: 200 }], ok: 'Appliquer', danger: true });
    if (!v) return;
    const target = online ? { id: online.id } : { name: d.name };
    act(v.kind, { ...target, minutes: +v.minutes, reason: v.reason }, 'Sanction appliquée');
  },
  filterSave: () => act('filter/save', { words: $('filter-words').value.split('\n') }, 'Filtre enregistré'),
  // chat
  async chatClear() { if (await confirmBox('Vider tout le journal du chat ?')) { await act('chat/clear', {}, 'Journal vidé'); S.chat = []; render(true); } },
  chatMute: d => ACT.accMute(d),
  chatBan: d => ACT.accBan(d),
  // annonces
  async broadcast() { const text = $('bc-text').value.trim(); if (!text) return toast('Écris un message', true); const r = await act('broadcast', { text }); if (r) { toast(`Annonce envoyée à ${r.sent} joueur(s)`); $('bc-text').value = ''; } },
  motdSave: () => act('config/save', { patch: { motd: $('motd-text').value } }, 'Message du jour publié'),
  async motdClear() { $('motd-text').value = ''; await act('config/save', { patch: { motd: '' } }, 'Message du jour retiré'); },
  async pmSend() { const id = $('pm-to').value, text = $('pm-text').value.trim(); if (!id || !text) return toast('Choisis un joueur et écris un message', true); if (await act('message', { id, text }, 'Message envoyé')) $('pm-text').value = ''; },
  // notes
  newsAdd: () => { collectNews(); S.news.unshift({ version: '', date: new Date().toISOString().slice(0, 10), title: '', items: [] }); render(); },
  newsUp: d => { collectNews(); const i = +d.i; [S.news[i - 1], S.news[i]] = [S.news[i], S.news[i - 1]]; render(); },
  newsDown: d => { collectNews(); const i = +d.i; [S.news[i + 1], S.news[i]] = [S.news[i], S.news[i + 1]]; render(); },
  async newsDel(d) { collectNews(); if (await confirmBox('Supprimer cette note ?')) { S.news.splice(+d.i, 1); render(); } },
  async newsSave() { collectNews(); const r = await act('news/save', { news: S.news }); if (r) toast(`${r.count} note(s) publiée(s) dans le launcher`); },
  // configuration
  async cfgSave(d) {
    const card = document.querySelector(`[data-section="${d.section}"]`);
    const patch = {};
    for (const el of card.querySelectorAll('[data-k]')) patch[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.type === 'datetime-local' ? (el.value ? new Date(el.value).getTime() : 0) : el.value;
    if (d.section === 'event' && patch.eventUntil && patch.eventUntil < Date.now()) return toast('La date de fin doit être dans le futur.', true);
    if (patch.maintenance && !S.config.maintenance && !await confirmBox('Activer la maintenance ? Tous les joueurs (hors staff) seront déconnectés.', { ok: 'Activer' })) return;
    await act('config/save', { patch }, 'Configuration enregistrée');
  },
  async weaponsSave() {
    const weapons = {};
    for (const tr of document.querySelectorAll('tr[data-w]')) weapons[tr.dataset.w] = { damage: +tr.querySelector('[data-wf=damage]').value, headMul: +tr.querySelector('[data-wf=headMul]').value };
    await act('config/save', { patch: { weapons } }, 'Équilibrage enregistré');
  },
  wReset: d => act('config/save', { patch: { weapons: { [d.id]: { reset: true } } } }, 'Valeurs par défaut rétablies'),
  async statsReset() { if (await confirmBox('Réinitialiser toutes les statistiques globales ?')) act('stats/reset', {}, 'Statistiques réinitialisées'); },
  // journaux
  logTab: d => { S.logTab = d.v; show('logs'); },
  logType: d => { S.logType = d.v; show('logs'); },
  exportLogs: () => download('export/logs', 'eclipse-journaux.json'),
  exportBans: () => download('export/bans', 'eclipse-bans.csv'),
  exportReports: () => download('export/reports', 'eclipse-signalements.csv'),
  async cfgRevert(d) { if (await confirmBox(`Remettre « ${d.label} » à sa valeur précédente (${d.old}) ?`, { ok: 'Remettre' })) act('config/revert', { id: d.id }, 'Ancienne valeur remise'); },
  async maintSchedule() {
    const minutes = +$('mt-min').value, message = $('mt-msg').value.trim();
    if (!(minutes >= 1)) return toast('Indique un nombre de minutes.', true);
    if (await confirmBox(`Programmer une maintenance dans ${minutes} minute(s) ? Tous les joueurs sont prévenus tout de suite.`, { ok: 'Programmer' })) act('maintenance/schedule', { minutes, message }, 'Maintenance programmée');
  },
  async maintCancel() { if (await confirmBox('Annuler la maintenance programmée ? Les joueurs sont prévenus.', { ok: 'Annuler la maintenance' })) act('maintenance/cancel', {}, 'Maintenance annulée'); },
  async restartWhenEmpty() { if (await confirmBox('Redémarrer dès que plus aucune partie n\'est en cours ? Aucune nouvelle partie ne pourra commencer d\'ici là.', { ok: 'Programmer' })) { const r = await act('restart/whenEmpty', {}, 'Redémarrage programmé'); if (r?.now) setTimeout(() => location.reload(), 6000); } },
  restartCancel: () => act('restart/cancel', {}, 'Redémarrage annulé'),
  backupNow: () => act('backup/now', {}, 'Sauvegarde créée'),
  backupGet: d => download('backup/get?name=' + encodeURIComponent(d.name), d.name),
  async accUndo(d) {
    const v = await modal({ title: `Annuler une sanction de ${d.name}`, fields: [{ name: 'type', label: 'Sanction à annuler', type: 'select', value: 'ban', options: [['ban', 'Lever le ban en cours'], ['mute', 'Lever le silence en cours'], ['warn', 'Retirer le dernier avertissement']] }, { name: 'reason', label: 'Raison (gardée dans l\'historique)', maxlength: 160 }], ok: 'Annuler la sanction' });
    if (v && await act('sanction/undo', { name: d.name, type: v.type, reason: v.reason }, 'Sanction annulée')) openAccount(d.name);
  },
  // système
  backup: () => download('backup', `eclipse-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`),
  async mcpGen() {
    if (S.mcp?.enabled && !await confirmBox('Générer une nouvelle adresse ? L\'ancienne ne fonctionnera plus : il faudra la remplacer dans claude.ai.', { ok: 'Générer' })) return;
    const r = await act('mcp/generate', {}, 'Adresse du connecteur générée');
    if (r?.token) { S.mcpToken = r.token; render(); }
  },
  async mcpOff() { if (await confirmBox('Désactiver le connecteur Claude ?', { ok: 'Désactiver', danger: true })) { S.mcpToken = null; await act('mcp/disable', {}, 'Connecteur désactivé'); } },
  async dbotSave() {
    const body = { guildId: $('dbot-guild').value.trim(), linkRole: $('dbot-role').value.trim(), dailyEclats: Number($('dbot-daily').value) || 0, enabled: $('dbot-on').checked };
    const t = $('dbot-token').value.trim(); if (t) body.token = t;
    const r = await act('discordbot/save', body, 'Bot Discord enregistré');
    if (r) { $('dbot-token').value = ''; setTimeout(() => refresh(true), 4000); }
  },
  async dbotReconnect() { if (await act('discordbot/reconnect', {}, 'Reconnexion…')) setTimeout(() => refresh(true), 4000); },
  async dbotClear() { if (await confirmBox('Retirer le jeton ? Le bot se déconnecte.', { ok: 'Retirer', danger: true })) await act('discordbot/save', { clearToken: true }, 'Jeton retiré'); },
  goDiscord() { show('discord'); },
  async dbotRoles() {
    toast('Vérification du rôle…');
    try {
      const r = await api('discordbot/roles/sync', {});
      if (!r.check.ok) await modal({ title: 'Le rôle ne peut pas être donné', body: `<ul>${r.check.problems.map(x => `<li>${h(x)}</li>`).join('')}</ul><p class="muted small">Corrige ça dans Discord, puis reclique sur le bouton.</p>`, ok: 'OK', noCancel: true });
      else toast(`Rôle donné à ${r.sync.ok} compte(s)${r.sync.notMember ? ` · ${r.sync.notMember} pas sur ton serveur Discord` : ''}`);
      await refresh(true);
    } catch (e) { toast(e.message, true); }
  },
  async dcSearch() {
    const q = $('dc-s').value.trim();
    try { const r = await api('discordbot/search?q=' + encodeURIComponent(q)); S.dcSearch = r; S.dcSearchQ = q; render(); } catch (e) { toast(e.message, true); }
  },
  dcPick(d) { S.dcPick = { id: d.id, name: d.name }; render(); $('dc-acc')?.focus(); },
  dcPickClear() { S.dcPick = null; render(); },
  async dcLink(d) {
    const account = (d.account || $('dc-acc')?.value || '').trim(), discordId = (S.dcPick?.id || $('dc-id')?.value || '').trim();
    if (!account || !discordId) { toast('Indique le pseudo du joueur et son Discord (choisis-le dans la liste ou colle son identifiant).', true); return; }
    const go = async force => {
      try { const r = await api('discordbot/link', { account, discordId, force }); toast(`${r.account} est lié à ${r.discord.name}`); S.dcPick = null; S.dcSearch = null; if ($('dc-acc')) $('dc-acc').value = ''; if ($('dc-id')) $('dc-id').value = ''; await refresh(true); }
      catch (e) { if (!force && /Confirmer pour remplacer/.test(e.message)) { if (await confirmBox(e.message, { ok: 'Remplacer', danger: true })) go(true); } else toast(e.message, true); }
    };
    go(false);
  },
  async dcUnlink(d) { if (await confirmBox(`Délier ${d.account} de son Discord (${d.discord}) ?`, { ok: 'Délier', danger: true })) act('discordbot/unlink', { account: d.account, discordId: d.discordid }, 'Discord délié'); },
  async dcAuto(d) {
    if (d.mode === 'direct' && !await confirmBox('Lier directement, sans demander aux joueurs ? Quelqu\'un qui prend le même nom qu\'un joueur sur Discord pourrait être lié à son compte (le joueur est prévenu et peut délier).', { ok: 'Activer', danger: true })) return;
    const r = await act('discordbot/auto', { mode: d.mode }, { off: 'Liaison automatique désactivée', ask: 'Liaison automatique : demande aux joueurs', direct: 'Liaison automatique : lie directement' }[d.mode]);
    if (r && d.mode !== 'off') ACT.dcAutoRun(true);
  },
  async dcAutoRun(quiet) { try { const r = await api('discordbot/auto/run', {}); toast(`Liaison automatique : ${r.linked} lié(s), ${r.asked} demande(s) envoyée(s)${r.later ? `, ${r.later} à la prochaine connexion du joueur` : ''}`); await refresh(true); } catch (e) { if (quiet !== true) toast(e.message, true); } },
  async dcAutoUndo() { if (await confirmBox('Délier tous les comptes liés automatiquement (mode direct) ?', { ok: 'Tout délier', danger: true })) { const r = await act('discordbot/auto/undo', {}, null); if (r) toast(`${r.unlinked} compte(s) délié(s)`); } },
  async dcSuggest() { try { S.dcSug = await api('discordbot/suggest'); S.dcImp = null; render(); } catch (e) { toast(e.message, true); } },
  dcSugAll() { document.querySelectorAll('[data-dcsug]').forEach(x => { x.checked = true; }); },
  dcSugNone() { document.querySelectorAll('[data-dcsug]').forEach(x => { x.checked = false; }); },
  async dcBulk(pairs) {
    if (!pairs.length) { toast('Rien de coché.', true); return; }
    if (!await confirmBox(`Lier ${pairs.length} compte(s) d'un coup ? Chaque joueur connecté sera prévenu dans le jeu.`, { ok: 'Lier', danger: false })) return;
    try {
      const r = await api('discordbot/bulk', { pairs });
      toast(`${r.ok} compte(s) lié(s)${r.failed ? `, ${r.failed} échec(s)` : ''}`, !!r.failed && !r.ok);
      if (r.failed) await modal({ title: 'Liaisons non faites', body: `<ul>${r.results.filter(x => !x.ok).map(x => `<li><b>${h(x.account)}</b> : ${h(x.error)}</li>`).join('')}</ul>`, ok: 'OK', noCancel: true });
      S.dcImp = null; if (S.dcSug) S.dcSug = await api('discordbot/suggest').catch(() => null); await refresh(true);
    } catch (e) { toast(e.message, true); }
  },
  dcSugLink() { const l = S.dcSug?.suggestions || []; ACT.dcBulk([...document.querySelectorAll('[data-dcsug]:checked')].map(x => l[+x.dataset.dcsug]).filter(Boolean).map(x => ({ account: x.account, discordId: x.discordId }))); },
  async dcImport() { const text = $('dc-list')?.value || ''; if (!text.trim()) { toast('Colle d\'abord une liste.', true); return; } try { S.dcImp = await api('discordbot/import', { text }); S.dcSug = null; render(); if ($('dc-list')) $('dc-list').value = text; } catch (e) { toast(e.message, true); } },
  dcImpLink() { const l = S.dcImp?.rows || []; ACT.dcBulk([...document.querySelectorAll('[data-dcimp]:checked')].map(x => l[+x.dataset.dcimp]).filter(Boolean).map(x => ({ account: x.account, discordId: x.discordId, force: !!x.conflict }))); },
  async dcPanel() { const channelId = ($('dc-chan')?.value || '').trim(); const r = await act('discordbot/panel', { channelId }, 'Message publié sur Discord'); if (r && $('dc-chan')) $('dc-chan').defaultValue = channelId; },
  async dcSync() { const r = await act('discordbot/members/sync', {}, null); if (r) toast(`${r.count} membre(s) du serveur récupéré(s)`); },
  async dcApproveAll() { if (await confirmBox('Valider toutes les demandes /register en attente ?', { ok: 'Tout valider', danger: false })) { const r = await act('discordbot/pending/approveAll', {}, null); if (r) toast(`${r.approved} demande(s) validée(s)`); } },
  dcApprove(d) { act('discordbot/pending/approve', { id: d.id }, 'Demande validée : compte lié'); },
  dcCancel(d) { act('discordbot/pending/cancel', { id: d.id }, 'Demande annulée'); },
  async dcCmdSave() {
    const disabled = [...document.querySelectorAll('[data-dccmd]')].filter(x => !x.checked).map(x => x.dataset.dccmd);
    await act('discordbot/commands', { disabled }, disabled.length ? `${disabled.length} commande(s) désactivée(s)` : 'Toutes les commandes sont actives');
  },
  dcCmdAll() { document.querySelectorAll('[data-dccmd]').forEach(x => { if (!x.disabled) x.checked = true; }); },
  mcpCopy() { const t = $('mcp-url')?.textContent || ''; (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast('Adresse copiée'), () => toast('Copie impossible : sélectionne l\'adresse à la main', true)); },
  async updNow() {
    const force = !!$('upd-force')?.checked;
    if (!await confirmBox(force ? 'Lancer la mise à jour maintenant, même si des parties sont en cours ? Les joueurs seront déconnectés quelques secondes.' : 'Lancer la mise à jour maintenant ? (elle attend la fin des parties en cours)', { ok: 'Mettre à jour', danger: force })) return;
    if (await act('updRequest', { force }, 'Demande envoyée au serveur')) { refresh(); setTimeout(refresh, 8000); setTimeout(() => location.reload(), 45000); }
  },
  async restart() { if (await confirmBox('Redémarrer le serveur maintenant ? Tous les joueurs seront déconnectés quelques secondes.', { ok: 'Redémarrer' })) { await act('restart', {}, 'Redémarrage en cours…'); setTimeout(() => location.reload(), 6000); } },
};
function collectNews() {
  for (const el of document.querySelectorAll('.news-ed')) {
    const n = S.news[+el.dataset.i]; if (!n) continue;
    for (const f of el.querySelectorAll('[data-f]')) n[f.dataset.f] = f.dataset.f === 'items' ? f.value.split('\n').map(s => s.trim()).filter(Boolean) : f.value;
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset, el); }
});
let inputTimer = null;
document.addEventListener('keydown', e => { if (e.target.id === 'gsearch' && e.key === 'Enter') { e.preventDefault(); ACT.globalSearch(); } });
document.addEventListener('input', e => {
  const k = e.target.dataset.input; if (!k) return;
  clearTimeout(inputTimer);
  inputTimer = setTimeout(() => {
    if (k === 'playerQ') { S.playerQ = e.target.value; VIEWS.players.update(); }
    if (k === 'accQ') { S.acc.q = e.target.value; S.acc.page = 1; refresh(); }
    if (k === 'chatQ') { S.chatQ = e.target.value; refresh(false, true); }
    if (k === 'chatRoom') { S.chatRoom = e.target.value; refresh(false, true); }
    if (k === 'logQ') { S.logQ = e.target.value; refresh(false, true); }
    if (k === 'matchQ') { S.matchQ = e.target.value; refresh(); }
    if (k === 'clanQ') { S.clanQ = e.target.value; VIEWS.clans.update(); }
    if (k === 'auditBy') { S.auditBy = e.target.value; VIEWS.logs.update(); }
    if (k === 'auditQ') { S.auditQ = e.target.value; VIEWS.logs.load().then(() => { VIEWS.logs.update(); const i = document.querySelector('[data-input=auditQ]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }
    if (k === 'auditDays') { S.auditDays = +e.target.value; VIEWS.logs.load().then(() => VIEWS.logs.update()); }
  }, k === 'playerQ' ? 50 : 300);
});

// ---------- navigation et rafraîchissement ----------
function render(full = true) {
  const v = VIEWS[S.view];
  $('view').innerHTML = v.render();
  v.update?.(full);
  v.after?.();
}
async function show(view) {
  if (!VIEWS[view] || ['announce', 'news', 'config', 'economy', 'polls', 'events'].includes(view) && lvl() < 2 || view === 'discord' && lvl() < 3) view = 'dashboard';
  S.view = view;
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.view === view));
  $('title').textContent = VIEWS[view].title;
  if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
  $('view').innerHTML = '<div class="empty">Chargement…</div>';
  await refresh(false, true);
}
async function refresh(silent = false, full = false) {
  const v = VIEWS[S.view];
  try {
    S.ov = await api('overview');
    updateBadges();
    await v.load?.(full || !v.incremental);
    if (v.incremental && !full && document.getElementById('feed')) v.update(false);
    else if (v.update && document.getElementById('list') && !full) v.update(true);
    else render(true);
    if (S.drawer?.kind === 'room') openRoom(S.drawer.id, true);
  } catch (e) { if (!silent) toast(e.message, true); }
}
function updateBadges() {
  const o = S.ov; if (!o) return;
  $('n-players').textContent = o.online || '';
  $('n-rooms').textContent = o.rooms || '';
  $('n-reports').textContent = o.openReports || '';
  $('n-suspects').textContent = o.suspects || '';
  $('maint-badge').classList.toggle('hidden', !o.maintenance);
}
document.querySelectorAll('#nav a').forEach(a => a.addEventListener('click', () => show(a.dataset.view)));
$('auto').addEventListener('change', e => { S.auto = e.target.checked; });
setInterval(() => {
  if (!S.me || !S.auto || !$('modal').classList.contains('hidden') || document.hidden) return;
  const v = VIEWS[S.view];
  const editing = document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) && !document.activeElement.dataset.input;
  // réglages du bot Discord en cours de saisie (jeton collé mais pas encore enregistré) : pas de rafraîchissement qui les effacerait
  const dbotDirty = [...document.querySelectorAll('[data-section="dbot"] input, [data-keep] input, [data-keep] textarea')].some(i => i.type === 'checkbox' ? i.checked !== i.defaultChecked : i.value !== i.defaultValue);
  if (v.live && !editing && !dbotDirty) refresh(true);
  else if (!v.live && !editing) api('overview').then(o => { S.ov = o; updateBadges(); }).catch(() => {});
}, 3000);

// ---------- connexion ----------
function showLogin(msg = '') {
  S.me = null;
  $('app').classList.add('hidden'); $('login').classList.remove('hidden');
  $('login-form').classList.remove('hidden'); $('claim-form').classList.add('hidden');
  $('l-err').textContent = msg;
}
function showClaim() {
  $('app').classList.add('hidden'); $('login').classList.remove('hidden');
  $('login-form').classList.add('hidden'); $('claim-form').classList.remove('hidden');
}
async function startApp() {
  $('login').classList.add('hidden'); $('app').classList.remove('hidden');
  $('me').innerHTML = `Connecté : <b>${h(S.me.name)}</b> ${roleBadge(S.me.role)}`;
  document.querySelectorAll('[data-min]').forEach(el => el.classList.toggle('hidden', lvl() < +el.dataset.min));
  show(location.hash.slice(1) || 'dashboard');
}
async function boot() {
  let skipGame = false;
  try { skipGame = sessionStorage.getItem('eclipse_admin_skipgame') === '1'; } catch { /* indisponible */ }
  try { S.token = localStorage.getItem('eclipse_admin_token') || (skipGame ? null : localStorage.getItem('eclipse_token')); } catch { S.token = null; }
  if (!S.token) return showLogin();
  try {
    S.me = await api('me');
    if (S.me.level >= 1) return startApp();
    if (S.me.setupPending) return showClaim();
    showLogin('Ce compte n\'a pas accès à l\'administration.');
  } catch { /* showLogin déjà affiché */ }
}
function logout() {
  try { localStorage.removeItem('eclipse_admin_token'); sessionStorage.setItem('eclipse_admin_skipgame', '1'); } catch { /* indisponible */ }
  S.token = null; closeDrawer(); showLogin('Tu es déconnecté.');
}
$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('l-err').textContent = '';
  try {
    const r = await fetch('/admin/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('l-name').value.trim(), password: $('l-pass').value }) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Connexion impossible');
    S.token = data.token;
    try { localStorage.setItem('eclipse_admin_token', data.token); sessionStorage.removeItem('eclipse_admin_skipgame'); } catch { /* indisponible */ }
    S.me = { name: data.name, role: data.role, level: data.level, setupPending: data.setupPending };
    if (S.me.level >= 1) startApp(); else showClaim();
  } catch (err) { $('l-err').textContent = err.message; }
});
$('claim-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('c-err').textContent = '';
  try {
    await api('claim', { code: $('c-code').value.trim() });
    S.me = await api('me');
    toast('Tu es maintenant propriétaire du serveur !');
    startApp();
  } catch (err) { $('c-err').textContent = err.message; }
});
window.addEventListener('resize', () => VIEWS[S.view]?.after?.());
boot();
