// Onglet « PASS » (1.77) : pass de combat de la saison, voie gratuite et premium, progression
import { SKINS, RARITY, rarityOf } from '/shared/data.js';
import { skinSwatch } from './models.js';
import { seasonInfo, seasonLabel, currentEvent } from './seasonal.js';
import { profile } from './store.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('fr-FR');
const P = { data: null, net: null, guest: true, scrolled: false };
export const passState = P;
window.__eclipsePass = { P, render: () => renderPass() }; // captures de test

export function initPass(net) {
  P.net = net;
  net.on('pass', m => {
    P.data = m.pass;
    const open = document.getElementById('tab-pass')?.classList.contains('active');
    if (open) renderPass(); else if (m.got?.length) { const b = document.getElementById('pass-badge'); if (b) { b.textContent = '!'; b.classList.add('on'); } }
  });
}
export function openPass(guest) { P.guest = guest; P.scrolled = false; const b = document.getElementById('pass-badge'); if (b) { b.textContent = ''; b.classList.remove('on'); } renderPass(); if (!guest) P.net?.send('passGet'); }

function rewardHTML(r, owned) {
  if (!r) return '';
  if (r.type === 'eclats') return `<div class="pr-ic gem-ic">◆</div><div class="pr-n">${fmt(r.amount)}</div><div class="pr-s">Éclats</div>`;
  const s = SKINS.find(x => x.id === r.id); if (!s) return '';
  const rar = RARITY[rarityOf(s)], url = skinSwatch(s.id);
  return `<div class="pr-sk" style="${url ? `background-image:url(${url})` : `background:linear-gradient(135deg,${s.body},${s.accent})`};--rc:${rar.color}"></div><div class="pr-n" title="${esc(s.name)}">${esc(s.name)}</div><div class="pr-s" style="color:${rar.color}">${esc(rar.name)}${s.animated ? ' · animé' : ''}${owned ? ' · ✓' : ''}</div>`;
}

export function renderPass() {
  const root = document.getElementById('pass-root'); if (!root) return;
  const s = seasonInfo(), ev = currentEvent();
  if (P.guest) { root.innerHTML = `<div class="pass-empty"><h2>PASS DE COMBAT</h2><p>Crée un compte (gratuit) pour progresser dans le pass de la saison et gagner des skins et des Éclats.</p></div>`; return; }
  const d = P.data; if (!d) { root.innerHTML = '<div class="pass-empty">Chargement du pass…</div>'; return; }
  const pct = Math.round(d.inTier / d.xpPerTier * 100), owned = new Set(profile.owned || []);
  const cell = (row, track) => {
    const reached = d.tier >= row.tier, got = (track === 'free' ? d.got.f : d.got.p).includes(row.tier), locked = track === 'prem' && !d.premium;
    return `<div class="pr ${track} ${reached ? 'reached' : ''} ${got ? 'got' : ''} ${locked ? 'locked' : ''}">${rewardHTML(track === 'free' ? row.free : row.prem, row[track === 'free' ? 'free' : 'prem'].type === 'skin' && owned.has(row[track === 'free' ? 'free' : 'prem'].id))}${got ? '<span class="pr-ok">✓</span>' : locked ? '<span class="pr-lock">🔒</span>' : ''}</div>`;
  };
  root.innerHTML = `<div class="pass-head">
      <div><div class="pass-season">${esc(seasonLabel(s).toUpperCase())}</div><h2>PASS DE COMBAT</h2>${s.endsAt ? `<div class="pass-sub">Se termine le ${new Date(s.endsAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</div>` : ''}</div>
      <div class="pass-tier"><div class="pt-n">${d.tier}</div><div class="pt-l">PALIER / ${d.tiers}</div></div>
      <div class="pass-prog"><div class="pp-bar"><i style="width:${d.tier >= d.tiers ? 100 : pct}%"></i></div><div class="pp-txt">${d.tier >= d.tiers ? `Pass terminé ! +${d.bonusEclats} Éclats tous les ${fmt(d.xpPerTier)} XP` : `${fmt(d.inTier)} / ${fmt(d.xpPerTier)} XP avant le palier ${d.tier + 1}`} · total ${fmt(d.xp)} XP</div>
        <div class="pp-how">Chaque partie te donne de l'XP de pass (la même que l'XP de la partie, quêtes comprises)${ev && ev.xp > 1 ? ` · <b>${esc(ev.emoji)} ${esc(ev.name)} : XP ×${String(ev.xp).replace('.', ',')}</b>` : ''}</div></div>
      <div class="pass-prem">${d.premium ? '<div class="pm-on">★ PREMIUM ACTIVÉ</div><div class="pm-s">Toutes les récompenses premium sont à toi.</div>' : `<button class="btn primary pm-buy" id="pass-buy">★ PASS PREMIUM · ${fmt(d.premiumCost)} ◆</button><div class="pm-s">11 skins rares + plus d'Éclats. Rapporte plus qu'il ne coûte. Les paliers déjà atteints sont donnés tout de suite.</div>`}</div>
    </div>
    <div class="pass-tools"><button class="btn small" id="pass-l">‹</button><button class="btn small" id="pass-cur">Palier actuel</button><button class="btn small" id="pass-r">›</button><span class="muted small">Molette ou glisser pour faire défiler · récompenses données automatiquement</span></div>
    <div class="pass-track" id="pass-track"><div class="pass-labels"><div>GRATUIT</div><div class="gold">PREMIUM</div></div>${d.rewards.map(row => `<div class="pass-col ${d.tier === row.tier ? 'cur' : ''} ${d.tier >= row.tier ? 'reached' : ''}" data-t="${row.tier}"><div class="pc-t">${row.tier}</div>${cell(row, 'free')}${cell(row, 'prem')}</div>`).join('')}</div>`;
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
// après une partie : récompenses obtenues
export function passGotText(got) {
  const parts = got.map(g => g.type === 'skin' ? `skin « ${g.name} »${g.dupe ? ` (déjà possédé : +${g.dupe} Éclats)` : ''}` : `+${g.amount} Éclats`);
  const tiers = [...new Set(got.map(g => g.tier))];
  return `Palier${tiers.length > 1 ? 's' : ''} ${tiers.join(', ')} : ${parts.slice(0, 4).join(', ')}${parts.length > 4 ? '…' : ''}`;
}
