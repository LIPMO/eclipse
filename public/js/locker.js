// Casier (1.87) : tout ce qui change ton apparence au même endroit.
// Agent, tenue, couvre-chef, dos, couteau, breloque, élimination, parachute, traînée, graffiti, bannière, titre,
// avec un aperçu 3D, 6 préréglages, les offres du jour et l'album des collections.
// Tout s'obtient en jouant (Éclats gagnés en partie, niveaux, collections) : jamais d'argent réel.
import * as THREE from 'three';
import { profile, save, session } from './store.js';
import { COSMETICS, COS_SLOTS, COS_ORDER, COS_PRICE, ALBUM, SET_SKINS, SET_SPRAY, DAILY_COS_OFF, dailyCos, cosPrice, cosHow, skinCount } from '/shared/cosmetics.js';
import { AGENTS, AGENT_ORDER, OUTFITS, FINISHERS, SKINS, SKINNABLE, RARITY } from '/shared/data.js';
import { SKIN_SETS, setKey, TITLES, BANNERS, masteryOf, levelInfo } from '/shared/progress.js';
import { buildCharacter, buildWeapon, setRealCharacters, KNIVES } from './models.js';
import { poseIdle, poseChute } from './agents3d.js';
import { cosThumb, buildChute, addCharm, swingCharm, TrailFx, makeSprayDecal } from './cosmetics3d.js';
import * as SFX from './audio.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toISOString().slice(0, 10); // même jour (UTC) que le serveur
const RAR_ORDER = { legendary: 0, epic: 1, rare: 2, common: 3 };
const rarColor = r => (RARITY[r] || RARITY.common).color;
const rarName = r => (RARITY[r] || RARITY.common).name;

// emplacements du casier, par groupe
const SLOTS = {
  agent: { name: 'Agent', icon: '🧑‍🚀', group: 'PERSONNAGE', desc: 'Ton personnage et ses capacités.' },
  outfit: { name: 'Tenue', icon: '👕', group: 'PERSONNAGE', desc: 'Se débloque avec la maîtrise de l\'agent (parties jouées avec lui).' },
  hat: { ...COS_SLOTS.hat, group: 'PERSONNAGE' },
  back: { ...COS_SLOTS.back, group: 'PERSONNAGE' },
  knife: { name: 'Couteau', icon: '🔪', group: 'ARMES', desc: 'Le modèle de ton couteau. Les skins d\'armes se choisissent dans COLLECTION.' },
  charm: { ...COS_SLOTS.charm, group: 'ARMES' },
  fin: { name: 'Élimination', icon: '💥', group: 'EFFETS', desc: 'Ce que fait ton adversaire quand tu l\'élimines. Tout le monde le voit.' },
  chute: { ...COS_SLOTS.chute, group: 'EFFETS' },
  trail: { ...COS_SLOTS.trail, group: 'EFFETS' },
  spray: { ...COS_SLOTS.spray, group: 'EFFETS' },
  banner: { name: 'Bannière', icon: '🏳️', group: 'PROFIL', desc: 'Le fond de ta carte de joueur.' },
  title: { name: 'Titre', icon: '🏷️', group: 'PROFIL', desc: 'Affiché sous ton pseudo. Les titres se gagnent avec les succès.' },
};
const GROUPS = ['PERSONNAGE', 'ARMES', 'EFFETS', 'PROFIL'];
const isCos = slot => !!COS_SLOTS[slot];
// objet porté quand l'emplacement est vide : la voile d'équipe pour le parachute, « GG » pour le graffiti (le serveur fait pareil)
const DEF = { chute: 'p_equipe', spray: 'g_gg' };

let C = null; // contexte donné par main.js : net, state, toast, Preview, previews, showTab, onChange
const L = { view: 'equip', slot: 'hat', sel: null, filter: 'all', q: '', sort: 'rar', confirm: null, confirmT: 0, built: '', fx: null, charm: null, mode: '', collFilter: 'all', collQ: '', renaming: -1, skeleton: false };

const guest = () => !!C?.state?.guest || !session.account;
// objets possédés : ceux du compte (calculés par le serveur), et les objets offerts pour tout le monde
function ownedSet() {
  const s = new Set();
  for (const [id, it] of Object.entries(COSMETICS)) if (it.free) s.add(id);
  if (!guest()) for (const id of profile.cos?.owned || []) s.add(id);
  return s;
}
function eqOf(slot) {
  const ag = profile.agent || 'ignis';
  if (isCos(slot)) return profile.equipped?.[slot] || DEF[slot] || '';
  if (slot === 'agent') return ag;
  if (slot === 'outfit') return profile.progress?.outfits?.[ag] || 'base';
  if (slot === 'knife') return profile.settings?.knifeModel || 'tactique';
  if (slot === 'fin') return profile.equipped?.fin || 'classique';
  if (slot === 'banner') return profile.progress?.banner || 'nuit';
  if (slot === 'title') return profile.progress?.title || '';
  return '';
}

// ---------- « nouveau » : objets débloqués depuis la dernière visite (par compte, dans ce navigateur) ----------
const seenKey = () => 'eclipse_cos_seen_v1:' + String(profile.name || '').toLowerCase();
let seen = null, seenFor = '';
function loadSeen() {
  if (guest() || !profile.cos) { seen = null; return; }
  if (seen && seenFor === seenKey()) return;
  seenFor = seenKey();
  try { const raw = localStorage.getItem(seenFor); seen = raw ? new Set(JSON.parse(raw)) : null; } catch { seen = null; }
  if (!seen) { seen = new Set(profile.cos.owned || []); persistSeen(); } // première visite : rien n'est « nouveau »
}
function persistSeen() { try { localStorage.setItem(seenFor, JSON.stringify([...seen].slice(-600))); } catch { /* stockage indisponible */ } }
const isNew = id => !!seen && !!COSMETICS[id] && !COSMETICS[id].free && ownedSet().has(id) && !seen.has(id);
function markSeen(id) { if (seen && isNew(id)) { seen.add(id); persistSeen(); refreshBadge(); } }

function claimable() {
  if (guest() || !profile.cos) return [];
  const n = skinCount(profile.owned), got = profile.cos.album || [];
  return ALBUM.map((m, i) => i).filter(i => n >= ALBUM[i].n && !got.includes(i));
}
export function refreshBadge() {
  const b = $('locker-badge'); if (!b || !C) return;
  loadSeen();
  const nNew = seen ? (profile.cos?.owned || []).filter(id => isNew(id)).length : 0, n = nNew + claimable().length;
  b.textContent = n ? (n > 9 ? '9+' : String(n)) : '';
  b.classList.toggle('on', n > 0);
  let visited = false; try { visited = !!localStorage.getItem('eclipse_locker_visited'); } catch { /* */ }
  b.closest('button')?.classList.toggle('nav-new', !visited && !n);
}

// ---------- objets d'un emplacement ----------
function itemsOf(slot) {
  const os = ownedSet(), day = today(), ag = profile.agent || 'ignis';
  if (isCos(slot)) return Object.entries(COSMETICS).filter(([, it]) => it.slot === slot).map(([id, it]) => {
    const price = cosPrice(id, day), base = it.price ? COS_PRICE[it.rar] || 600 : 0;
    return { id, name: it.name, rar: it.rar, desc: it.desc || '', owned: os.has(id), how: cosHow(id), price, base, set: it.set || '', cos: true };
  });
  if (slot === 'agent') return AGENT_ORDER.filter(id => AGENTS[id]).map(id => ({ id, name: AGENTS[id].name, rar: 'rare', desc: AGENTS[id].desc || AGENTS[id].role || '', owned: true, color: AGENTS[id].color }));
  if (slot === 'outfit') {
    const ms = masteryOf(profile.progress?.agentStats?.[ag]);
    return Object.entries(OUTFITS).map(([id, o]) => {
      const m = o.mastery || 1;
      return { id, name: o.name, rar: m >= 8 ? 'legendary' : m >= 5 ? 'epic' : m > 1 ? 'rare' : 'common', desc: `Tenue de ${AGENTS[ag]?.name || ag}.`, owned: id === 'base' || (!guest() && (ms.level >= m || !!profile.progress?.outfitsAll)), how: `Atteins la maîtrise ${m} avec ${AGENTS[ag]?.name || ag}.`, color: o.armor || AGENTS[ag]?.color, glow: o.glow || AGENTS[ag]?.color };
    });
  }
  if (slot === 'knife') return Object.entries(KNIVES).map(([id, k]) => ({ id, name: k.name, rar: id === 'tactique' ? 'common' : 'epic', desc: k.desc, owned: true }));
  if (slot === 'fin') return Object.entries(FINISHERS).map(([id, f]) => ({ id, name: f.name, rar: id === 'classique' ? 'common' : 'epic', desc: f.desc, owned: true, color: f.color }));
  if (slot === 'banner') {
    const lv = levelInfo(profile.progress?.xp || 0).level;
    return Object.entries(BANNERS).map(([id, b]) => ({ id, name: b.name, rar: b.level >= 40 ? 'legendary' : b.level >= 20 ? 'epic' : b.level >= 8 ? 'rare' : 'common', desc: '', owned: !guest() && lv >= (b.level || 1), how: `Se débloque au niveau ${b.level || 1}.`, css: b.css }));
  }
  if (slot === 'title') return [{ id: '', name: 'Aucun titre', rar: 'common', desc: '', owned: true }, ...(guest() ? [] : (profile.progress?.titles || []).filter(id => TITLES[id]).map(id => ({ id, name: TITLES[id], rar: 'rare', desc: '', owned: true })))];
  return [];
}
const findItem = (slot, id) => itemsOf(slot).find(e => e.id === id) || null;

function artHTML(slot, e, big = false) {
  if (!e) return `<div class="lk-none">${big ? 'AUCUN' : '—'}</div>`;
  if (e.cos) return `<img src="${cosThumb(e.id)}" alt="" draggable="false">`;
  if (slot === 'agent') return `<div class="lk-ag" style="--c:${e.color}">${esc(e.name[0])}</div>`;
  if (slot === 'outfit') return `<div class="lk-of" style="--a:${e.color};--g:${e.glow || e.color}"><i></i></div>`;
  if (slot === 'knife') return `<div class="lk-glyph">🔪</div>`;
  if (slot === 'fin') return `<div class="lk-glyph" style="color:${e.color}">✦</div>`;
  if (slot === 'banner') return `<div class="lk-bn" style="background:${e.css}"></div>`;
  if (slot === 'title') return `<div class="lk-glyph small">${e.id ? '🏷️' : '∅'}</div>`;
  return '';
}

// ---------- squelette (créé une fois : la zone 3D ne doit pas être recréée) ----------
function skeleton() {
  const root = $('locker-root'); if (!root || L.skeleton) return;
  L.skeleton = true;
  root.innerHTML = `
    <div class="lk-head">
      <div class="lk-title"><h1>CASIER</h1><div class="lk-sub" id="lk-sub"></div></div>
      <div class="lk-views" id="lk-views"><button data-lkv="equip">ÉQUIPEMENT</button><button data-lkv="coll">COLLECTIONS</button></div>
      <div class="lk-daily" id="lk-daily"></div>
    </div>
    <div class="lk-equip" id="lk-equip">
      <div class="lk-slots" id="lk-slots"></div>
      <div class="lk-stage">
        <canvas id="lk-canvas"></canvas>
        <div class="lk-stage-top" id="lk-stage-top"></div>
        <div class="lk-stage-hint muted small">Fais glisser pour tourner</div>
        <div class="lk-presets" id="lk-presets"></div>
      </div>
      <div class="lk-picker" id="lk-picker">
        <div class="lk-pk-head" id="lk-pk-head"></div>
        <div class="lk-pk-tools"><input id="lk-q" type="search" placeholder="Rechercher…" maxlength="30" autocomplete="off" spellcheck="false">
          <select id="lk-sort" title="Trier"><option value="rar">Rareté</option><option value="name">Nom</option><option value="owned">Possédés d'abord</option></select></div>
        <div class="lk-pk-filters" id="lk-filters"></div>
        <div class="lk-grid" id="lk-grid"></div>
        <div class="lk-detail" id="lk-detail"></div>
      </div>
    </div>
    <div class="lk-coll" id="lk-coll" hidden></div>`;
  $('lk-views').onclick = e => { const b = e.target.closest('[data-lkv]'); if (!b) return; L.view = b.dataset.lkv; click(); renderLocker(); };
  $('lk-daily').onclick = e => { const b = e.target.closest('[data-lk-open]'); if (b) openItem(b.dataset.lkOpen); };
  $('lk-slots').onclick = e => {
    const b = e.target.closest('[data-lks]'); if (!b) return;
    const s = b.dataset.lks;
    if (L.slot !== s) { L.slot = s; L.sel = null; L.filter = 'all'; L.q = ''; $('lk-q').value = ''; L.confirm = null; $('lk-grid').scrollTop = 0; }
    if (C.previews.locker && s === 'back') C.previews.locker.rotY = Math.PI + 0.45;
    click(); renderEquip();
  };
  $('lk-q').oninput = e => { L.q = e.target.value.trim().toLowerCase(); $('lk-grid').scrollTop = 0; renderGrid(); };
  $('lk-sort').onchange = e => { L.sort = e.target.value; renderGrid(); };
  $('lk-filters').onclick = e => { const b = e.target.closest('[data-lkf]'); if (!b) return; L.filter = b.dataset.lkf; click(); $('lk-grid').scrollTop = 0; renderFilters(); renderGrid(); };
  $('lk-grid').onclick = e => {
    const t = e.target.closest('[data-lki]'); if (!t) return;
    const id = t.dataset.lki, e2 = findItem(L.slot, id);
    if (L.sel === id && e2?.owned && eqOf(L.slot) !== id) { equip(L.slot, id); return; } // deuxième clic : équiper
    L.sel = id; L.confirm = null; markSeen(id); click();
    if (L.slot === 'back' && C.previews.locker) C.previews.locker.rotY = Math.PI + 0.45; // on montre le dos
    renderGrid(); renderDetail(); updateStage();
  };
  $('lk-grid').ondblclick = e => { const t = e.target.closest('[data-lki]'); if (!t) return; const e2 = findItem(L.slot, t.dataset.lki); if (e2?.owned) equip(L.slot, e2.id); };
  $('lk-detail').onclick = e => {
    const b = e.target.closest('[data-lka]'); if (!b) return;
    const id = b.dataset.id ?? '', a = b.dataset.lka;
    if (a === 'equip') equip(L.slot, id);
    else if (a === 'remove') equip(L.slot, '');
    else if (a === 'buy') buy(id);
    else if (a === 'account') C.toast('Crée un compte (déconnexion → CRÉER UN COMPTE) pour gagner des Éclats et garder tes objets.', 4500);
    else if (a === 'coll') { const it = COSMETICS[id]; if (it?.set) { C.state.collSet = it.set; C.state.collFilter = 'all'; C.showTab('collection'); } }
  };
  $('lk-presets').onclick = presetClick;
  $('lk-presets').onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'lk-ps-name') presetRename(L.renaming, e.target.value); if (e.key === 'Escape') { L.renaming = -1; renderPresets(); } };
  $('lk-coll').onclick = collClick;
  $('lk-coll').oninput = e => { if (e.target.id === 'lk-cq') { L.collQ = e.target.value.trim().toLowerCase(); renderSets(); } };
}
function click() { SFX.initAudio(); SFX.playUI?.('click'); }

// ---------- rendu ----------
export function openLocker() {
  if (!C) return;
  skeleton();
  try { localStorage.setItem('eclipse_locker_visited', '1'); } catch { /* */ }
  L.pinFor = ''; // l'objet porté repasse en tête à chaque ouverture
  if (!C.previews.locker) {
    const pv = new C.Preview($('lk-canvas'));
    pv.rotY = 0.35; pv.onFrame = stageFrame;
    C.previews.locker = pv;
    L.fx = new TrailFx(pv.scene, 180);
  }
  renderLocker();
}
function renderLocker() {
  if (!L.skeleton) return;
  loadSeen();
  document.querySelectorAll('#lk-views [data-lkv]').forEach(b => b.classList.toggle('on', b.dataset.lkv === L.view));
  $('lk-equip').hidden = L.view !== 'equip';
  $('lk-coll').hidden = L.view !== 'coll';
  renderHead();
  if (L.view === 'equip') renderEquip(); else renderColl();
  refreshBadge();
}
function renderHead() {
  const os = ownedSet(), total = Object.keys(COSMETICS).length, n = skinCount(profile.owned);
  const setsDone = SKIN_SETS.filter(s => (SET_SKINS.get(s) || []).every(id => profile.owned.includes(id))).length;
  $('lk-sub').innerHTML = `<span>Objets <b>${os.size}</b> / ${total}</span><span>Skins d'armes <b>${n}</b></span><span>Collections <b>${setsDone}</b> / ${SKIN_SETS.length}</span>${guest() ? '<span class="lk-warn">Invité : seuls les objets offerts sont disponibles</span>' : ''}`;
  const ids = dailyCos(today()), left = Math.max(0, Math.ceil((Date.parse(today() + 'T00:00:00Z') + 86400000 - Date.now()) / 60000));
  $('lk-daily').innerHTML = `<div class="lk-daily-k">OFFRES DU JOUR<br><span>-${DAILY_COS_OFF} % · encore ${Math.floor(left / 60)} h ${String(left % 60).padStart(2, '0')}</span></div>` +
    ids.map(id => { const it = COSMETICS[id], own = os.has(id); return `<button class="lk-dt ${own ? 'own' : ''}" data-lk-open="${id}" style="--rc:${rarColor(it.rar)}" title="${esc(it.name)} · ${esc(COS_SLOTS[it.slot].name)}"><img src="${cosThumb(id)}" alt="" draggable="false"><span>${own ? '✔' : '◆ ' + cosPrice(id, today())}</span></button>`; }).join('');
}
function renderEquip() {
  renderSlots(); renderPicker(); renderPresets(); updateStage();
}
function renderSlots() {
  $('lk-slots').innerHTML = GROUPS.map(g => `<div class="lk-group"><div class="lk-gk">${g}</div><div class="lk-gs">${Object.entries(SLOTS).filter(([, s]) => s.group === g).map(([k, s]) => {
    const cur = eqOf(k), e = cur || k === 'title' ? findItem(k, cur) : null, nNew = isCos(k) && seen ? itemsOf(k).filter(x => isNew(x.id)).length : 0;
    return `<button class="lk-slot ${L.slot === k ? 'on' : ''}" data-lks="${k}" style="--rc:${e ? rarColor(e.rar) : '#4a5270'}">
      <div class="lk-slot-art">${e ? artHTML(k, e) : `<div class="lk-none">${s.icon}</div>`}</div>
      <div class="lk-slot-t"><small>${esc(s.name.toUpperCase())}</small><b>${esc(e ? e.name : 'Aucun')}</b></div>${nNew ? `<i class="lk-dot">${nNew}</i>` : ''}</button>`;
  }).join('')}</div></div>`).join('');
}
function renderPicker() {
  const s = SLOTS[L.slot], items = itemsOf(L.slot), own = items.filter(e => e.owned).length;
  $('lk-pk-head').innerHTML = `<div class="lk-pk-t"><span class="lk-pk-ic">${s.icon}</span><div><b>${esc(s.name.toUpperCase())}</b><div class="muted small">${own} / ${items.length} débloqué${own > 1 ? 's' : ''} · ${esc(s.desc || '')}</div></div></div>`;
  $('lk-sort').value = L.sort;
  renderFilters(); renderGrid(); renderDetail();
}
function renderFilters() {
  const f = [['all', 'Tous'], ['owned', 'Débloqués'], ['locked', 'À obtenir']];
  if (isCos(L.slot)) f.push(['new', 'Nouveaux'], ['shop', 'Boutique']);
  $('lk-filters').innerHTML = f.map(([k, n]) => `<button class="${L.filter === k ? 'on' : ''}" data-lkf="${k}">${n}</button>`).join('');
}
function filtered() {
  let items = itemsOf(L.slot);
  const daily = new Set(dailyCos(today()));
  if (L.filter === 'owned') items = items.filter(e => e.owned);
  else if (L.filter === 'locked') items = items.filter(e => !e.owned);
  else if (L.filter === 'new') items = items.filter(e => isNew(e.id));
  else if (L.filter === 'shop') items = items.filter(e => !e.owned && e.price);
  if (L.q) items = items.filter(e => e.name.toLowerCase().includes(L.q) || (e.set || '').toLowerCase().includes(L.q));
  if (L.pinFor !== L.slot) { L.pinFor = L.slot; L.pin = eqOf(L.slot); } // fixé à l'ouverture : équiper ne réordonne pas la grille
  const pin = L.pin;
  const by = {
    rar: (a, b) => (RAR_ORDER[a.rar] ?? 9) - (RAR_ORDER[b.rar] ?? 9) || a.name.localeCompare(b.name, 'fr'),
    name: (a, b) => a.name.localeCompare(b.name, 'fr'),
    owned: (a, b) => (b.owned - a.owned) || (RAR_ORDER[a.rar] ?? 9) - (RAR_ORDER[b.rar] ?? 9) || a.name.localeCompare(b.name, 'fr'),
  }[L.sort] || (() => 0);
  // l'objet porté et les offres du jour d'abord, puis le tri choisi (les emplacements sans ordre « naturel » seulement)
  if (isCos(L.slot) || L.slot === 'title') items.sort((a, b) => (b.id === pin) - (a.id === pin) || (daily.has(b.id) && !b.owned) - (daily.has(a.id) && !a.owned) || by(a, b));
  return items;
}
function renderGrid() {
  const items = filtered(), cur = eqOf(L.slot), daily = new Set(dailyCos(today()));
  const none = isCos(L.slot) && !DEF[L.slot] && !L.q && ['all', 'owned'].includes(L.filter) ? `<button class="lk-tile none ${cur === '' ? 'eq' : ''} ${L.sel === '' ? 'sel' : ''}" data-lki="" style="--rc:#4a5270"><div class="lk-art"><div class="lk-none">∅</div></div><span class="lk-nm">Aucun</span>${cur === '' ? '<span class="lk-tag ok">✔ PORTÉ</span>' : ''}</button>` : '';
  $('lk-grid').innerHTML = none + items.map(e => {
    const eq = e.id === cur, sel = L.sel === e.id, nw = isNew(e.id), deal = daily.has(e.id) && !e.owned;
    const tag = eq ? '<span class="lk-tag ok">✔ PORTÉ</span>' : e.owned ? '' : e.cos && e.price ? `<span class="lk-tag price">◆ ${e.price}</span>` : '<span class="lk-tag lock">🔒</span>';
    return `<button class="lk-tile r-${e.rar} ${e.owned ? 'own' : 'locked'} ${eq ? 'eq' : ''} ${sel ? 'sel' : ''}" data-lki="${esc(e.id)}" style="--rc:${rarColor(e.rar)}" title="${esc(e.name)}${e.owned ? '' : ' · ' + esc(e.how || '')}">
      <div class="lk-art">${artHTML(L.slot, e)}</div><span class="lk-nm">${esc(e.name)}</span>${tag}${nw ? '<i class="lk-new">NOUVEAU</i>' : deal ? `<i class="lk-new deal">-${DAILY_COS_OFF} %</i>` : ''}</button>`;
  }).join('') + (items.length || none ? '' : '<div class="muted lk-empty">Aucun objet ici.</div>');
}
function renderDetail() {
  const cur = eqOf(L.slot), id = L.sel ?? cur, e = id === '' && isCos(L.slot) ? null : findItem(L.slot, id), el = $('lk-detail');
  if (!e) {
    const worn = isCos(L.slot) && cur !== ''; // « Aucun » choisi alors qu'un objet est porté : on propose de le retirer
    el.innerHTML = `<div class="lk-det-art"><div class="lk-none">∅</div></div><div class="lk-det-info"><div class="lk-det-rar">${esc(SLOTS[L.slot].name.toUpperCase())}</div><h3>Aucun objet</h3>
      <p class="muted small">${worn ? 'Retire l\'objet porté pour laisser cet emplacement vide.' : 'Rien n\'est porté à cet emplacement : choisis un objet dans la liste.'}</p>${worn ? '<div class="lk-det-act"><button class="btn small" data-lka="remove">RETIRER L\'OBJET PORTÉ</button></div>' : ''}</div>`;
    return;
  }
  const eq = e.id === cur, it = e.cos ? COSMETICS[e.id] : null;
  let act = '';
  if (eq) act = `<span class="badge-ok">✔ PORTÉ</span>${isCos(L.slot) && !DEF[L.slot] ? '<button class="btn small ghost" data-lka="remove">RETIRER</button>' : ''}`;
  else if (e.owned) act = `<button class="btn small primary" data-lka="equip" data-id="${esc(e.id)}">ÉQUIPER</button>`;
  else if (e.cos && e.price) {
    if (guest()) act = `<button class="btn small" data-lka="account">CRÉE UN COMPTE POUR L'OBTENIR</button>`;
    else {
      const conf = L.confirm === e.id && performance.now() - L.confirmT < 4000, poor = (profile.eclats || 0) < e.price;
      act = `<button class="btn small ${conf ? 'warn' : 'primary'}" data-lka="buy" data-id="${esc(e.id)}" ${poor ? 'disabled' : ''}>${conf ? 'CONFIRMER L\'ACHAT ?' : 'ACHETER'} <span class="gem small"></span> ${e.price < e.base ? `<s>${e.base}</s> ` : ''}${e.price}</button>${poor ? `<span class="muted small">Il te manque ${e.price - (profile.eclats || 0)} Éclats : joue des parties pour en gagner.</span>` : ''}`;
    }
  } else if (it?.set) act = `<span class="muted small">🔒 ${esc(e.how)}</span><button class="btn small ghost" data-lka="coll" data-id="${esc(e.id)}">VOIR LA COLLECTION</button>`;
  else act = `<span class="muted small">🔒 ${esc(e.how || 'Pas encore débloqué.')}</span>`;
  el.innerHTML = `<div class="lk-det-art" style="--rc:${rarColor(e.rar)}">${artHTML(L.slot, e, true)}</div>
    <div class="lk-det-info"><div class="lk-det-rar" style="color:${rarColor(e.rar)}">${esc(rarName(e.rar).toUpperCase())} · ${esc(SLOTS[L.slot].name.toUpperCase())}</div>
      <h3>${esc(e.name)}</h3>${e.desc ? `<p>${esc(e.desc)}</p>` : ''}${e.owned && !eq && L.sel === e.id ? '<p class="muted small">Aperçu sur ton personnage · double-clic pour équiper</p>' : !e.owned ? '<p class="muted small">Aperçu : cet objet n\'est pas encore à toi</p>' : ''}
      <div class="lk-det-act">${act}</div></div>`;
}

// ---------- actions ----------
function equip(slot, id) {
  click();
  const ag = profile.agent || 'ignis';
  if (isCos(slot)) {
    const e = id ? findItem(slot, id) : null;
    if (id && !e?.owned) { C.toast(e?.how || 'Objet non débloqué.'); return; }
    equipMany({ [slot]: id });
    C.toast(id ? `${COSMETICS[id].name} équipé${COSMETICS[id].slot === 'spray' ? ` · touche ${keyLabel(profile.settings?.keys?.spray || 'KeyL')} en partie` : ''}.` : `${SLOTS[slot].name} retiré.`, 2200);
  } else if (slot === 'agent') {
    profile.agent = id; save();
    C.net.send('setAgent', { agent: id });
    C.toast(`${AGENTS[id].name} est maintenant ton agent.`, 2200);
  } else if (slot === 'outfit') {
    const e = findItem('outfit', id); if (!e?.owned) { C.toast(e?.how || 'Tenue verrouillée.'); return; }
    if (profile.progress) { profile.progress.outfits ||= {}; profile.progress.outfits[ag] = id; }
    C.net.send('setOutfit', { agent: ag, outfit: id });
  } else if (slot === 'knife') {
    profile.settings.knifeModel = id; save();
    document.dispatchEvent(new CustomEvent('settings-changed', { detail: { key: 'knifeModel' } }));
    C.toast(`Couteau ${KNIVES[id].name} équipé.`, 2000);
  } else if (slot === 'fin') {
    profile.equipped.fin = id; save();
    if (!guest()) C.net.send('cosEquip', { eq: { fin: id } }); else C.net.send('setSkins', { skins: profile.equipped });
    C.toast(`Animation ${FINISHERS[id].name} équipée.`, 2000);
  } else if (slot === 'banner') {
    if (guest()) return; const e = findItem('banner', id); if (!e?.owned) { C.toast(e?.how || 'Bannière verrouillée.'); return; }
    if (profile.progress) profile.progress.banner = id;
    C.net.send('setProfile', { banner: id });
  } else if (slot === 'title') {
    if (guest()) return;
    if (profile.progress) profile.progress.title = id || null;
    C.net.send('setTitle', { id: id || null });
  }
  L.sel = null; L.confirm = null;
  C.onChange?.();
  renderEquip();
}
// plusieurs objets du casier d'un coup (préréglage, hasard) ; invité : seulement les objets offerts, gardés dans ce navigateur
function equipMany(eq) {
  const clean = {};
  for (const s of COS_ORDER) if (s in eq) { const id = eq[s] || ''; if (!id || (COSMETICS[id]?.slot === s && (!guest() || COSMETICS[id].free))) clean[s] = id; }
  Object.assign(profile.equipped, clean); save();
  if (!guest()) C.net.send('cosEquip', { eq: clean });
  else C.net.send('setSkins', { skins: profile.equipped });
}
function buy(id) {
  const e = findItem(COSMETICS[id]?.slot, id); if (!e || e.owned) return;
  if (L.confirm !== id || performance.now() - L.confirmT > 4000) { L.confirm = id; L.confirmT = performance.now(); click(); renderDetail(); setTimeout(() => { if (L.confirm === id) { L.confirm = null; if (L.view === 'equip' && L.skeleton) renderDetail(); } }, 4100); return; }
  L.confirm = null; L.pendingBuy = id;
  C.net.send('cosBuy', { id });
}
export function openItem(id) {
  const it = COSMETICS[id]; if (!it) return;
  L.view = 'equip'; L.slot = it.slot; L.sel = id; L.filter = 'all'; L.q = ''; L.pinFor = '';
  if ($('lk-q')) $('lk-q').value = '';
  C.showTab('locker');
}
const keyLabel = code => String(code || '').replace(/^Key/, '').replace(/^Digit/, '');

// ---------- préréglages (6) : agent, tenue, couteau, élimination, objets du casier et skins d'armes ----------
function currentLook() {
  const ag = profile.agent || 'ignis', p = { a: ag, o: profile.progress?.outfits?.[ag] || 'base', fin: profile.equipped?.fin || 'classique', k: profile.settings?.knifeModel || 'tactique', w: {} };
  for (const s of COS_ORDER) p[s] = profile.equipped?.[s] || '';
  for (const w of SKINNABLE) p.w[w] = profile.equipped?.[w] || 'default';
  return p;
}
const presets = () => (profile.cos?.presets || []).slice(0, 6);
function savePresets(list) {
  while (list.length && !list[list.length - 1]) list.pop();
  if (profile.cos) profile.cos.presets = list;
  C.net.send('cosPresets', { presets: list });
}
function renderPresets() {
  const el = $('lk-presets'); if (!el) return;
  if (guest()) { el.innerHTML = '<div class="lk-ps-guest muted small">Préréglages : crée un compte pour enregistrer jusqu\'à 6 tenues complètes.</div><button class="btn small ghost" data-lkp="rand">🎲 AU HASARD</button>'; return; }
  const list = presets();
  el.innerHTML = `<div class="lk-ps-k">PRÉRÉGLAGES</div><div class="lk-ps-row">${[0, 1, 2, 3, 4, 5].map(i => {
    const p = list[i];
    if (L.renaming === i) return `<div class="lk-ps edit"><input id="lk-ps-name" maxlength="20" value="${esc(p?.n || '')}" placeholder="Nom du préréglage"><button data-lkp="ok" data-i="${i}" title="Valider">✔</button></div>`;
    if (!p) return `<button class="lk-ps empty" data-lkp="save" data-i="${i}" title="Enregistrer ta tenue actuelle dans l'emplacement ${i + 1}">＋ <span>Enregistrer</span></button>`;
    return `<div class="lk-ps" style="--c:${AGENTS[p.a]?.color || '#8b5cff'}"><button class="lk-ps-main" data-lkp="load" data-i="${i}" title="Porter ce préréglage">${p.hat ? `<img src="${cosThumb(p.hat)}" alt="">` : `<b class="lk-ps-ag">${esc((AGENTS[p.a]?.name || '?')[0])}</b>`}<span>${esc(p.n)}</span></button>
      <span class="lk-ps-ops"><button data-lkp="save" data-i="${i}" title="Remplacer par ta tenue actuelle">💾</button><button data-lkp="rename" data-i="${i}" title="Renommer">✎</button><button data-lkp="del" data-i="${i}" title="Supprimer">✕</button></span></div>`;
  }).join('')}</div><button class="btn small ghost lk-rand" data-lkp="rand" title="Objets du casier débloqués, tirés au hasard">🎲 AU HASARD</button>`;
  if (L.renaming >= 0) setTimeout(() => { const i = $('lk-ps-name'); if (i) { i.focus(); i.select(); } }, 0);
}
function presetClick(e) {
  const b = e.target.closest('[data-lkp]'); if (!b) return;
  const a = b.dataset.lkp, i = Number(b.dataset.i), list = presets();
  if (a === 'rand') { randomLook(); return; }
  if (a === 'ok') { presetRename(i, $('lk-ps-name')?.value || ''); return; }
  click();
  if (a === 'save') { const old = list[i]; while (list.length <= i) list.push(null); list[i] = { n: old?.n || `Tenue ${i + 1}`, ...currentLook(), t: Date.now() }; savePresets(list); C.toast(`Préréglage « ${list[i].n} » enregistré.`, 2000); }
  else if (a === 'load' && list[i]) applyLook(list[i]);
  else if (a === 'rename') { L.renaming = i; }
  else if (a === 'del' && list[i]) { list[i] = null; savePresets(list); }
  renderPresets();
}
function presetRename(i, name) {
  const list = presets(); L.renaming = -1;
  if (list[i]) { list[i] = { ...list[i], n: String(name).replace(/[<>"'`]/g, '').trim().slice(0, 20) || list[i].n }; savePresets(list); }
  renderPresets();
}
function applyLook(p) {
  const ag = p.a && AGENTS[p.a] ? p.a : profile.agent || 'ignis';
  if (ag !== profile.agent) { profile.agent = ag; save(); C.net.send('setAgent', { agent: ag }); }
  if (p.o && OUTFITS[p.o] && p.o !== (profile.progress?.outfits?.[ag] || 'base')) { if (profile.progress) { profile.progress.outfits ||= {}; profile.progress.outfits[ag] = p.o; } C.net.send('setOutfit', { agent: ag, outfit: p.o }); }
  if (p.k && KNIVES[p.k]) { profile.settings.knifeModel = p.k; save(); document.dispatchEvent(new CustomEvent('settings-changed', { detail: { key: 'knifeModel' } })); }
  const eq = {}; for (const s of COS_ORDER) eq[s] = typeof p[s] === 'string' ? p[s] : '';
  Object.assign(profile.equipped, eq);
  if (p.fin && FINISHERS[p.fin]) profile.equipped.fin = p.fin;
  const w = {}; for (const k of SKINNABLE) if (p.w?.[k] && profile.owned.includes(p.w[k])) { w[k] = p.w[k]; profile.equipped[k] = p.w[k]; }
  save();
  C.net.send('cosEquip', { eq: { ...eq, fin: p.fin, w } });
  C.toast(`Préréglage « ${p.n} » porté.`, 2000);
  L.sel = null; C.onChange?.(); renderEquip();
}
function randomLook() {
  click();
  const os = [...ownedSet()], eq = {};
  for (const s of COS_ORDER) { const ids = os.filter(id => COSMETICS[id].slot === s); eq[s] = ids.length ? ids[Math.floor(Math.random() * ids.length)] : ''; }
  equipMany(eq);
  C.toast('🎲 Tenue tirée au hasard !', 1800);
  L.sel = null; C.onChange?.(); renderEquip();
}

// ---------- aperçu 3D ----------
function look() {
  const pick = s => (L.slot === s && L.sel != null ? L.sel : eqOf(s));
  return { agent: pick('agent'), outfit: L.slot === 'agent' ? (profile.progress?.outfits?.[pick('agent')] || 'base') : pick('outfit'), hat: pick('hat'), back: pick('back'), chute: pick('chute'), trail: pick('trail'), charm: pick('charm'), spray: pick('spray'), knife: pick('knife') };
}
function updateStage() {
  const pv = C.previews.locker; if (!pv) return;
  const lk = look(), slot = L.slot;
  const mode = slot === 'charm' ? 'charm' : slot === 'knife' ? 'knife' : slot === 'spray' ? 'spray' : slot === 'chute' ? 'chute' : slot === 'trail' ? 'trail' : 'char';
  const key = mode + '|' + JSON.stringify(lk) + '|' + (profile.equipped?.lancer || '') + (profile.equipped?.knife || '');
  const top = $('lk-stage-top'), cur = L.sel != null ? L.sel : eqOf(slot), e = cur === '' && isCos(slot) ? null : findItem(slot, cur);
  if (top) top.innerHTML = e ? `<span style="color:${rarColor(e.rar)}">${esc(rarName(e.rar).toUpperCase())}</span><b>${esc(e.name)}</b>${L.sel != null && L.sel !== eqOf(slot) ? '<em>APERÇU</em>' : ''}` : `<b>${esc(SLOTS[slot].name)} : aucun</b>`;
  if (key === L.built) return;
  L.built = key; L.mode = mode; L.charm = null; L.ch = null;
  L.fx?.clear();
  pv.fixed = mode === 'spray'; pv.noSpin = mode === 'spray';
  setRealCharacters(profile.settings.gfxPreset !== 'low' && profile.settings.quality !== 'low');
  const g = new THREE.Group();
  if (mode === 'charm' || mode === 'knife') {
    const w = mode === 'knife' ? buildWeapon('knife', profile.equipped?.knife || 'default', lk.knife || 'tactique', { hd: true }) : buildWeapon('rifle', profile.equipped?.lancer || 'default', null, { hd: true });
    const box = new THREE.Box3().setFromObject(w), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const k = 1.25 / Math.max(size.x, size.y, size.z, 0.01);
    w.scale.setScalar(k); w.position.set(-ctr.x * k, -ctr.y * k, -ctr.z * k);
    const holder = new THREE.Group(); holder.add(w); holder.rotation.y = Math.PI / 2; g.add(holder);
    if (mode === 'charm' && lk.charm) L.charm = addCharm(w, lk.charm);
    pv.set(g, [0, 0.15, 2.3], [0, -0.02, 0]);
    return;
  }
  if (mode === 'spray') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 0.2), new THREE.MeshStandardMaterial({ color: '#3b4152', roughness: 0.92 }));
    wall.position.set(0, 1.2, -0.1); g.add(wall);
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.012, 0.21), new THREE.MeshStandardMaterial({ color: '#2c3140', roughness: 1 })); b.position.set(0, 0.25 + i * 0.65, -0.1); g.add(b); }
    if (lk.spray) { const d = makeSprayDecal(lk.spray, [0, 1.25, 0], [0, 0, 1]); d.scale.setScalar(1.45); d.rotation.z = 0; g.add(d); }
    pv.set(g, [0, 1.25, 3.1], [0, 1.2, 0]);
    return;
  }
  const ch = buildCharacter(lk.agent || 'ignis', '#19e3c4', lk.outfit || 'base', lk.hat || null, lk.back || null);
  ch.root.rotation.y = Math.PI; g.add(ch.root);
  if (mode === 'chute') {
    const c = buildChute(lk.chute || 'p_equipe', '#19e3c4'); c.rotation.y = Math.PI; g.add(c);
    L.ch = ch; L.chPose = 'chute';
    pv.set(g, [0, 2.3, 9.8], [0, 2.0, 0]); // voile entière au-dessus des préréglages
  } else {
    const w = buildWeapon('rifle', profile.equipped?.lancer || 'default'); w.scale.setScalar(0.94); ch.hand.add(w); L.ch = ch; L.chPose = 'idle';
    pv.set(g, [0, 1.05, 4.5], [0, 0.9, 0]); // personnage entier, pieds au-dessus des préréglages
  }
}
function stageFrame(dt) {
  const pv = C.previews.locker; if (!pv) return;
  if (L.charm) swingCharm(L.charm, dt);
  if (L.ch) { const t = performance.now() / 1000; poseIdle(L.ch, t); if (L.chPose === 'chute') poseChute(L.ch, t); }
  if (L.mode === 'trail' && L.fx) {
    const id = look().trail;
    L.trailT = (L.trailT || 0) + dt;
    if (id) { const t = L.trailT * 2.2, r = 0.75; L.fx.emit(id, Math.cos(t) * r, 1.0 + Math.sin(t * 1.7) * 0.45, Math.sin(t) * r, dt, 45, 0.12); }
    L.fx.update(dt, pv.camera, pv.canvas.height);
  }
}

// ---------- collections : album (paliers selon le nombre de skins) et collections de skins ----------
function renderColl() {
  const el = $('lk-coll');
  const n = skinCount(profile.owned), got = guest() ? [] : profile.cos?.album || [], last = ALBUM[ALBUM.length - 1].n;
  let frac = 1;
  if (n < last) { const i = ALBUM.findIndex(m => n < m.n), prev = i ? ALBUM[i - 1].n : 0; frac = (i + (n - prev) / (ALBUM[i].n - prev)) / ALBUM.length; }
  const steps = ALBUM.map((m, i) => {
    const st = got.includes(i) ? 'got' : n >= m.n ? 'ready' : 'lock', it = COSMETICS[m.item];
    return `<div class="lk-ms ${st}" style="--rc:${rarColor(it?.rar)}"><div class="lk-ms-n">${m.n}<small>skins</small></div>
      <div class="lk-ms-rw">${it ? `<img src="${cosThumb(m.item)}" alt="" title="${esc(it.name)}">` : ''}<div><b>${esc(it?.name || '')}</b><span><span class="gem small"></span> ${m.eclats}</span></div></div>
      ${st === 'got' ? '<span class="badge-ok">✔ RÉCUPÉRÉ</span>' : st === 'ready' ? (guest() ? '<span class="muted small">Compte requis</span>' : `<button class="btn small primary" data-lkc="${i}">RÉCUPÉRER</button>`) : `<span class="muted small">${n} / ${m.n}</span>`}</div>`;
  }).join('');
  el.innerHTML = `<div class="lk-album panel">
      <div class="lk-al-head"><div><h2>ALBUM DE COLLECTION</h2><div class="muted small">Chaque skin d'arme que tu possèdes remplit l'album. À chaque palier : des Éclats et un objet du casier exclusif.</div></div><div class="lk-al-count"><b>${n}</b><span>skins d'armes</span></div></div>
      <div class="lk-al-bar"><i style="width:${(frac * 100).toFixed(1)}%"></i></div>
      <div class="lk-al-steps">${steps}</div></div>
    <div class="lk-sets-head"><h2>COLLECTIONS DE SKINS</h2><div class="lk-cf">${[['all', 'Toutes'], ['progress', 'En cours'], ['done', 'Terminées']].map(([k, t]) => `<button class="${L.collFilter === k ? 'on' : ''}" data-lkcf="${k}">${t}</button>`).join('')}</div>
      <input id="lk-cq" type="search" placeholder="Chercher une collection…" maxlength="30" value="${esc(L.collQ)}" autocomplete="off" spellcheck="false"></div>
    <p class="muted small lk-sets-tip">Termine une collection (tous ses skins) : 800 Éclats, un titre et son graffiti exclusif pour le casier.</p>
    <div class="lk-sets" id="lk-sets"></div>`;
  renderSets();
}
function renderSets() {
  const box = $('lk-sets'); if (!box) return;
  const owned = new Set(profile.owned);
  let sets = SKIN_SETS.map(s => { const ids = SET_SKINS.get(s) || [], have = ids.filter(id => owned.has(id)).length; return { s, ids, have, done: ids.length > 0 && have === ids.length }; });
  if (L.collFilter === 'progress') sets = sets.filter(x => !x.done && x.have > 0);
  else if (L.collFilter === 'done') sets = sets.filter(x => x.done);
  if (L.collQ) sets = sets.filter(x => x.s.toLowerCase().includes(L.collQ));
  sets.sort((a, b) => (b.done - a.done) || (b.have / Math.max(1, b.ids.length)) - (a.have / Math.max(1, a.ids.length)) || a.s.localeCompare(b.s, 'fr'));
  box.innerHTML = sets.map(x => {
    const first = SKINS.find(k => k.id === x.ids[0]) || {}, title = TITLES['set_' + setKey(x.s)], spray = SET_SPRAY[x.s];
    return `<div class="lk-set ${x.done ? 'done' : ''}" style="--c1:${first.body || '#1a2036'};--c2:${first.accent || '#8b5cff'}">
      <div class="lk-set-art">${spray ? `<img src="${cosThumb(spray)}" alt="" title="Graffiti ${esc(x.s)}">` : ''}</div>
      <div class="lk-set-info"><b>${esc(x.s)}</b><div class="lk-set-bar"><i style="width:${Math.round(x.have / Math.max(1, x.ids.length) * 100)}%"></i></div>
        <span class="muted small">${x.have} / ${x.ids.length} skins${x.done ? ' · ✔ terminée' : ''}</span>
        <div class="lk-set-rw small">${x.done ? '✔' : '🎁'} <span class="gem small"></span> 800${title ? ` · titre « ${esc(title)} »` : ''} · graffiti</div></div>
      <button class="btn small ghost" data-lkset="${esc(x.s)}">VOIR</button></div>`;
  }).join('') || '<div class="muted lk-empty">Aucune collection ici.</div>';
}
function collClick(e) {
  const c = e.target.closest('[data-lkc]');
  if (c) { if (guest()) return; c.disabled = true; click(); C.net.send('cosClaim', { idx: Number(c.dataset.lkc) }); return; }
  const f = e.target.closest('[data-lkcf]');
  if (f) { L.collFilter = f.dataset.lkcf; click(); document.querySelectorAll('#lk-coll [data-lkcf]').forEach(b => b.classList.toggle('on', b === f)); renderSets(); return; }
  const s = e.target.closest('[data-lkset]');
  if (s) { C.state.collSet = s.dataset.lkset; C.state.collFilter = 'all'; click(); C.showTab('collection'); }
}

// ---------- boutique : les offres du casier dans l'onglet BOUTIQUE ----------
export function lockerShopHTML() {
  if (!C) return '';
  const os = ownedSet(), day = today();
  return `<div class="sh-sec"><h2>CASIER DU JOUR <small>-${DAILY_COS_OFF} %</small></h2><div class="sh-grid lk-shop">${dailyCos(day).map(id => {
    const it = COSMETICS[id], own = os.has(id), rc = rarColor(it.rar), base = COS_PRICE[it.rar];
    return `<div class="sh-tile ${own ? 'owned' : ''}" style="--rc:${rc};--b1:#151a2c;--b2:${rc}">
      <div class="sh-art lk-sh-art"><img src="${cosThumb(id)}" alt=""></div><span class="sh-off">-${DAILY_COS_OFF} %</span>
      <div class="sh-info"><div class="sh-name">${esc(it.name)}</div><div class="sh-rar">${esc(rarName(it.rar))} · ${esc(COS_SLOTS[it.slot].name)}</div>
        <div class="sh-buy">${own ? '<span class="badge-ok">POSSÉDÉ</span>' : `<span class="sh-price"><s>${base}</s> <span class="gem small"></span> <b>${cosPrice(id, day)}</b></span>`}
          <span class="sh-btns"><button class="btn small ${own ? 'ghost' : 'primary'}" data-lk-open="${id}">${own ? 'ÉQUIPER' : 'VOIR AU CASIER'}</button></span></div></div></div>`;
  }).join('')}</div></div>`;
}

// ---------- initialisation ----------
export function initLocker(ctx) {
  C = ctx;
  const { net } = ctx;
  const live = () => C.state.tab === 'locker' && L.skeleton;
  net.on('welcome', () => { seen = null; refreshBadge(); });
  net.on('profile', () => { refreshBadge(); if (live()) { L.built = ''; renderLocker(); } });
  net.on('cosBought', m => {
    const it = COSMETICS[m.id]; if (!it) return;
    SFX.playUI?.('buy');
    C.toast(`${it.name} ajouté à ton casier ! (-${m.price} Éclats)`, 3000);
    if (seen) { seen.add(m.id); persistSeen(); }
    if (L.pendingBuy === m.id) { L.pendingBuy = null; equipMany({ [it.slot]: m.id }); L.sel = null; }
    if (live()) renderLocker();
  });
  net.on('cosClaimed', m => {
    SFX.playLevelUp?.();
    const it = m.item ? COSMETICS[m.item] : null;
    C.toast(`Palier de l'album récupéré : +${m.eclats} Éclats${it ? ` et ${it.name} (${COS_SLOTS[it.slot].name})` : ''} !`, 4000);
    if (live()) renderLocker(); else refreshBadge();
  });
  net.on('error', () => { L.pendingBuy = null; if (live() && L.view === 'coll') renderColl(); });
  document.addEventListener('click', e => { const b = e.target.closest('#shop-root [data-lk-open]'); if (b) { e.preventDefault(); openItem(b.dataset.lkOpen); } });
  refreshBadge();
}
