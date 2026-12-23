// Premiers pas (1.89) : une consigne à la fois pendant la première partie (se déplacer, viser, tirer, éliminer,
// recharger, capacité). Une consigne disparaît dès qu'elle est faite, ou toute seule au bout d'un moment.
import { AGENTS } from '/shared/data.js';
import { isTouchDevice } from './touch.js';
import * as SFX from './audio.js';

const KEY = 'eclipse_pas_vus';
export function coachSeen() { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } }
function markSeen() { try { localStorage.setItem(KEY, '1'); } catch { /* indisponible */ } }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Coach {
  // game : partie en cours ; key : fonction qui donne le nom d'une touche (réglages du joueur)
  constructor(game, key) {
    this.g = game; this.key = key; this.touch = isTouchDevice();
    this.c = { dist: 0, turn: 0, shots: 0, kills: 0, reloads: 0, abil: 0 }; // compteurs depuis le début de la partie
    this.i = -1; this.last = null;
    const agent = AGENTS[game.roster?.get(game.myId)?.agent];
    const t = this.touch;
    this.steps = [
      { t: 'DÉPLACE-TOI', s: t ? 'Pose le pouce à gauche de l\'écran et fais-le glisser.' : 'Avance, recule, va sur les côtés.', k: t ? [] : ['forward', 'left', 'back', 'right'], p: () => this.c.dist / 5 },
      { t: 'REGARDE AUTOUR DE TOI', s: t ? 'Fais glisser le doigt à droite de l\'écran.' : 'Bouge la souris pour viser.', k: [], p: () => this.c.turn / 1.6 },
      { t: 'TIRE', s: t ? 'Touche le bouton rond, à droite.' : 'Reste appuyé pour tirer en rafale.', k: t ? [] : ['fire'], p: () => this.c.shots / 3 },
      { t: 'ÉLIMINE UN ADVERSAIRE', s: 'Vise la tête : les dégâts sont bien plus forts.', k: [], p: () => this.c.kills, max: 75 },
      { t: 'RECHARGE', s: 'Fais-le à l\'abri, avant de tomber à court.', k: t ? ['↻'] : ['reload'], p: () => this.c.reloads },
      { t: 'UTILISE TA CAPACITÉ', s: agent ? agent.abilities.q.name : '', k: t ? ['Q'] : ['abilityQ'], p: () => this.c.abil, skip: () => !!game.opts?.noAbilities || !agent },
    ];
    const el = this.el = document.createElement('div');
    el.id = 'coach'; if (t) el.className = 'touch';
    document.getElementById('hud').appendChild(el);
  }

  // appelé à chaque mise à jour de l'interface (15 fois par seconde)
  update(now) {
    const g = this.g, L = g.local; if (!L || g.ended || this.over) return;
    const l = this.last; this.el.style.visibility = g.me && !g.me.al ? 'hidden' : ''; // 1.91 : ne recouvre pas le résumé des dégâts
    if (l && g.me?.al) {
      const d = Math.hypot(L.pos[0] - l.x, L.pos[2] - l.z); if (d < 3) this.c.dist += d; // un grand saut = réapparition
      this.c.turn += Math.abs(Math.atan2(Math.sin(L.yaw - l.yaw), Math.cos(L.yaw - l.yaw)));
      if (L.lastShot !== l.shot) this.c.shots++;
      if (L.reloadEnd > now && l.rl <= now) this.c.reloads++;
      if (L.abilityCd !== l.ab) this.c.abil++;
    }
    this.c.kills = g.self?.k ?? this.c.kills;
    this.last = { x: L.pos[0], z: L.pos[2], yaw: L.yaw, shot: L.lastShot, rl: L.reloadEnd || 0, ab: L.abilityCd };
    // rien tant que le joueur n'a pas la main (écran de chargement, « clique pour jouer »)
    if (this.i < 0 && !this.touch && !document.pointerLockElement) return;
    if (this.i < 0) { this.next(now); return; }
    const st = this.steps[this.i]; if (!st) return;
    const p = Math.min(1, st.p());
    if (p !== this.shown) { this.shown = p; this.bar.style.width = Math.round(p * 100) + '%'; }
    if (this.okAt) { if (now > this.okAt) this.next(now); return; }
    if (p >= 1) { this.okAt = now + 0.7; this.el.classList.add('ok'); SFX.playUI?.('click'); } else if (now > this.until) this.next(now);
  }

  next(now) {
    this.okAt = 0;
    do this.i++; while (this.steps[this.i] && (this.steps[this.i].skip?.() || this.steps[this.i].p() >= 1)); // déjà fait : on passe
    const st = this.steps[this.i];
    if (!st) { this.finish(); return; }
    this.until = now + (st.max || 30); this.shown = -1;
    this.el.classList.remove('ok');
    this.el.innerHTML = `<div class="co-h"><span>PREMIERS PAS</span><b>${this.i + 1}/${this.steps.length}</b></div>
      <div class="co-t">${esc(st.t)}</div>${st.k.length ? `<div class="co-k">${st.k.map(a => `<kbd>${esc(a.length > 2 ? this.key(a) : a)}</kbd>`).join('')}</div>` : ''}
      <div class="co-s">${esc(st.s)}</div><div class="co-b"><i></i></div>`;
    this.bar = this.el.querySelector('.co-b i');
    this.el.classList.add('show');
  }

  finish() {
    this.over = true; markSeen();
    this.el.classList.remove('ok');
    this.el.innerHTML = `<div class="co-h"><span>PREMIERS PAS</span><b>✔</b></div><div class="co-t">C'EST PARTI !</div><div class="co-s">${this.touch ? 'Le bouton ☰ affiche les scores.' : `<kbd>${esc(this.key('scoreboard'))}</kbd> <span>affiche les scores</span> · <kbd>${esc(this.key('buy'))}</kbd> <span>change d'arme</span>`}</div>`;
    this.t = setTimeout(() => this.el.classList.remove('show'), 7000);
  }

  destroy() { clearTimeout(this.t); this.el?.remove(); }
}
