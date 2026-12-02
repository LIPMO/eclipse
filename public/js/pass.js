// Onglet « PASS » (1.77) : pass de combat de la saison, voie gratuite et premium, progression
import { SKINS, RARITY, rarityOf } from '/shared/data.js';
import { skinSwatch } from './models.js';
import { seasonInfo, seasonLabel, currentEvent } from './seasonal.js';
import { profile } from './store.js';
import { WRAPS } from '/shared/xmas.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('fr-FR');
const P = { data: null, xmas: null, sub: null, net: null, guest: true, scrolled: false };
export const passState = P;
window.__eclipsePass = { P, render: () => renderPass() }; // captures de test

export function initPass(net) {
  P.net = net;
  net.on('pass', m => {
    if (!m.pass) return;
    P.data = m.pass;
    badge();
    if (document.getElementById('tab-pass')?.classList.contains('active')) renderPass();
    if (m.claimed && m.got?.length) showReveal(m.got);
  });
  // pass de Noël (1.80) : le chalet et ses cadeaux
  net.on('xmas', m => {
    P.xmas = m.xmas || null;
    const nb = document.querySelector('.nav [data-tab="pass"]'); if (nb && nb.firstChild?.nodeType === 3) nb.firstChild.textContent = P.xmas ? 'PASS 🎄' : 'PASS';
    badge();
    if (document.getElementById('tab-pass')?.classList.contains('active')) renderPass();
    if (m.opened && m.got?.length) showReveal(m.got, 'CADEAU OUVERT !');
  });
}
// pastille de l'onglet : récompenses à réclamer + cadeaux à ouvrir
function badge() { const n = (P.data?.claimable || 0) + (P.xmas?.available || 0), b = document.getElementById('pass-badge'); if (b) { b.textContent = n ? String(n) : ''; b.classList.toggle('on', !!n); } }
export function openPass(guest) { P.guest = guest; P.scrolled = false; renderPass(); if (!guest) P.net?.send('passGet'); }

function rewardHTML(r, owned) {
  if (!r) return '';
  if (r.type === 'eclats') return `<div class="pr-ic gem-ic">◆</div><div class="pr-n">${fmt(r.amount)}</div><div class="pr-s">Éclats</div>`;
  if (r.type === 'xp') return `<div class="pr-ic" style="color:#b98cff">★</div><div class="pr-n">+${fmt(r.amount)}</div><div class="pr-s">XP</div>`;
  const s = SKINS.find(x => x.id === r.id); if (!s) return '';
  const rar = RARITY[rarityOf(s)], url = skinSwatch(s.id);
  return `<div class="pr-sk" style="${url ? `background-image:url(${url})` : `background:linear-gradient(135deg,${s.body},${s.accent})`};--rc:${rar.color}"></div><div class="pr-n" title="${esc(s.name)}">${esc(s.name)}</div><div class="pr-s" style="color:${rar.color}">${esc(rar.name)}${s.animated ? ' · animé' : ''}${owned ? ' · ✓' : ''}</div>`;
}

export function renderPass() {
  const root = document.getElementById('pass-root'); if (!root) return;
  const s = seasonInfo(), ev = currentEvent();
  if (P.guest) { root.innerHTML = `<div class="pass-empty"><h2>PASS DE COMBAT</h2><p>Crée un compte (gratuit) pour progresser dans le pass de la saison et gagner des skins et des Éclats.</p></div>`; return; }
  const d = P.data; if (!d) { root.innerHTML = '<div class="pass-empty">Chargement du pass…</div>'; return; }
  // sous-onglets : pass de Noël (pendant l'événement) et pass de combat
  if (P.xmas && !P.sub) P.sub = 'xmas';
  const tabs = P.xmas ? `<div class="pass-subtabs"><button data-sub="xmas" class="${P.sub === 'xmas' ? 'on' : ''}">🎄 PASS DE NOËL${P.xmas.available ? ` <b>${P.xmas.available}</b>` : ''}</button><button data-sub="battle" class="${P.sub !== 'xmas' ? 'on' : ''}">⚔ PASS DE COMBAT${d.claimable ? ` <b>${d.claimable}</b>` : ''}</button></div>` : '';
  const bindTabs = () => root.querySelectorAll('[data-sub]').forEach(b => { b.onclick = () => { P.sub = b.dataset.sub; P.scrolled = false; renderPass(); }; });
  if (P.xmas && P.sub === 'xmas') { root.innerHTML = tabs + xmasHTML(P.xmas); bindTabs(); bindXmas(root); return; }
  const pct = Math.round(d.inTier / d.xpPerTier * 100), owned = new Set(profile.owned || []);
  const cell = (row, track) => {
    const reached = d.tier >= row.tier, got = (track === 'free' ? d.got.f : d.got.p).includes(row.tier), locked = track === 'prem' && !d.premium;
    const can = reached && !got && !locked;
    return `<div class="pr ${track} ${reached ? 'reached' : ''} ${got ? 'got' : ''} ${locked ? 'locked' : ''} ${can ? 'can' : ''}">${rewardHTML(track === 'free' ? row.free : row.prem, row[track === 'free' ? 'free' : 'prem'].type === 'skin' && owned.has(row[track === 'free' ? 'free' : 'prem'].id))}${got ? '<span class="pr-ok">✓</span>' : locked ? '<span class="pr-lock">🔒</span>' : ''}${can ? `<button class="pr-claim" data-claim="${row.tier}" data-track="${track}">RÉCLAMER</button>` : ''}</div>`;
  };
  root.innerHTML = tabs + `<div class="pass-head">
      <div><div class="pass-season">${esc(seasonLabel(s).toUpperCase())}</div><h2>PASS DE COMBAT</h2>${s.endsAt ? `<div class="pass-sub">Se termine le ${new Date(s.endsAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</div>` : ''}</div>
      <div class="pass-tier"><div class="pt-n">${d.tier}</div><div class="pt-l">NIVEAU / ${d.tiers}</div></div>
      <div class="pass-prog"><div class="pp-bar"><i style="width:${d.tier >= d.tiers ? 100 : pct}%"></i></div><div class="pp-txt">${d.tier >= d.tiers ? `Pass terminé ! +${d.bonusEclats} Éclats à chaque niveau en plus` : `${fmt(d.inTier)} / ${fmt(d.xpPerTier)} XP avant le niveau ${d.tier + 1} du pass`} · ${d.levels} niveau${d.levels > 1 ? 'x' : ''} gagné${d.levels > 1 ? 's' : ''} cette saison</div>
        <div class="pp-how">Chaque <b>niveau gagné par ton compte</b> (celui affiché au-dessus de ta tête au salon) fait monter le pass d'un niveau. Ton niveau : <b>${d.level}</b> · début de saison : ${d.startLevel}${ev && ev.xp > 1 ? ` · <b>${esc(ev.emoji)} ${esc(ev.name)} : XP ×${String(ev.xp).replace('.', ',')}</b>` : ''}</div></div>
      <div class="pass-prem">${d.premium ? '<div class="pm-on">★ PREMIUM ACTIVÉ</div><div class="pm-s">Toutes les récompenses premium sont à toi.</div>' : `<button class="btn primary pm-buy" id="pass-buy">★ PASS PREMIUM · ${fmt(d.premiumCost)} ◆</button><div class="pm-s">11 skins rares + plus d'Éclats. Rapporte plus qu'il ne coûte. Les récompenses des niveaux déjà atteints deviennent réclamables tout de suite.</div>`}${d.claimable ? `<button class="btn primary pass-claimall" id="pass-claimall">🎁 TOUT RÉCLAMER (${d.claimable})</button>` : ''}</div>
    </div>
    <div class="pass-tools"><button class="btn small" id="pass-l">‹</button><button class="btn small" id="pass-cur">Niveau actuel</button><button class="btn small" id="pass-r">›</button><span class="muted small">Molette ou glisser pour faire défiler · clique sur « RÉCLAMER » pour récupérer une récompense</span></div>
    <div class="pass-track" id="pass-track"><div class="pass-labels"><div>GRATUIT</div><div class="gold">PREMIUM</div></div>${d.rewards.map(row => `<div class="pass-col ${d.tier === row.tier ? 'cur' : ''} ${d.tier >= row.tier ? 'reached' : ''}" data-t="${row.tier}"><div class="pc-t">${row.tier}</div>${cell(row, 'free')}${cell(row, 'prem')}</div>`).join('')}</div>`;
  bindTabs();
  root.querySelectorAll('[data-claim]').forEach(btn => { btn.onclick = e => { e.stopPropagation(); btn.disabled = true; P.net.send('passClaim', { tier: Number(btn.dataset.claim), track: btn.dataset.track }); }; });
  const ca = document.getElementById('pass-claimall'); if (ca) ca.onclick = () => { ca.disabled = true; P.net.send('passClaimAll'); };
  const buy = document.getElementById('pass-buy');
  if (buy) buy.onclick = () => { if (confirm(`Débloquer le pass premium pour ${d.premiumCost} Éclats ?`)) P.net.send('passBuy'); };
  // défilement : molette, glisser, boutons
  const tr = document.getElementById('pass-track');
  if (tr) {
    const goCur = (smooth = true) => { const col = tr.querySelector(`[data-t="${Math.max(1, Math.min(d.tiers, d.tier + 1))}"]`); if (col) tr.scrollTo({ left: Math.max(0, col.offsetLeft - tr.clientWidth / 2), behavior: smooth ? 'smooth' : 'auto' }); };
    document.getElementById('pass-cur').onclick = () => goCur();
    document.getElementById('pass-l').onclick = () => tr.scrollBy({ left: -tr.clientWidth * 0.7, behavior: 'smooth' });
    document.getElementById('pass-r').onclick = () => tr.scrollBy({ left: tr.clientWidth * 0.7, behavior: 'smooth' });
    tr.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tr.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    let sx = 0, sl = 0, down = false;
    tr.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; down = true; sx = e.clientX; sl = tr.scrollLeft; tr.classList.add('drag'); });
    tr.addEventListener('pointermove', e => { if (down) tr.scrollLeft = sl - (e.clientX - sx); });
    const up = () => { down = false; tr.classList.remove('drag'); }; tr.addEventListener('pointerup', up); tr.addEventListener('pointerleave', up);
    if (!P.scrolled) { P.scrolled = true; goCur(false); }
  }
}
// ---------- fenêtre « récompenses obtenues » (après une réclamation) ----------
export function showReveal(got, title = 'RÉCOMPENSES OBTENUES') {
  document.getElementById('pass-reveal')?.remove();
  const el = document.createElement('div'); el.id = 'pass-reveal'; el.className = 'pass-reveal';
  const items = got.filter(g => g.track !== 'bonus' || g.amount).slice(0, 12);
  el.innerHTML = `<div class="rv-in"><div class="rv-t">${esc(title)}</div><div class="rv-cards">${items.map((g, i) => `<div class="rv-card ${g.track === 'prem' ? 'prem' : ''}" style="animation-delay:${i * 0.12}s"><div class="rv-tier">${typeof g.tier === 'string' ? esc(g.tier.toUpperCase()) : `NIVEAU ${g.tier}`}${g.track === 'prem' ? ' ★' : ''}</div>${rewardHTML(g.type === 'skin' ? { type: 'skin', id: g.id } : { type: g.type === 'xp' ? 'xp' : 'eclats', amount: g.amount })}${g.dupe ? `<div class="pr-s">déjà possédé : +${g.dupe} Éclats</div>` : ''}</div>`).join('')}</div>
    ${got.length > items.length ? `<div class="muted small">… et ${got.length - items.length} autre(s)</div>` : ''}<button class="btn primary rv-ok">SUPER !</button></div>`;
  document.body.appendChild(el);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
  el.querySelector('.rv-ok').onclick = close; el.addEventListener('click', e => { if (e.target === el) close(); });
  setTimeout(() => el.classList.add('show'), 10);
}

// ---------- écran de fin de partie : le pass se remplit (barre, niveaux, récompenses) ----------
export function passEndPanel(box, m, { cue = null, onClaim = null, onOpen = null } = {}) {
  const v = m?.pass; if (!box || !v) return;
  const gained = m.gained || 0, max = v.tiers, newTiers = m.newTiers || [];
  const t0 = Math.min(max, m.before ?? (newTiers.length ? newTiers[0] - 1 : v.tier)), f0 = t0 >= max ? 1 : (m.frac0 ?? 0), t1 = v.tier, f1 = t1 >= max ? 1 : v.inTier / v.xpPerTier;
  const total = Math.max(0, (t1 - t0) + f1 - f0);
  box.innerHTML = `<div class="pe"><div class="pe-head"><span>🎟️ PASS DE COMBAT</span><span class="pe-xp">${newTiers.length ? `+${newTiers.length} niveau${newTiers.length > 1 ? 'x' : ''}` : `+${fmt(gained)} XP`}</span></div>
    <div class="pe-row"><div class="pe-tier"><b>${t0}</b><small>NIVEAU</small></div><div class="pe-bar"><i></i><span class="pe-txt"></span></div></div>
    <div class="pe-rewards"></div>
    <div class="pe-actions"><button class="btn primary pe-claim" ${v.claimable ? '' : 'hidden'}>🎁 RÉCLAMER (${v.claimable})</button><button class="btn ghost pe-open">VOIR LE PASS</button></div></div>`;
  const tierEl = box.querySelector('.pe-tier b'), bar = box.querySelector('.pe-bar i'), txt = box.querySelector('.pe-txt'), rw = box.querySelector('.pe-rewards');
  box.querySelector('.pe-claim').onclick = e => { e.currentTarget.disabled = true; onClaim?.(); };
  box.querySelector('.pe-open').onclick = () => onOpen?.();
  const dur = Math.min(4500, 1100 + newTiers.length * 650), ts = performance.now();
  let shownTier = t0;
  const step = now => {
    if (!box.isConnected) return;
    const k = Math.min(1, (now - ts) / dur), e = 1 - Math.pow(1 - k, 2), u = f0 + total * e, tier = Math.min(max, t0 + Math.floor(u + 1e-9)), frac = tier >= max ? 1 : (k >= 1 ? f1 : u - Math.floor(u + 1e-9));
    bar.style.width = `${Math.round(frac * 100)}%`; txt.textContent = tier >= max ? 'Pass terminé !' : k >= 1 ? `${fmt(v.inTier)} / ${fmt(v.xpPerTier)} XP avant le niveau ${tier + 1}` : `${Math.round(frac * 100)} %`;
    while (shownTier < tier) {
      shownTier++; tierEl.textContent = shownTier; tierEl.parentElement.classList.remove('pop'); void tierEl.offsetWidth; tierEl.parentElement.classList.add('pop'); cue?.('chime');
      const row = v.rewards[shownTier - 1];
      if (row) rw.insertAdjacentHTML('beforeend', `<div class="pe-card"><div class="rv-tier">NIVEAU ${shownTier}</div><div class="pe-two"><div class="pr free can">${rewardHTML(row.free)}</div><div class="pr prem ${v.premium ? 'can' : 'locked'}">${rewardHTML(row.prem)}${v.premium ? '' : '<span class="pr-lock">🔒</span>'}</div></div></div>`);
    }
    if (k < 1) requestAnimationFrame(step);
    else if (newTiers.length) box.querySelector('.pe').classList.add('done');
  };
  requestAnimationFrame(step);
}

// ---------- pass de Noël : le chalet ----------
const dayDate = (x, d) => new Date(x.start + (d - 1) * 86400000 + 3600000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
function giftBox(color, big = false) { return `<div class="xg-box ${big ? 'big' : ''}" style="--w:${color}"><i class="xg-lid"></i><i class="xg-rib"></i><i class="xg-bow"></i></div>`; }
function xmasHTML(x) {
  const gifts = x.gifts.map((r, i) => {
    const d = i + 1, opened = x.opened.includes(d), can = !opened && d <= x.day;
    return `<div class="xg ${opened ? 'opened' : can ? 'can' : 'locked'}" data-day="${d}"><div class="xg-day">JOUR ${d}</div>${opened ? `<div class="xg-rw">${rewardHTML(r)}</div>` : giftBox(WRAPS[i % WRAPS.length])}<div class="xg-foot">${opened ? '✓ ouvert' : can ? '<button class="xg-open" data-open="' + d + '">OUVRIR</button>' : `s'ouvre le ${dayDate(x, d)}`}</div></div>`;
  }).join('');
  const lv = x.levelGifts.map((g, i) => `<div class="xg lv ${g.opened ? 'opened' : g.ok ? 'can' : 'locked'}"><div class="xg-day">+${g.need} NIVEAUX</div>${g.opened ? `<div class="xg-rw">${rewardHTML(g.reward)}</div>` : giftBox(['#ffd166', '#e63946', '#2a9d8f'][i], true)}<div class="xg-foot">${g.opened ? '✓ ouvert' : g.ok ? `<button class="xg-open" data-lvl="${i}">OUVRIR</button>` : `${Math.min(x.gained, g.need)} / ${g.need} niveaux`}</div></div>`).join('');
  return `<div class="xm"><div class="xm-scene"><div class="xm-lights"></div><div class="xm-window"><i></i></div><div class="xm-fire"><i></i></div>
      <div class="xm-tree"><i class="t1"></i><i class="t2"></i><i class="t3"></i><b>★</b></div>
      <div class="xm-txt"><div class="xm-k">ÉVÉNEMENT DE NOËL</div><h2>LE CHALET DE NOËL</h2><p>Un cadeau t'attend sous le sapin chaque jour jusqu'au ${new Date(x.end - 1).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}. Tu as raté un jour&nbsp;? Il reste à ouvrir. Monte de niveau pendant Noël pour les gros cadeaux.</p>
        <div class="xm-stat">Jour <b>${x.day}</b> / ${x.days} · ${x.available ? `<b class="gold">${x.available} cadeau${x.available > 1 ? 'x' : ''} à ouvrir</b>` : 'reviens demain pour le prochain cadeau'} · ${x.gained} niveau${x.gained > 1 ? 'x' : ''} gagné${x.gained > 1 ? 's' : ''} pendant Noël</div></div></div>
    <div class="xm-h">🎁 LE CALENDRIER</div><div class="xm-gifts">${gifts}</div>
    <div class="xm-h">⭐ LES GROS CADEAUX (niveaux gagnés pendant Noël)</div><div class="xm-gifts lvl">${lv}</div></div>`;
}
function bindXmas(root) {
  root.querySelectorAll('[data-open],[data-lvl]').forEach(b => { b.onclick = () => {
    const card = b.closest('.xg'); card?.classList.add('opening'); b.disabled = true;
    setTimeout(() => P.net.send('xmasOpen', b.dataset.lvl != null ? { kind: 'level', idx: Number(b.dataset.lvl) } : { kind: 'day', idx: Number(b.dataset.open) }), 650);
  }; });
}

// après une partie : récompenses obtenues
export function passGotText(got) {
  const parts = got.map(g => g.type === 'skin' ? `skin « ${g.name} »${g.dupe ? ` (déjà possédé : +${g.dupe} Éclats)` : ''}` : `+${g.amount} Éclats`);
  const tiers = [...new Set(got.map(g => g.tier))];
  return `Niveau${tiers.length > 1 ? 'x' : ''} ${tiers.join(', ')} : ${parts.slice(0, 4).join(', ')}${parts.length > 4 ? '…' : ''}`;
}
