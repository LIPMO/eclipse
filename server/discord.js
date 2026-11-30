// Bot Discord intégré au serveur du jeu (1.71). Plus besoin de laisser tourner un programme sur un PC :
// le serveur se connecte lui-même à Discord (passerelle WebSocket + API REST) avec le jeton du bot,
// enregistré dans l'administration (Système → Bot Discord) ou par la variable DISCORD_BOT_TOKEN.
// Le jeton est rangé à part (data/discord-bot.json, lisible par le serveur seulement) : il n'apparaît ni dans
// la configuration, ni dans les sauvegardes, ni dans l'historique des réglages.
// /register : lie un compte Discord à un compte du jeu, après confirmation DANS LE JEU par le titulaire du compte.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { AGENTS, AGENT_ORDER, ROLES, WEAPONS, WEAPON_ORDER } from '../shared/data.js';
import { MAP_INFO, MAP_ORDER, BR_MAPS, LARGE_MAPS, SMALL_MAPS } from '../shared/maps.js';
import { RANKS, REPORT_REASONS, ACHIEVEMENTS, MAX_LEVEL, LEVEL_SKINS, levelInfo, masteryOf } from '../shared/progress.js';
import { SKINS, RARITY, rarityOf } from '../shared/data.js';
import { privateProgress, dayKey } from './progression.js';

const API = (process.env.DISCORD_API_BASE || 'https://discord.com/api/v10').replace(/\/+$/, '');
const GATEWAY = (process.env.DISCORD_GATEWAY || 'wss://gateway.discord.gg').replace(/\/+$/, '');
const SITE = 'https://eclipseee.online';
const VIOLET = 0xa259ff, RED = 0xff4d5e, GREEN = 0x3ddc84, LOGO = `${SITE}/img/logo-512.png`;
const EPHEMERAL = 64;
const LINK_TTL = 10 * 60000;
const RATE_MAX = Math.max(1, Number(process.env.DISCORD_RATE_LIMIT) || 8); // commandes par 20 s et par personne
const MODES = { assault: 'Assaut 5v5', duel: 'Duel 1v1', ffa: 'Mêlée', gungame: 'Gun Game', lives: 'Dernier debout', br: 'Battle Royale', br2: 'BR Duo', br4: 'BR Escouades' };
const MODE_DESC = {
  assault: 'Deux équipes de 5 : les attaquants posent le Noyau, les défenseurs le désamorcent. Achat d\'équipement à chaque manche.',
  duel: 'Un contre un sur une petite carte. Compte pour le classement (elo).',
  ffa: 'Tout le monde contre tout le monde, réapparition en 3 secondes.',
  gungame: 'Chaque élimination donne l\'arme suivante. Le premier qui finit au couteau gagne.',
  lives: 'Peu de vies : le dernier survivant l\'emporte.',
  br: 'Saut depuis le bus, coffres à fouiller, zone qui se resserre : un seul survivant.',
  br2: 'Battle Royale par deux, avec réanimation du coéquipier.',
  br4: 'Battle Royale par escouades de 4, avec réanimation.',
};
const fmt = n => Number(n || 0).toLocaleString('fr-FR');
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
// Discord interprète le markdown et les mentions : on neutralise ce qui vient des joueurs
const safe = s => String(s ?? '').replace(/([\\*_`~|>#\[\]()-])/g, '\\$1').replace(/@/g, '@\u200b');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function embed(title, desc, color = VIOLET) {
  const e = { color, title: clip(title, 256), thumbnail: { url: LOGO }, footer: { text: 'ECLIPSE · eclipseee.online', icon_url: LOGO }, timestamp: new Date().toISOString() };
  if (desc) e.description = clip(desc, 4000);
  return e;
}
const field = (name, value, inline = true) => ({ name: clip(name, 256), value: clip(value === '' || value == null ? '—' : value, 1024), inline });
const linkBtn = (label, url) => ({ type: 2, style: 5, label, url });
const row = (...btns) => ({ type: 1, components: btns });
const playRow = (label = 'Jouer maintenant', url = SITE) => row(linkBtn(label, url));
const reply = (e, extra = {}) => ({ embeds: [e], allowed_mentions: { parse: [] }, ...extra });
const oops = text => ({ embeds: [embed('Oups', `❌ ${text}`, RED)], flags: EPHEMERAL, allowed_mentions: { parse: [] } });
class UserError extends Error {}
const fail = msg => { throw new UserError(msg); };

// options de commande (types Discord : 1 sous-commande, 3 texte, 4 entier, 5 booléen)
const str = (name, description, required = false, extra = {}) => ({ type: 3, name, description, required, ...extra });
const choices = obj => Object.entries(obj).slice(0, 25).map(([value, name]) => ({ name: clip(name, 100), value }));

export class DiscordBot {
  constructor(ctx) {
    // ctx : { accounts, admin, clients, rooms, social, clans, tournaments, creators, publicCard, roomSummary, dailyShop, createRoom, roomCode, closeRoom, send, dataDir, version }
    this.ctx = ctx;
    this.file = path.join(ctx.dataDir, 'discord-bot.json');
    this.cfg = { token: '', guildId: '', linkRole: '', dailyEclats: 50, enabled: true, cmdHash: '', cmdGuild: '', disabled: [], usage: {}, by: '', at: 0 };
    try { Object.assign(this.cfg, JSON.parse(fs.readFileSync(this.file, 'utf8'))); } catch { /* pas encore configuré */ }
    this.ws = null; this.connected = false; this.user = null; this.appId = null; this.seq = null; this.session = null; this.resumeUrl = null;
    this.hb = null; this.acked = true; this.backoff = 1000; this.stopped = false; this.lastError = ''; this.lastReady = 0; this.handled = 0; this.cleaned = 0;
    this.pending = new Map(); // id → demande de liaison
    this.rate = new Map(); // id Discord → horodatages des dernières commandes
    this.byDiscord = new Map(); // id Discord → clé du compte
    for (const [k, u] of Object.entries(ctx.accounts.data.users)) if (u?.discord?.id) this.byDiscord.set(u.discord.id, k);
    this.commands = this.buildCommands();
    // membres Discord qui ont utilisé le bot (pour les lier à la main depuis l'administration)
    this.usersFile = path.join(ctx.dataDir, 'discord-users.json');
    this.seen = new Map();
    try { for (const x of Object.values(JSON.parse(fs.readFileSync(this.usersFile, 'utf8')))) if (x?.id) this.seen.set(x.id, x); } catch { /* aucun */ }
    this.activity = []; // 100 dernières commandes (mémoire seulement)
  }
  active() { const off = new Set(this.cfg.disabled || []); return this.commands.filter(c => !off.has(c.def.name)); }
  saveSoon() {
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => {
      try { this.saveCfg(); const tmp = this.usersFile + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.seen)), { mode: 0o600 }); fs.renameSync(tmp, this.usersFile); } catch (e) { console.error('Bot Discord : sauvegarde', e.message); }
    }, 3000);
    this.saveT.unref?.();
  }
  see(user) {
    if (!user?.id || user.bot) return;
    const prev = this.seen.get(user.id);
    this.seen.set(user.id, { id: user.id, username: clip(user.username || '', 32), global_name: clip(user.global_name || '', 32), at: Date.now(), n: (prev?.n || 0) + 1, first: prev?.first || Date.now() });
    if (this.seen.size > 1000) { const old = [...this.seen.values()].sort((a, b) => a.at - b.at)[0]; this.seen.delete(old.id); }
  }
  displayName(id) { const x = this.seen.get(id); return x ? (x.global_name || x.username || id) : null; }
  token() { return String(process.env.DISCORD_BOT_TOKEN || this.cfg.token || ''); }
  saveCfg() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.cfg), { mode: 0o600 }); fs.renameSync(tmp, this.file);
  }

  // ======================= administration =======================
  info() {
    const t = this.token();
    return { tokenSet: !!t, tokenHint: t ? '…' + t.slice(-4) : '', fromEnv: !!process.env.DISCORD_BOT_TOKEN, enabled: this.cfg.enabled, connected: this.connected,
      bot: this.user ? `${this.user.username}${this.user.discriminator && this.user.discriminator !== '0' ? '#' + this.user.discriminator : ''}` : null, appId: this.appId,
      guildId: this.cfg.guildId, linkRole: this.cfg.linkRole, dailyEclats: this.cfg.dailyEclats, commands: this.active().length, commandsTotal: this.commands.length, linked: this.byDiscord.size,
      handled: this.handled, cleaned: this.cleaned, lastError: this.lastError, lastReady: this.lastReady,
      invite: this.appId ? `https://discord.com/oauth2/authorize?client_id=${this.appId}&scope=bot%20applications.commands&permissions=${268435456 + 2048 + 16384}` : null };
  }
  configure(patch, by) {
    const snow = v => { v = String(v ?? '').trim(); if (v && !/^\d{15,22}$/.test(v)) fail('Identifiant Discord invalide (une suite de 15 à 22 chiffres).'); return v; };
    if (typeof patch.token === 'string' && patch.token.trim()) {
      const t = patch.token.trim();
      if (!/^[\w-]{20,40}\.[\w-]{4,10}\.[\w-]{20,60}$/.test(t)) fail('Ce n\'est pas un jeton de bot Discord (Developer Portal → Bot → Reset Token).');
      this.cfg.token = t; this.cfg.cmdHash = '';
    }
    if (patch.clearToken) this.cfg.token = '';
    if ('guildId' in patch) { const g = snow(patch.guildId); if (g !== this.cfg.guildId) this.cfg.cmdHash = ''; this.cfg.guildId = g; }
    if ('linkRole' in patch) this.cfg.linkRole = snow(patch.linkRole);
    if ('dailyEclats' in patch) this.cfg.dailyEclats = Math.max(0, Math.min(500, Math.round(Number(patch.dailyEclats) || 0)));
    if ('enabled' in patch) this.cfg.enabled = !!patch.enabled;
    this.cfg.by = by; this.cfg.at = Date.now();
    this.saveCfg();
    this.restart();
    return this.info();
  }

  // ======================= passerelle Discord =======================
  start() { this.stopped = false; if (this.token() && this.cfg.enabled) this.connect(); }
  stop() {
    this.stopped = true; clearInterval(this.hb); clearTimeout(this.retryT); clearInterval(this.presenceT); clearInterval(this.cleanT);
    if (this.ws) { try { this.ws.removeAllListeners(); this.ws.on('error', () => {}); this.ws.close(1000); } catch { /* */ } }
    this.ws = null; this.connected = false; this.session = null; this.seq = null;
  }
  restart() { this.stop(); this.backoff = 1000; this.lastError = ''; this.start(); }
  connect(resume = false) {
    if (this.stopped) return;
    let ws;
    try {
      const url = new URL(resume && this.resumeUrl ? this.resumeUrl : GATEWAY);
      if (!/^wss?:$/.test(url.protocol)) throw new Error('adresse de passerelle invalide');
      url.searchParams.set('v', '10'); url.searchParams.set('encoding', 'json');
      ws = new WebSocket(url.toString(), { handshakeTimeout: 15000 });
    } catch (e) { this.lastError = e.message; return this.retry(false); }
    this.ws = ws; this.resuming = resume && !!this.session;
    ws.on('message', raw => { let p; try { p = JSON.parse(raw); } catch { return; } this.onPacket(p).catch(e => console.error('Bot Discord', e)); });
    ws.on('error', e => { this.lastError = 'Connexion à Discord : ' + e.message; });
    ws.on('close', code => {
      clearInterval(this.hb); this.connected = false;
      if (this.ws !== ws) return;
      this.ws = null;
      // 4004 : jeton refusé ; 4010-4014 : configuration impossible → on n'insiste pas
      if (code === 4004) { this.lastError = 'Jeton refusé par Discord : génère-en un nouveau (Developer Portal → Bot → Reset Token).'; this.stopped = true; this.ctx.admin.log('systeme', 'Bot Discord : jeton refusé'); return; }
      if (code >= 4010 && code <= 4014) { this.lastError = `Discord a refusé la connexion (code ${code}).`; this.stopped = true; return; }
      const canResume = ![4007, 4009, 1000].includes(code) && !!this.session;
      if (!canResume) { this.session = null; this.seq = null; }
      this.retry(canResume);
    });
  }
  retry(resume) {
    if (this.stopped) return;
    clearTimeout(this.retryT);
    this.retryT = setTimeout(() => this.connect(resume), this.backoff);
    this.backoff = Math.min(60000, this.backoff * 2);
  }
  sendOp(op, d) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ op, d })); }
  async onPacket({ op, d, s, t }) {
    if (s != null) this.seq = s;
    if (op === 10) { // HELLO
      clearInterval(this.hb); this.acked = true;
      const beat = () => {
        if (!this.acked) { try { this.ws?.close(4000); } catch { /* */ } return; } // connexion morte : on reprend
        this.acked = false; this.sendOp(1, this.seq);
      };
      setTimeout(beat, Math.random() * d.heartbeat_interval);
      this.hb = setInterval(beat, d.heartbeat_interval);
      if (this.resuming) this.sendOp(6, { token: this.token(), session_id: this.session, seq: this.seq });
      else this.sendOp(2, { token: this.token(), intents: 0, properties: { os: 'linux', browser: 'eclipse', device: 'eclipse' }, presence: this.presence() });
    } else if (op === 11) this.acked = true;
    else if (op === 1) this.sendOp(1, this.seq);
    else if (op === 7) { try { this.ws?.close(4000); } catch { /* */ } } // Discord demande de se reconnecter
    else if (op === 9) { // session invalide
      if (!d) { this.session = null; this.seq = null; }
      await sleep(1000 + Math.random() * 4000);
      try { this.ws?.close(d ? 4000 : 1000); } catch { /* */ }
    } else if (op === 0) {
      if (t === 'READY') {
        this.connected = true; this.backoff = 1000; this.lastError = ''; this.lastReady = Date.now();
        this.session = d.session_id; this.resumeUrl = d.resume_gateway_url || null; this.user = d.user; this.appId = d.application?.id || this.appId;
        console.log(`Bot Discord connecté : ${d.user?.username}`);
        this.registerCommands().then(() => this.cleanupOld()).catch(e => { this.lastError = 'Enregistrement des commandes : ' + e.message; console.error('Bot Discord', e.message); });
        clearInterval(this.presenceT); this.presenceT = setInterval(() => this.updatePresence(), 60000);
        // l'ancien bot (start.bat) remet ses commandes à chaque démarrage : on revérifie toutes les 30 minutes
        clearInterval(this.cleanT); this.cleanT = setInterval(() => this.cleanupOld().catch(() => {}), 30 * 60000);
      } else if (t === 'RESUMED') { this.connected = true; this.backoff = 1000; }
      else if (t === 'INTERACTION_CREATE') await this.onInteraction(d);
    }
  }
  online() { return [...this.ctx.clients.values()].filter(c => c.name); }
  presence() { const n = this.online().length; return { since: null, afk: false, status: 'online', activities: [{ name: n ? `${n} joueur${n > 1 ? 's' : ''} sur ECLIPSE` : 'eclipseee.online', type: 0 }] }; }
  updatePresence() {
    const p = this.presence(), key = p.activities[0].name;
    if (key === this.lastPresence || !this.connected) return;
    this.lastPresence = key; this.sendOp(3, p);
  }

  // ======================= API REST =======================
  async rest(method, route, body) {
    for (let i = 0; i < 3; i++) {
      const r = await fetch(API + route, { method, headers: { Authorization: 'Bot ' + this.token(), 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (https://eclipseee.online, 1.0)' },
        body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
      if (r.status === 429) { const j = await r.json().catch(() => ({})); await sleep(Math.min(10, Number(j.retry_after) || 1) * 1000); continue; }
      if (!r.ok) throw new Error(`Discord ${r.status} ${(await r.text().catch(() => '')).slice(0, 200)}`);
      return r.status === 204 ? null : r.json().catch(() => null);
    }
    throw new Error('Discord : trop de requêtes');
  }
  async registerCommands() {
    if (!this.appId) return;
    const body = this.active().map(c => c.def);
    const h = crypto.createHash('sha256').update(JSON.stringify({ body, g: this.cfg.guildId, a: this.appId })).digest('hex');
    if (h === this.cfg.cmdHash) return; // déjà à jour : on n'embête pas Discord à chaque redémarrage
    await this.rest('PUT', this.cfg.guildId ? `/applications/${this.appId}/guilds/${this.cfg.guildId}/commands` : `/applications/${this.appId}/commands`, body);
    this.cfg.cmdHash = h; this.saveCfg();
    this.ctx.admin.log('systeme', `Bot Discord : ${body.length} commandes enregistrées${this.cfg.guildId ? ' sur le serveur Discord' : ''}`);
  }
  // commandes en double : Discord affiche à la fois les commandes « globales » (l'ancien bot start.bat les enregistrait
  // ainsi) et celles du serveur Discord. En mode serveur, on vide les globales ; si on a changé de serveur, on vide l'ancien.
  async cleanupOld() {
    if (!this.appId || !this.connected) return 0;
    const g = this.cfg.guildId, base = `/applications/${this.appId}`;
    let removed = 0;
    if (g) {
      const glob = await this.rest('GET', `${base}/commands`);
      if (Array.isArray(glob) && glob.length) { await this.rest('PUT', `${base}/commands`, []); removed += glob.length; }
    }
    const old = this.cfg.cmdGuild;
    if (old && old !== g) {
      try { const l = await this.rest('GET', `${base}/guilds/${old}/commands`); if (Array.isArray(l) && l.length) { await this.rest('PUT', `${base}/guilds/${old}/commands`, []); removed += l.length; } } catch { /* bot retiré de l'ancien serveur */ }
    }
    if (this.cfg.cmdGuild !== g) { this.cfg.cmdGuild = g; this.saveCfg(); }
    if (removed) { this.cleaned += removed; this.ctx.admin.log('systeme', `Bot Discord : ${removed} anciennes commandes en double supprimées`); }
    return removed;
  }
  respond(ix, data) { return this.rest('POST', `/interactions/${ix.id}/${ix.token}/callback`, { type: 4, data }); }
  editOriginal(token, data) { return this.appId ? this.rest('PATCH', `/webhooks/${this.appId}/${token}/messages/@original`, data).catch(() => {}) : Promise.resolve(); }
  setRole(discordId, add) {
    const { guildId, linkRole } = this.cfg;
    if (!guildId || !linkRole || !this.connected) return Promise.resolve();
    return this.rest(add ? 'PUT' : 'DELETE', `/guilds/${guildId}/members/${discordId}/roles/${linkRole}`).catch(e => { this.lastError = 'Rôle « compte lié » : ' + e.message + ' (le bot doit avoir « Gérer les rôles » et être placé au-dessus du rôle).'; });
  }

  // ======================= interactions =======================
  async onInteraction(ix) {
    if (ix.type !== 2 || !ix.data?.name) return; // seulement les commandes « / »
    const user = ix.member?.user || ix.user; if (!user?.id) return;
    this.see(user);
    for (const u of Object.values(ix.data.resolved?.users || {})) this.see(u);
    let out, okRun = true;
    try { out = await this.run(ix, user); }
    catch (e) {
      okRun = false;
      if (!(e instanceof UserError)) console.error('Bot Discord : commande', ix.data.name, e);
      out = oops(e instanceof UserError ? e.message : 'Erreur interne, réessaie dans un instant.');
    }
    this.handled++;
    const name = ix.data.name;
    this.cfg.usage = this.cfg.usage || {}; this.cfg.usage[name] = (this.cfg.usage[name] || 0) + 1;
    const lk = this.linkedKey(user.id);
    this.activity.unshift({ t: Date.now(), cmd: name, user: clip(user.global_name || user.username || user.id, 32), account: lk ? this.A.data.users[lk]?.name || null : null, ok: okRun, err: okRun ? '' : clip(out?.embeds?.[0]?.description?.replace(/^❌ /, '') || '', 120) });
    if (this.activity.length > 100) this.activity.length = 100;
    this.saveSoon();
    try { await this.respond(ix, out); } catch (e) { this.lastError = 'Réponse à une commande : ' + e.message; }
  }
  async run(ix, user) {
    const cmd = this.commands.find(c => c.def.name === ix.data.name); if (!cmd) fail('Commande inconnue.');
    if ((this.cfg.disabled || []).includes(cmd.def.name)) fail('Cette commande est désactivée pour le moment.');
    // anti-spam : 8 commandes par 20 s et par personne
    const now = Date.now(), hist = (this.rate.get(user.id) || []).filter(t => now - t < 20000);
    if (hist.length >= RATE_MAX) fail('Doucement ! Attends quelques secondes.');
    hist.push(now); this.rate.set(user.id, hist);
    if (this.rate.size > 5000) this.rate.clear();
    const opts = {}; for (const o of ix.data.options || []) { if (o.type === 1) { opts._sub = o.name; for (const x of o.options || []) opts[x.name] = x.value; } else opts[o.name] = o.value; }
    return cmd.run.call(this, { ix, user, opts, resolved: ix.data.resolved || {} });
  }

  // ======================= outils =======================
  get A() { return this.ctx.accounts; }
  linkedKey(discordId) {
    const k = this.byDiscord.get(discordId);
    if (k && this.A.data.users[k]?.discord?.id === discordId) return k;
    // compte renommé depuis la liaison : on retrouve le compte et on met l'index à jour
    for (const [key, u] of Object.entries(this.A.data.users)) if (u?.discord?.id === discordId) { this.byDiscord.set(discordId, key); return key; }
    this.byDiscord.delete(discordId); return null;
  }
  me(user, need = true) {
    const k = this.linkedKey(user.id), u = k && this.A.data.users[k];
    if (!u && need) fail('Ton Discord n\'est lié à aucun compte ECLIPSE. Utilise **/register** avec ton pseudo du jeu.');
    return u || null;
  }
  player(name, user) {
    if (!name) return this.me(user);
    const u = this.A.get(String(name).trim().slice(0, 16)); if (!u) fail(`Joueur « ${safe(String(name).slice(0, 16))} » introuvable.`);
    return u;
  }
  statusOf(u) { return this.ctx.social.status(this.ctx.social.clientOfKey(this.A.key(u.name))); }
  card(u) { return this.ctx.publicCard(u, this.statusOf(u).status); }
  levelOf(u) { return { player: 0, mod: 1, admin: 2, owner: 3 }[u?.role || 'player'] || 0; }
  clanTag(u) { return u.clan ? this.A.data.clans?.[u.clan]?.tag || null : null; }
  kd(s) { return s.deaths ? (s.kills / s.deaths).toFixed(2) : fmt(s.kills); }
  statsEmbed(u, title) {
    const p = this.card(u), s = p.stats || {}, st = this.statusOf(u), tag = this.clanTag(u);
    const e = embed(title || `${p.name}${tag ? ` [${tag}]` : ''}`, `${p.title ? `*${safe(p.title)}*\n` : ''}${st.online ? `🟢 ${st.status}` : '⚫ Hors ligne'}${u.discord?.id ? ` · Discord <@${u.discord.id}>` : ''}`);
    e.fields = [field('⭐ Niveau', `${p.level}${p.prestige ? ` (prestige ${p.prestige})` : ''}`), field('🏅 Rang', `${p.rank} · ${fmt(p.elo)} elo`), field('🎮 Parties', `${fmt(s.matches)} · ${fmt(s.wins)} victoires`),
      field('💀 Éliminations', `${fmt(s.kills)} (K/D ${this.kd(s)})`), field('🎯 Tirs à la tête', fmt(s.hsKills)), field('🏆 Tournois gagnés', fmt(p.tournamentWins)),
      ...(s.acc != null ? [field('🔫 Précision', `${s.acc} %`)] : []), ...(p.favWeapon && WEAPONS[p.favWeapon] ? [field('❤️ Arme préférée', WEAPONS[p.favWeapon].name)] : []), ...(p.bestStreak ? [field('🔥 Meilleure série', fmt(p.bestStreak))] : [])];
    if (p.motto) e.fields.push(field('💬 Devise', safe(p.motto), false));
    return e;
  }
  createRoomFor(mode, owner) {
    const { rooms, createRoom, roomCode, closeRoom, admin } = this.ctx;
    if ([...rooms.values()].filter(r => r.botRoom).length >= 10) fail('Trop de salons créés depuis Discord en ce moment, réessaie plus tard.');
    const room = createRoom({ name: clip(`Discord · ${owner}`.replace(/[<>\u0000-\u001f]/g, ''), 28), mode, difficulty: 'normal', bots: 0 });
    room.private = true; room.code = roomCode(); room.botRoom = true;
    const iv = setInterval(() => {
      if (!rooms.has(room.id)) return clearInterval(iv);
      const humans = [...room.members.values()].filter(m => !m.isBot).length;
      room.emptySince = humans ? 0 : room.emptySince || Date.now();
      if (room.emptySince && Date.now() - room.emptySince > 600000) { clearInterval(iv); closeRoom(room); }
    }, 30000);
    iv.unref?.();
    admin.log('admin', `Bot Discord : salon privé ${room.code} créé (${room.mode}) par ${owner}`);
    return room;
  }

  // ======================= liaison des comptes =======================
  requestLink(user, ix, name) {
    const u = this.A.get(String(name || '').trim().slice(0, 16));
    if (!u) fail(`Aucun compte ECLIPSE ne s'appelle « ${safe(String(name).slice(0, 16))} ». Vérifie l'orthographe de ton pseudo.`);
    const key = this.A.key(u.name);
    if (u.discord?.id === user.id) fail(`Ton Discord est déjà lié à **${safe(u.name)}**.`);
    if (u.discord?.id) fail(`Le compte **${safe(u.name)}** est déjà lié à un autre Discord. Son propriétaire doit d'abord le délier (dans le jeu : Paramètres → Compte, ou /delier).`);
    const now = Date.now();
    for (const [id, p] of this.pending) if (p.exp < now) this.pending.delete(id);
    const mine = [...this.pending.values()].filter(p => p.discordId === user.id);
    if (mine.length >= 3) fail('Tu as déjà des demandes en attente : accepte-les dans le jeu ou attends 10 minutes.');
    for (const [id, p] of this.pending) if (p.key === key) this.pending.delete(id); // une seule demande par compte
    const id = crypto.randomBytes(9).toString('base64url');
    const discordName = clip(user.global_name || user.username || 'Discord', 32);
    this.pending.set(id, { id, key, discordId: user.id, discordName, username: user.username || '', token: ix.token, exp: now + LINK_TTL });
    const c = this.ctx.social.clientOfKey(key);
    if (c) this.pushLink(c, this.pending.get(id));
    return { online: !!c, name: u.name };
  }
  pushLink(c, p) { this.ctx.send(c.id, { type: 'discordLink', id: p.id, discord: p.discordName, username: p.username, exp: p.exp }); }
  // connexion d'un joueur : on lui montre les demandes en attente pour son compte
  onLogin(c) {
    if (!c.account) return;
    const now = Date.now();
    for (const p of this.pending.values()) if (p.key === c.account && p.exp > now) this.pushLink(c, p);
    this.sendInfo(c);
  }
  sendInfo(c) { const u = c.account && this.A.get(c.account); if (u) this.ctx.send(c.id, { type: 'discordInfo', linked: u.discord ? { name: u.discord.name, at: u.discord.at } : null, enabled: !!(this.token() && this.cfg.enabled) }); }
  // messages du jeu : réponse à une demande de liaison, déliaison
  handle(c, msg) {
    if (msg.type === 'discordLinkAnswer') { this.answer(c, msg); return true; }
    if (msg.type === 'discordUnlink') { const u = c.account && this.A.get(c.account); if (u?.discord) { this.unlink(u, 'jeu'); this.ctx.send(c.id, { type: 'chat', from: 'SYSTÈME', text: 'Ton compte Discord a été délié.', system: true }); } this.sendInfo(c); return true; }
    if (msg.type === 'discordInfo') { this.sendInfo(c); return true; }
    return false;
  }
  answer(c, msg) {
    const p = this.pending.get(String(msg.id || ''));
    if (!p || p.key !== c.account) return;
    this.pending.delete(p.id);
    if (p.exp < Date.now()) { this.ctx.send(c.id, { type: 'error', text: 'Cette demande de liaison Discord a expiré. Refais /register sur Discord.' }); return; }
    const u = this.A.get(c.account); if (!u) return;
    if (!msg.ok) { this.editOriginal(p.token, reply(embed('Liaison refusée', `❌ La demande a été refusée dans le jeu par **${safe(u.name)}**.`, RED))); return; }
    if (u.discord?.id && u.discord.id !== p.discordId) this.unlink(u, 'remplacement');
    const old = this.linkedKey(p.discordId); if (old && old !== c.account) this.unlink(this.A.data.users[old], 'remplacement');
    u.discord = { id: p.discordId, name: p.discordName, at: Date.now(), by: 'joueur' };
    this.byDiscord.set(p.discordId, c.account); this.A.save();
    this.ctx.admin.log('compte', `${u.name} a lié son compte Discord (${p.discordName})`);
    this.ctx.send(c.id, { type: 'chat', from: 'SYSTÈME', text: `Compte Discord « ${p.discordName} » lié ! Tu peux utiliser /moi, /quetes, /amis et /bonus sur Discord.`, system: true });
    this.sendInfo(c);
    this.setRole(p.discordId, true);
    this.editOriginal(p.token, reply(embed('✅ Compte lié !', `Ton Discord est maintenant lié à **${safe(u.name)}**.\nEssaie **/moi**, **/quetes**, **/amis** ou **/bonus**.`, GREEN)));
  }
  // ======================= gestion par le propriétaire (administration et /admin) =======================
  async resolveDiscord(id) {
    id = String(id || '').trim().replace(/^<@!?(\d+)>$/, '$1');
    if (!/^\d{15,22}$/.test(id)) fail('Identifiant Discord invalide : 15 à 22 chiffres (Discord → clic droit sur la personne → Copier l\'identifiant).');
    const known = this.seen.get(id);
    if (known) return { id, name: known.global_name || known.username || id, username: known.username };
    if (this.connected && this.token()) {
      try { const u = await this.rest('GET', `/users/${id}`); if (u?.id) { this.see(u); return { id, name: u.global_name || u.username, username: u.username }; } }
      catch (e) { if (/ 404 /.test(e.message) || / 400 /.test(e.message)) fail('Aucun compte Discord avec cet identifiant.'); }
    }
    return { id, name: 'Discord ' + id.slice(-4), username: '' };
  }
  async adminLink(accountName, discordId, by, force = false) {
    const u = this.A.get(String(accountName || '').trim().slice(0, 16)); if (!u) fail(`Compte « ${String(accountName || '').slice(0, 16)} » introuvable.`);
    const d = await this.resolveDiscord(discordId), key = this.A.key(u.name);
    if (u.discord?.id === d.id) fail(`${u.name} est déjà lié à ce Discord.`);
    const other = this.linkedKey(d.id), otherU = other && other !== key ? this.A.data.users[other] : null;
    if (!force && (otherU || u.discord?.id)) {
      const e = new UserError([otherU ? `Ce Discord est déjà lié à ${otherU.name}.` : '', u.discord?.id ? `${u.name} est déjà lié à ${u.discord.name}.` : ''].filter(Boolean).join(' ') + ' Confirmer pour remplacer ?');
      e.conflict = true; e.status = 409; throw e;
    }
    if (otherU) this.unlink(otherU, `remplacé par ${by}`);
    if (u.discord?.id) this.unlink(u, `remplacé par ${by}`);
    for (const [pid, p] of this.pending) if (p.key === key || p.discordId === d.id) this.pending.delete(pid);
    u.discord = { id: d.id, name: clip(d.name, 32), at: Date.now(), by: 'admin:' + by };
    this.byDiscord.set(d.id, key); this.A.save();
    this.ctx.admin.log('compte', `${u.name} lié au Discord ${d.name} par ${by}`);
    this.setRole(d.id, true);
    const c = this.ctx.social.clientOfKey(key);
    if (c) { this.ctx.send(c.id, { type: 'chat', from: 'SYSTÈME', text: `L'administration a lié ton compte au Discord « ${d.name} ». Tu peux le délier dans ton Profil.`, system: true }); this.sendInfo(c); }
    return { account: u.name, discord: u.discord };
  }
  adminUnlink(accountName, by) {
    const u = this.A.get(String(accountName || '').trim().slice(0, 16)); if (!u) fail('Compte introuvable.');
    if (!u.discord) fail(`${u.name} n'est lié à aucun Discord.`);
    const name = u.discord.name; this.unlink(u, `par ${by}`);
    const c = this.ctx.social.clientOfKey(this.A.key(u.name));
    if (c) this.ctx.send(c.id, { type: 'chat', from: 'SYSTÈME', text: `L'administration a délié ton compte Discord « ${name} ».`, system: true });
    return { account: u.name };
  }
  pendingList() {
    const now = Date.now();
    return [...this.pending.values()].filter(p => p.exp > now).map(p => ({ id: p.id, account: this.A.data.users[p.key]?.name || p.key, discordId: p.discordId, discord: p.discordName, username: p.username, exp: p.exp }));
  }
  async approvePending(id, by) {
    const p = this.pending.get(String(id || '')); if (!p) fail('Demande introuvable ou expirée.');
    const name = this.A.data.users[p.key]?.name; if (!name) fail('Compte introuvable.');
    const out = await this.adminLink(name, p.discordId, by, true);
    this.editOriginal(p.token, reply(embed('✅ Compte lié !', `Ton Discord est maintenant lié à **${safe(name)}** (validé par l'administration).`, GREEN)));
    return out;
  }
  cancelPending(id) {
    const p = this.pending.get(String(id || '')); if (!p) fail('Demande introuvable ou expirée.');
    this.pending.delete(p.id);
    this.editOriginal(p.token, reply(embed('Demande annulée', '❌ La demande de liaison a été annulée par l\'administration.', RED)));
    return { ok: true };
  }
  async search(q) {
    q = String(q || '').trim().toLowerCase().slice(0, 32);
    const out = new Map();
    for (const x of this.seen.values()) if (!q || x.username.toLowerCase().includes(q) || x.global_name.toLowerCase().includes(q) || x.id === q) out.set(x.id, { id: x.id, username: x.username, global_name: x.global_name, source: 'bot' });
    let guildNote = '';
    if (q && this.connected && this.cfg.guildId) {
      try {
        const l = await this.rest('GET', `/guilds/${this.cfg.guildId}/members/search?query=${encodeURIComponent(q)}&limit=15`);
        for (const m of l || []) if (m?.user?.id && !m.user.bot) { this.see(m.user); out.set(m.user.id, { id: m.user.id, username: m.user.username, global_name: m.user.global_name || m.nick || '', source: 'serveur' }); }
      } catch { guildNote = 'Recherche dans le serveur Discord impossible : active « Server Members Intent » (Developer Portal → Bot) pour chercher tous les membres. Sinon, colle l\'identifiant.'; }
    }
    return { results: [...out.values()].slice(0, 30).map(x => ({ ...x, linkedTo: (k => k ? this.A.data.users[k]?.name : null)(this.linkedKey(x.id)) })), note: guildNote };
  }
  setDisabled(list) {
    const names = new Set(this.commands.map(c => c.def.name));
    const off = [...new Set((Array.isArray(list) ? list : []).map(String))].filter(n => names.has(n) && !['aide', 'admin'].includes(n));
    this.cfg.disabled = off; this.saveCfg();
    this.registerCommands().catch(e => { this.lastError = 'Enregistrement des commandes : ' + e.message; });
    return { disabled: off, active: this.active().length };
  }
  overview() {
    const linked = Object.values(this.A.data.users).filter(u => u?.discord?.id).map(u => {
      const k = this.A.key(u.name), seen = this.seen.get(u.discord.id);
      return { account: u.name, level: levelInfo(u.xp).level, role: u.role || 'player', online: !!this.ctx.social.clientOfKey(k), discordId: u.discord.id, discord: u.discord.name, username: seen?.username || '', at: u.discord.at, by: u.discord.by || 'joueur', lastUse: seen?.at || 0, uses: seen?.n || 0 };
    }).sort((a, b) => b.at - a.at);
    const seen = [...this.seen.values()].sort((a, b) => b.at - a.at).slice(0, 200).map(x => ({ ...x, linkedTo: (k => k ? this.A.data.users[k]?.name : null)(this.linkedKey(x.id)) }));
    const off = new Set(this.cfg.disabled || []);
    const commands = this.commands.map(c => ({ name: c.def.name, description: c.def.description, disabled: off.has(c.def.name), locked: ['aide', 'admin'].includes(c.def.name), admin: !!c.def.default_member_permissions, uses: this.cfg.usage?.[c.def.name] || 0 }));
    return { info: this.info(), linked, pending: this.pendingList(), seen, commands, activity: this.activity.slice(0, 50) };
  }
  unlink(u, why) {
    const id = u.discord?.id; if (!id) return;
    delete u.discord; if (this.byDiscord.get(id) === this.A.key(u.name)) this.byDiscord.delete(id);
    this.A.save(); this.setRole(id, false);
    const c = this.ctx.social.clientOfKey(this.A.key(u.name)); if (c) this.sendInfo(c);
    this.ctx.admin.log('compte', `${u.name} : compte Discord délié (${why})`);
  }

  // ======================= commandes =======================
  buildCommands() {
    const agentChoices = choices(Object.fromEntries(AGENT_ORDER.filter(id => AGENTS[id]).map(id => [id, `${AGENTS[id].name} (${AGENTS[id].role})`])));
    const weaponChoices = choices(Object.fromEntries(['knife', ...WEAPON_ORDER].filter(id => WEAPONS[id]).map(id => [id, WEAPONS[id].name])));
    const modeChoices = choices({ assault: 'Assaut (5 contre 5)', duel: 'Duel (1 contre 1)', ffa: 'Mêlée générale', gungame: 'Gun Game', lives: 'Dernier debout' });
    const C = (name, description, run, options = [], extra = {}) => ({ def: { name, description, type: 1, options, dm_permission: false, ...extra }, run });
    const list = [
      // ---------- commandes d'origine (12) ----------
      C('stats', 'Statistiques d\'un joueur (pour les tiennes : /moi)', function ({ user, opts }) { return reply(this.statsEmbed(this.player(opts.joueur, user)), { components: [playRow()] }); }, [str('joueur', 'Pseudo dans le jeu', true)]),
      C('classement', 'Top 15 des joueurs', function ({ opts }) {
        const kind = ['level', 'elo', 'week', 'kills', 'wins'].includes(opts.type) ? opts.type : 'level';
        const rows = this.ctx.social.leaderboardRows(kind).slice(0, 15), medal = n => ['🥇', '🥈', '🥉'][n - 1] || `\`${String(n).padStart(2)}\``;
        const label = { level: 'Niveau', elo: 'Classé', week: 'Semaine', kills: 'Éliminations', wins: 'Victoires' }[kind];
        return reply(embed(`🏆 Classement · ${label}`, rows.length ? rows.map(r => `${medal(r.pos)} **${safe(r.name)}** — ${fmt(r.v)}`).join('\n') : 'Personne pour le moment.'));
      }, [str('type', 'Classement', false, { choices: choices({ level: 'Niveau', elo: 'Classé (elo)', week: 'Cette semaine', kills: 'Éliminations', wins: 'Victoires' }) })]),
      C('serveur', 'État du serveur ECLIPSE', function () {
        const all = [...this.ctx.rooms.values()], up = Math.round(process.uptime()), maint = !!this.ctx.admin.state.config.maintenance;
        const e = embed(maint ? '🛠️ Serveur en maintenance' : '🟢 Serveur en ligne');
        e.fields = [field('Joueurs connectés', fmt(this.online().length)), field('Parties en cours', fmt(all.filter(r => r.match).length)), field('Salons', fmt(all.length)), field('Version', this.ctx.version), field('En ligne depuis', `${Math.floor(up / 3600)} h ${Math.floor(up % 3600 / 60)} min`)];
        return reply(e, { components: [playRow()] });
      }),
      C('enligne', 'Joueurs connectés en ce moment', function () {
        const on = this.online(), acc = on.filter(c => c.account).slice(0, 40);
        return reply(embed(`🟢 ${on.length} joueur(s) en ligne`, acc.length ? acc.map(c => `• **${safe(c.name)}** — ${this.ctx.social.status(c).status}`).join('\n') : 'Aucun joueur avec un compte connecté.'));
      }),
      C('salons', 'Salons publics ouverts', function () {
        const rs = [...this.ctx.rooms.values()].filter(r => !r.private).map(this.ctx.roomSummary);
        return reply(embed('🎮 Salons publics', rs.length ? rs.slice(0, 20).map(r => `• **${safe(r.name)}** — ${MODES[r.mode] || r.mode} · ${r.humans}/${r.max} · ${r.state === 'playing' ? 'en partie' : 'en attente'}`).join('\n') : 'Aucun salon ouvert. Crée-en un avec /creer-partie !'), { components: [playRow()] });
      }),
      C('creer-partie', 'Crée un salon privé et donne son code', function ({ user, opts }) {
        const r = this.createRoomFor(opts.mode || 'assault', user.global_name || user.username || 'Discord');
        const e = embed('🎮 Salon privé créé !', `Code : **\`${r.code}\`**\n\nDans le jeu : **JOUER → Rejoindre avec un code**, puis entre \`${r.code}\`.`);
        e.fields = [field('Mode', MODES[r.mode] || r.mode), field('Places', String(r.maxPlayers)), field('Créé par', `<@${user.id}>`)]; e.footer.text = 'Le salon se ferme s\'il reste vide 10 minutes.';
        return reply(e, { components: [playRow('Ouvrir le jeu')] });
      }, [str('mode', 'Mode de jeu', false, { choices: modeChoices })]),
      C('boutique', 'Boutique du jour', function () {
        const d = this.ctx.dailyShop(), line = x => `• **${x.name}** — ~~${fmt(x.old)}~~ **${fmt(x.price)}** Éclats (-${x.off} %)`;
        const e = embed(`🛒 Boutique du jour · ${d.theme}`); e.fields = [field('⭐ En vedette', d.featured.map(line).join('\n'), false), field('📅 Quotidien', d.daily.map(line).join('\n'), false)];
        if (d.bundle) e.fields.push(field('📦 Pack', `${d.bundle.name} (-${d.bundle.off} %)`, false));
        return reply(e, { components: [playRow('Voir la boutique', SITE + '/#boutique')] });
      }),
      C('tournois', 'Tournois en cours et à venir', function () {
        const st = { open: '🟢 Inscriptions ouvertes', wait: '⏳ Bientôt', ready: '⏳ Prêt à démarrer', playing: '⚔️ En cours', running: '⚔️ En cours', done: '🏁 Terminé', cancelled: '❌ Annulé' };
        const l = this.ctx.tournaments.visible();
        return reply(embed('🏆 Tournois', l.length ? l.slice(0, 10).map(t => `**${safe(t.name)}** — ${st[t.status] || t.status}\n${t.players?.length || 0}/${t.size} joueurs · ${fmt(t.prize)} Éclats${t.startAt ? ` · <t:${Math.floor(t.startAt / 1000)}:R>` : ''}`).join('\n\n') : 'Aucun tournoi pour le moment.'));
      }),
      C('createur', 'Infos sur un code créateur', function ({ opts }) {
        const u = this.ctx.creators.byCode(opts.code); if (!u) fail('Code créateur introuvable.');
        const c = this.ctx.creators.publicInfo(u), links = Object.entries(c.links || {}).filter(([, l]) => /^https:\/\//.test(l?.url || '')).map(([k, l]) => `[${safe(k)}](${l.url})`).join(' · ');
        const e = embed(`💜 Code créateur ${c.code}`, `par **${safe(c.name)}** · niveau ${c.level}${c.slogan ? `\n> ${safe(c.slogan)}` : ''}${links ? `\n${links}` : ''}`, /^#[0-9a-f]{6}$/i.test(c.color || '') ? parseInt(c.color.slice(1), 16) : VIOLET);
        e.fields = [field('Joueurs qui le soutiennent', fmt(this.ctx.creators.supporters(u)))];
        return reply(e, { components: [playRow('Soutenir ce créateur', `${SITE}/?soutien=${encodeURIComponent(c.code)}`)] });
      }, [str('code', 'Code créateur', true)]),
      C('nouveautes', 'Dernières mises à jour du jeu', function ({ opts }) {
        let news = []; try { news = JSON.parse(fs.readFileSync(this.ctx.admin.newsPath(), 'utf8')); } catch { /* */ }
        const n = Math.max(1, Math.min(5, Number(opts.nombre) || 1)), list = news.slice(0, n);
        if (!list.length) fail('Aucune nouveauté.');
        return { embeds: list.map(x => embed(`🆕 ${x.version} · ${x.title}`, (x.items || []).map(i => `• ${i}`).join('\n'))), components: [playRow()], allowed_mentions: { parse: [] } };
      }, [{ type: 4, name: 'nombre', description: 'Nombre de versions (1 à 5)', required: false, min_value: 1, max_value: 5 }]),
      C('jouer', 'Lien pour jouer à ECLIPSE', function () {
        return reply(embed('🎮 Jouer à ECLIPSE', 'Shooter tactique gratuit, directement dans le navigateur. Ou télécharge le launcher pour Windows.'), { components: [row(linkBtn('Jouer dans le navigateur', SITE), linkBtn('Télécharger le launcher', SITE + '/telecharger'))] });
      }),
      C('aide', 'Liste des commandes du bot', function () {
        const pub = this.active().filter(c => !c.def.default_member_permissions);
        return reply(embed('📖 Commandes ECLIPSE', pub.map(c => `**/${c.def.name}** — ${c.def.description}`).join('\n') + '\n\nCommence par **/register** pour lier ton compte du jeu.'), { flags: EPHEMERAL });
      }),

      // ---------- nouvelles commandes (20) ----------
      C('register', 'Lie ton Discord à ton compte ECLIPSE (confirmation dans le jeu)', function ({ ix, user, opts }) {
        const r = this.requestLink(user, ix, opts.pseudo);
        return reply(embed('🔗 Demande de liaison envoyée', r.online
          ? `**${safe(r.name)}** est connecté : une notification vient d'apparaître dans le jeu. Clique sur **Accepter** pour lier ton Discord.\n\nLa demande est valable 10 minutes.`
          : `Connecte-toi au jeu avec le compte **${safe(r.name)}** dans les 10 minutes : la demande s'affichera, clique sur **Accepter**.\n\nCe message se mettra à jour dès que c'est fait.`), { flags: EPHEMERAL, components: [playRow('Ouvrir le jeu')] });
      }, [str('pseudo', 'Ton pseudo dans le jeu', true, { min_length: 3, max_length: 16 })]),
      C('delier', 'Délie ton Discord de ton compte ECLIPSE', function ({ user }) {
        const u = this.me(user); this.unlink(u, 'Discord');
        return reply(embed('Compte délié', `Ton Discord n'est plus lié à **${safe(u.name)}**.`), { flags: EPHEMERAL });
      }),
      C('moi', 'Ton profil ECLIPSE (compte lié)', function ({ user }) { return reply(this.statsEmbed(this.me(user)), { components: [playRow()] }); }),
      C('comparer', 'Compare deux joueurs', function ({ user, opts }) {
        const a = this.player(opts.joueur1, user), b = this.player(opts.joueur2 || null, user);
        if (a === b) fail('Choisis deux joueurs différents.');
        const ca = this.card(a), cb = this.card(b), sa = ca.stats, sb = cb.stats;
        const lines = [['Niveau', ca.level, cb.level], ['Elo', ca.elo, cb.elo], ['Parties', sa.matches, sb.matches], ['Victoires', sa.wins, sb.wins], ['Éliminations', sa.kills, sb.kills],
          ['K/D', +this.kd(sa), +this.kd(sb)], ['Tirs à la tête', sa.hsKills, sb.hsKills], ['Précision %', sa.acc ?? 0, sb.acc ?? 0], ['Tournois gagnés', ca.tournamentWins, cb.tournamentWins]];
        let wa = 0, wb = 0;
        const txt = lines.map(([l, x, y]) => { const m = x > y ? '◀' : y > x ? '▶' : '='; if (x > y) wa++; else if (y > x) wb++; return `\`${l.padEnd(15)}\` **${fmt(x)}** ${m} **${fmt(y)}**`; }).join('\n');
        return reply(embed(`⚔️ ${ca.name} contre ${cb.name}`, `${txt}\n\n${wa === wb ? '🤝 Égalité parfaite !' : `🏆 Avantage **${safe(wa > wb ? ca.name : cb.name)}** (${Math.max(wa, wb)} catégories sur ${lines.length})`}`));
      }, [str('joueur1', 'Premier joueur', true), str('joueur2', 'Second joueur (toi si vide)')]),
      C('historique', 'Les 10 dernières parties d\'un joueur', function ({ user, opts }) {
        const u = this.player(opts.joueur, user), h = (u.history || []).slice(0, 10);
        return reply(embed(`📜 Dernières parties de ${u.name}`, h.length ? h.map(m => `${m.won ? '✅' : '❌'} **${MODES[m.mode] || m.mode}** · ${MAP_INFO[m.map]?.name || m.map} — ${m.kills}/${m.deaths}/${m.assists}${m.mvp ? ' ⭐' : ''}${m.result ? ` · ${safe(m.result)}` : ''} · <t:${Math.floor(m.t / 1000)}:R>`).join('\n') : 'Aucune partie jouée pour le moment.'));
      }, [str('joueur', 'Pseudo (toi si vide)')]),
      C('statut', 'Est-ce qu\'un joueur est connecté, et où ?', function ({ user, opts }) {
        const u = this.player(opts.joueur, user), st = this.statusOf(u);
        const where = !st.online ? `⚫ Hors ligne · vu pour la dernière fois <t:${Math.floor((u.lastSeen || u.created || Date.now()) / 1000)}:R>`
          : st.status === 'en partie' ? `🎮 En partie${st.mode ? ` · ${MODES[st.mode] || st.mode}` : ''}${st.roomName ? ` · ${safe(st.roomName)}` : ''}` : `🟢 ${st.status}${st.roomName ? ` · ${safe(st.roomName)}` : ''}`;
        return reply(embed(`${u.name}`, `${where}${u.customStatus ? `\n> ${safe(u.customStatus)}` : ''}`));
      }, [str('joueur', 'Pseudo (toi si vide)')]),
      C('agent', 'Fiche d\'un agent (ou la liste de tous les agents)', function ({ opts }) {
        const a = AGENTS[opts.nom];
        if (!a) {
          const by = {}; for (const id of AGENT_ORDER) if (AGENTS[id]) (by[AGENTS[id].role] ||= []).push(AGENTS[id].name);
          const e = embed('🧑‍🚀 Agents', 'Choisis un agent avec `/agent nom:` pour voir ses capacités.');
          e.fields = Object.entries(by).map(([r, n]) => field(`${ROLES[r]?.icon || ''} ${r}`, n.join(', '), false)); return reply(e);
        }
        const e = embed(`${ROLES[a.role]?.icon || ''} ${a.name} · ${a.role}`, a.bio, parseInt(String(a.color || '#a259ff').slice(1), 16));
        e.fields = Object.entries(a.abilities || {}).map(([k, ab]) => field(`${k.toUpperCase()} · ${ab.name}${ab.cost ? ` (ultime, ${ab.cost} points)` : ab.charges ? ` ×${ab.charges}` : ''}`, ab.desc, false));
        return reply(e);
      }, [str('nom', 'Agent', false, { choices: agentChoices })]),
      C('arme', 'Statistiques d\'une arme (ou toutes les armes)', function ({ opts }) {
        const w = WEAPONS[opts.nom], TYPE = { melee: 'Corps à corps', pistol: 'Pistolet', smg: 'Mitraillette', shotgun: 'Fusil à pompe', rifle: 'Fusil d\'assaut', sniper: 'Fusil de précision' };
        if (!w) return reply(embed('🔫 Armes', ['knife', ...WEAPON_ORDER].filter(id => WEAPONS[id]).map(id => { const x = WEAPONS[id]; return `• **${x.name}** — ${TYPE[x.type] || x.type} · ${x.cost ? fmt(x.cost) + ' crédits' : 'gratuite'} · ${x.damage}${x.pellets > 1 ? '×' + x.pellets : ''} dégâts`; }).join('\n')));
        const e = embed(`🔫 ${w.name}`, TYPE[w.type] || w.type);
        e.fields = [field('Prix', w.cost ? `${fmt(w.cost)} crédits` : 'Gratuite'), field('Dégâts', `${w.damage}${w.pellets > 1 ? ` × ${w.pellets} plombs` : ''}`), field('Tête', `× ${w.headMul} (${Math.round(w.damage * w.headMul * (w.pellets || 1))})`),
          field('Cadence', `${w.rate} tirs/s`), ...(w.mag ? [field('Chargeur', `${w.mag} / ${w.reserve}`), field('Rechargement', `${w.reload} s`)] : []), field('Automatique', w.auto ? 'Oui' : 'Non'), ...(w.pen ? [field('Perforation', `${Math.round(w.pen * 100)} %`)] : [])];
        return reply(e);
      }, [str('nom', 'Arme', false, { choices: weaponChoices })]),
      C('cartes', 'Toutes les cartes du jeu', function () {
        const n = id => `${MAP_INFO[id]?.name || id}${MAP_INFO[id]?.subtitle ? ` *(${safe(MAP_INFO[id].subtitle)})*` : ''}`;
        const e = embed('🗺️ Cartes'); e.fields = [field('Assaut (grandes cartes)', LARGE_MAPS.map(n).join('\n'), false), field('Duel (petites cartes)', SMALL_MAPS.map(n).join('\n'), false),
          field('Battle Royale', BR_MAPS.map(n).join('\n'), false), field('Mêlée et Gun Game', `Toutes les cartes classiques (${MAP_ORDER.length})`, false)];
        return reply(e);
      }),
      C('modes', 'Les modes de jeu expliqués', function () {
        const e = embed('🎮 Modes de jeu'); e.fields = Object.entries(MODES).map(([k, l]) => field(l, MODE_DESC[k] || '', false)); return reply(e, { components: [playRow()] });
      }),
      C('clan', 'Infos sur un clan (ou le top 10 des clans)', function ({ user, opts }) {
        const clans = this.ctx.clans;
        let tag = String(opts.tag || '').trim().toUpperCase();
        if (!tag) { const me = this.me(user, false); tag = me ? this.clanTag(me) || '' : ''; }
        if (!tag) { const rows = clans.rows().slice(0, 10); return reply(embed('🛡️ Top des clans', rows.length ? rows.map((r, i) => `**${i + 1}.** [${safe(r.tag)}] ${safe(r.name)} — ${fmt(r.xp)} XP · ${r.members} membres`).join('\n') : 'Aucun clan pour le moment.')); }
        const cl = Object.values(clans.clans).find(c => c.tag.toUpperCase() === tag); if (!cl) fail(`Clan [${safe(tag.slice(0, 6))}] introuvable.`);
        const v = clans.view(cl, null), on = v.members.filter(m => m.online).length;
        const e = embed(`🛡️ [${v.tag}] ${v.name}`, v.desc ? safe(v.desc) : null);
        e.fields = [field('Classement', v.rank ? `#${v.rank}` : '—'), field('XP', fmt(v.xp)), field('Victoires', `${fmt(v.wins)} / ${fmt(v.matches)}`), field('Membres', `${v.members.length}/${v.max} · ${on} en ligne`),
          field('Chef', safe(v.members.find(m => m.role === 'owner')?.name || '—')), field('XP cette semaine', fmt(v.week.xp)),
          field('Membres', v.members.slice(0, 25).map(m => `${m.online ? '🟢' : '⚫'} ${safe(m.name)}${m.role === 'owner' ? ' 👑' : m.role === 'officer' ? ' ⭐' : ''}`).join(' · '), false)];
        return reply(e);
      }, [str('tag', 'Tag du clan (ton clan si vide)', false, { max_length: 6 })]),
      C('rangs', 'Les rangs classés et l\'elo nécessaire', function () {
        return reply(embed('🏅 Rangs classés', RANKS.map(r => `**${r.name}** — à partir de ${fmt(r.min)} elo${r.reward ? ` · récompense de saison ${fmt(r.reward)} Éclats` : ''}`).join('\n')
          + '\n\nLe classement se joue en **Duel 1v1**. Ta place : **/saison**.'));
      }),
      C('quetes', 'Tes quêtes du jour et de la semaine (compte lié)', function ({ user }) {
        const u = this.me(user), q = privateProgress(u, this.A.questOverrides).quests;
        const line = x => `${x.done ? '✅' : '▫️'} ${x.label} — **${Math.min(x.p, x.goal)}/${x.goal}** · ${fmt(x.reward?.xp ?? x.reward)} XP`;
        const e = embed(`📋 Quêtes de ${u.name}`); e.fields = [field('Aujourd\'hui', q.daily.map(line).join('\n'), false), field('Cette semaine', q.weekly.map(line).join('\n'), false)];
        return reply(e, { flags: EPHEMERAL });
      }),
      C('amis', 'Tes amis connectés (compte lié)', function ({ user }) {
        const u = this.me(user), f = this.ctx.social.friendsPayload(u).friends, on = f.filter(x => x.online);
        return reply(embed(`👥 Amis de ${u.name} · ${on.length}/${f.length} en ligne`, f.length ? [...on, ...f.filter(x => !x.online).slice(0, 15)].map(x => `${x.online ? '🟢' : '⚫'} **${safe(x.name)}** — ${x.online ? x.status : 'hors ligne'}${x.clan ? ` [${safe(x.clan)}]` : ''}`).join('\n') : 'Ta liste d\'amis est vide.'), { flags: EPHEMERAL });
      }),
      C('bonus', 'Récupère ton bonus Discord du jour (compte lié)', function ({ user }) {
        const u = this.me(user), amount = this.cfg.dailyEclats;
        if (!amount) fail('Le bonus Discord est désactivé pour le moment.');
        const d = dayKey();
        if (u.discordDaily === d) fail('Tu as déjà récupéré ton bonus aujourd\'hui. Reviens demain !');
        u.discordDaily = d; u.eclats = (u.eclats || 0) + amount; this.A.save();
        this.ctx.admin.economy('earn', amount);
        const c = this.ctx.social.clientOfKey(this.A.key(u.name));
        if (c) { this.ctx.send(c.id, { type: 'chat', from: 'SYSTÈME', text: `Bonus Discord : +${amount} Éclats !`, system: true }); this.ctx.onEclats?.(c, u); }
        return reply(embed('🎁 Bonus du jour', `+**${fmt(amount)} Éclats** sur le compte **${safe(u.name)}** !\nTotal : ${fmt(u.eclats)} Éclats.`, GREEN));
      }),
      C('signaler', 'Signale un joueur à l\'équipe de modération (compte lié)', function ({ user, opts }) {
        const me = this.me(user), t = this.A.get(String(opts.joueur || '').slice(0, 16));
        if (!t) fail('Joueur introuvable.');
        if (t === me) fail('Tu ne peux pas te signaler toi-même.');
        const day = dayKey(); me.discordReports = me.discordReports?.d === day ? me.discordReports : { d: day, n: 0 };
        if (me.discordReports.n >= 5) fail('Tu as déjà envoyé 5 signalements aujourd\'hui.');
        me.discordReports.n++;
        const cat = REPORT_REASONS[opts.motif] ? opts.motif : 'other';
        this.ctx.admin.addReport({ from: me.name, fromAccount: this.A.key(me.name), target: t.name, targetAccount: this.A.key(t.name), category: cat, reason: clip(String(opts.details || '').replace(/[\u0000-\u001f]/g, ' '), 200) || 'Signalé depuis Discord', room: 'Discord' });
        return reply(embed('🛡️ Signalement envoyé', `Merci ! L'équipe va examiner le signalement contre **${safe(t.name)}** (${REPORT_REASONS[cat]}).`), { flags: EPHEMERAL });
      }, [str('joueur', 'Pseudo du joueur', true), str('motif', 'Motif', true, { choices: choices(REPORT_REASONS) }), str('details', 'Ce qui s\'est passé', false, { max_length: 200 })]),
      C('defi', 'Un défi au hasard pour ta prochaine partie', function ({ user }) {
        const pick = a => a[Math.floor(Math.random() * a.length)];
        const ag = AGENTS[pick(AGENT_ORDER.filter(id => AGENTS[id]))], w = WEAPONS[pick(WEAPON_ORDER)], m = pick(['assault', 'duel', 'ffa', 'gungame']);
        const goal = pick(['Fais 3 éliminations à la tête', 'Termine avec un K/D supérieur à 1,5', 'Fais une élimination au couteau', 'Gagne sans mourir lors d\'une manche', 'Utilise ta capacité ultime 2 fois', 'Fais 2 éliminations en moins de 5 secondes', 'Termine dans le top 3 du tableau']);
        const e = embed('🎲 Défi du jour', `<@${user.id}>, à toi de jouer !`); e.fields = [field('Mode', MODES[m]), field('Agent', ag.name), field('Arme', w.name), field('Objectif', goal, false)];
        return { ...reply(e, { components: [playRow('Relever le défi')] }), allowed_mentions: { users: [user.id] } };
      }),
      C('ping', 'Le bot répond-il ? (latence)', function ({ ix }) {
        const created = Number((BigInt(ix.id) >> 22n) + 1420070400000n), ms = Math.max(0, Date.now() - created);
        return reply(embed('🏓 Pong !', `Réponse en **${ms} ms** · serveur du jeu ${this.ctx.version} · ${this.online().length} joueur(s) en ligne`), { flags: EPHEMERAL });
      }),
      C('succes', 'Succès débloqués par un joueur', function ({ user, opts }) {
        const u = this.player(opts.joueur, user), got = new Set(u.achievements || []), have = ACHIEVEMENTS.filter(a => got.has(a.id)), left = ACHIEVEMENTS.filter(a => !got.has(a.id));
        const e = embed(`🏆 Succès de ${u.name} · ${have.length}/${ACHIEVEMENTS.length}`, `${'▰'.repeat(Math.round(have.length / ACHIEVEMENTS.length * 15))}${'▱'.repeat(15 - Math.round(have.length / ACHIEVEMENTS.length * 15))}`);
        e.fields = [field('Débloqués', have.slice(-12).reverse().map(a => `✅ **${a.label}** — ${a.desc}`).join('\n') || 'Aucun pour le moment.', false), field('À débloquer', left.slice(0, 6).map(a => `🔒 **${a.label}** — ${a.desc} (+${fmt(a.reward)} Éclats)`).join('\n') || 'Tout est débloqué, bravo !', false)];
        return reply(e);
      }, [str('joueur', 'Pseudo (toi si vide)')]),
      C('maitrise', 'Maîtrise des agents d\'un joueur (niveau 1 à 10)', function ({ user, opts }) {
        const u = this.player(opts.joueur, user), rows = Object.entries(u.agentStats || {}).filter(([id]) => AGENTS[id]).map(([id, a]) => ({ id, a, m: masteryOf(a) })).sort((x, y) => y.m.pts - x.m.pts).slice(0, 8);
        return reply(embed(`🎖️ Maîtrise des agents · ${u.name}`, rows.length ? rows.map(({ id, a, m }) => `**${AGENTS[id].name}** — niveau **${m.level}**/10 · ${fmt(a.matches)} parties, ${fmt(a.wins)} victoires, ${fmt(a.kills)} élim.${m.next ? ` · ${fmt(m.next - m.pts)} pts avant le niveau ${m.level + 1}` : ' · maîtrise maximale'}`).join('\n') : 'Aucune partie jouée avec un agent pour le moment.'));
      }, [str('joueur', 'Pseudo (toi si vide)')]),
      C('arsenal', 'Éliminations par arme d\'un joueur', function ({ user, opts }) {
        const u = this.player(opts.joueur, user), wk = Object.entries(u.weaponKills || {}).filter(([id]) => WEAPONS[id]).sort((a, b) => b[1] - a[1]), tot = wk.reduce((s, [, n]) => s + n, 0);
        return reply(embed(`🔫 Arsenal de ${u.name}`, wk.length ? wk.map(([id, n], i) => `${i === 0 ? '❤️' : '•'} **${WEAPONS[id].name}** — ${fmt(n)} élim. (${Math.round(n / Math.max(1, tot) * 100)} %)`).join('\n') : 'Aucune élimination pour le moment.'));
      }, [str('joueur', 'Pseudo (toi si vide)')]),
      C('progression', 'Niveau, XP et prochaine récompense d\'un joueur', function ({ user, opts }) {
        const u = this.player(opts.joueur, user), li = levelInfo(u.xp), pct = li.need ? Math.round(li.cur / li.need * 100) : 100;
        const nextSkin = Object.entries(LEVEL_SKINS).map(([lv, id]) => [+lv, id]).find(([lv]) => lv > li.level);
        const e = embed(`📈 Progression de ${u.name}`, `Niveau **${li.level}**${u.prestige ? ` · prestige ${u.prestige}` : ''}\n${'▰'.repeat(Math.round(pct / 100 * 15))}${'▱'.repeat(15 - Math.round(pct / 100 * 15))} ${li.need ? `${fmt(li.cur)}/${fmt(li.need)} XP (${pct} %)` : 'niveau maximum'}`);
        e.fields = [field('XP totale', fmt(u.xp)), field('XP cette semaine', fmt(u.week?.xp || 0)), field('Niveau max', `${MAX_LEVEL}${li.level >= MAX_LEVEL ? ' · prestige possible' : ''}`),
          ...(nextSkin ? [field('Prochaine récompense', `Skin « ${SKINS.find(x => x.id === nextSkin[1])?.name || nextSkin[1]} » au niveau ${nextSkin[0]}`, false)] : [])];
        return reply(e);
      }, [str('joueur', 'Pseudo (toi si vide)')]),
      C('collection', 'Tes skins par rareté et tes Éclats (compte lié)', function ({ user }) {
        const u = this.me(user), owned = new Set(u.owned || []), by = {};
        for (const sk of SKINS) if (sk.id !== 'default') { const r = rarityOf(sk); (by[r] ||= [0, 0])[1]++; if (owned.has(sk.id)) by[r][0]++; }
        const total = Object.values(by).reduce((s, x) => s + x[1], 0), mine = Object.values(by).reduce((s, x) => s + x[0], 0);
        const e = embed(`🎨 Collection de ${u.name} · ${fmt(mine)}/${fmt(total)} skins`, `💎 **${fmt(u.eclats)} Éclats**`);
        e.fields = Object.keys(RARITY).filter(r => by[r]).map(r => field(RARITY[r].name, `${fmt(by[r][0])} / ${fmt(by[r][1])}`));
        return reply(e, { flags: EPHEMERAL, components: [playRow('Voir la boutique', SITE + '/#boutique')] });
      }),
      C('saison', 'Saison classée en cours et ta place', function ({ user }) {
        const season = this.ctx.admin.state.season || { name: 'Saison 1', started: Date.now() }, me = this.me(user, false);
        const top = this.ctx.social.leaderboardRows('elo').slice(0, 5);
        const e = embed(`🗓️ ${season.name}`, `Commencée <t:${Math.floor((season.started || Date.now()) / 1000)}:R>. Le classement se joue en **Duel 1v1**.`);
        e.fields = [field('Top 5', top.length ? top.map(r => `${['🥇', '🥈', '🥉'][r.pos - 1] || `**${r.pos}.**`} ${safe(r.name)} — ${fmt(r.v)}`).join('\n') : 'Personne n\'est encore classé.', false)];
        if (me) {
          const c = this.card(me), next = RANKS.find(r => r.min > (me.elo || 0));
          e.fields.push(field('Toi', me.seasonDuels > 0 ? `**${c.rank}** · ${fmt(me.elo)} elo (record ${fmt(me.eloPeak || me.elo)}) · ${fmt(me.seasonDuels)} duels${next ? `\n${fmt(next.min - me.elo)} elo avant **${next.name}**` : ''}` : 'Pas encore classé : joue un duel classé !', false));
        }
        return reply(e);
      }),
      C('records', 'Les records et chiffres du serveur', function () {
        const st = this.ctx.admin.state.stats || {}, users = Object.values(this.A.data.users).filter(Boolean);
        const e = embed('📊 Records d\'ECLIPSE');
        e.fields = [field('Comptes créés', fmt(users.length)), field('Parties jouées', fmt(st.matches)), field('Éliminations', fmt(st.kills)), field('Tirs à la tête', fmt(st.headshots)),
          field('Record de joueurs connectés', `${fmt(st.peak)}${st.peakAt ? ` (<t:${Math.floor(st.peakAt / 1000)}:d>)` : ''}`), field('Clans', fmt(Object.keys(this.A.data.clans || {}).length)),
          field('Plus haut niveau', (() => { const b = users.reduce((m, u) => ((u.prestige || 0) * 1000 + levelInfo(u.xp).level > (m ? (m.prestige || 0) * 1000 + levelInfo(m.xp).level : -1) ? u : m), null); return b ? `${safe(b.name)} · niveau ${levelInfo(b.xp).level}${b.prestige ? ` (prestige ${b.prestige})` : ''}` : '—'; })(), false)];
        return reply(e);
      }),
      C('astuce', 'Une astuce pour mieux jouer', function ({ opts }) {
        const TIPS = ['Une glissade (sprint puis accroupi) te rend plus difficile à toucher.', 'Couteau en main : maintiens le clic droit pour charger la force, relâche pour le lancer, puis va le ramasser.', 'En Assaut, clique sur un coéquipier dans le menu d\'achat pour lui offrir une arme.', 'Clic molette : marque une position pour ton équipe.', 'Les tirs à la tête font beaucoup plus de dégâts : garde ton viseur à hauteur de tête.', 'Recharge à l\'abri, jamais en plein duel.', 'Change de position après une élimination : l\'ennemi sait où tu es.', 'Les pas s\'entendent : marche pour approcher sans bruit.', 'Tire par petites rafales à longue distance : le recul fait partir tes balles vers le haut.', 'En Battle Royale, ouvre les coffres avec F et surveille la zone violette sur la carte.'];
        const MT = { assault: 'Assaut : une manche gagnée rapporte plus de crédits. Économise si ton équipe est à court.', duel: 'Duel : chaque erreur compte, ne gaspille pas tes capacités.', ffa: 'Mêlée : bouge sans arrêt et évite les grands espaces découverts.', gungame: 'Gun Game : une élimination au couteau fait reculer ta victime d\'une arme.', br: 'Battle Royale : reste près du bord de la zone pour voir arriver les autres.' };
        const t = opts.mode && MT[opts.mode] ? MT[opts.mode] : TIPS[Math.floor(Math.random() * TIPS.length)];
        return reply(embed('💡 Astuce', t));
      }, [str('mode', 'Une astuce pour ce mode', false, { choices: choices({ assault: 'Assaut', duel: 'Duel', ffa: 'Mêlée', gungame: 'Gun Game', br: 'Battle Royale' }) })]),
      // ---------- accès à distance : réservé aux administrateurs du jeu (compte lié) ----------
      C('annonce', '[Admin] Annonce affichée à tous les joueurs connectés', function ({ user, opts }) {
        const me = this.admin(user); if (this.levelOf(me) < 2) fail('Réservé aux administrateurs.');
        const text = String(opts.texte || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300); if (!text) fail('Message vide.');
        const on = this.online(); for (const c of on) this.ctx.send(c.id, { type: 'system', kind: 'broadcast', from: me.name, text });
        this.ctx.admin.audit(me.name, 'Annonce globale (Discord)', text);
        return reply(embed('📢 Annonce envoyée', `À ${on.length} joueur(s) :\n> ${safe(text)}`), { flags: EPHEMERAL });
      }, [str('texte', 'Message (300 caractères maximum)', true, { max_length: 300 })], { default_member_permissions: '8' }),
      C('admin', '[Admin] Contrôle du serveur à distance', async function ({ user, opts, resolved }) {
        const me = this.admin(user), A = this.ctx.admin, act = opts.action;
        if (act === 'lier' || act === 'delier') {
          if (this.levelOf(me) < 3) fail('Seul le propriétaire du jeu peut lier ou délier les comptes des autres.');
          if (act === 'lier') {
            if (!opts.membre || !opts.pseudo) fail('Choisis le **membre** (avec @) et écris son **pseudo** dans le jeu.');
            const ru = resolved.users?.[opts.membre]; if (ru) this.see(ru);
            const r = await this.adminLink(opts.pseudo, opts.membre, me.name, true);
            return reply(embed('🔗 Compte lié', `<@${opts.membre}> est maintenant lié à **${safe(r.account)}**.`, GREEN), { flags: EPHEMERAL });
          }
          let name = opts.pseudo;
          if (!name && opts.membre) { const k = this.linkedKey(opts.membre); name = k && this.A.data.users[k]?.name; if (!name) fail('Ce membre n\'est lié à aucun compte.'); }
          if (!name) fail('Indique le **membre** ou le **pseudo** à délier.');
          const r = this.adminUnlink(name, me.name);
          return reply(embed('Compte délié', `**${safe(r.account)}** n'est plus lié à Discord.`), { flags: EPHEMERAL });
        }
        if (act === 'statut') {
          const all = [...this.ctx.rooms.values()], up = Math.round(process.uptime()), mem = process.memoryUsage().rss / 1048576, rep = (A.state.reports || []).filter(r => !r.resolved).length, u = A.updInfo?.() || {};
          const e = embed('🖥️ Serveur (accès à distance)'); e.fields = [field('Version', this.ctx.version), field('En ligne depuis', `${Math.floor(up / 3600)} h ${Math.floor(up % 3600 / 60)} min`), field('Mémoire', `${Math.round(mem)} Mo`),
            field('Joueurs', fmt(this.online().length)), field('Parties', fmt(all.filter(r => r.match).length)), field('Signalements en attente', fmt(rep)),
            field('Maintenance', A.state.config.maintenance ? 'activée' : 'non'), field('Mise à jour', u.pending ? 'en attente' : u.installed ? 'service prêt' : 'service non installé')];
          return reply(e, { flags: EPHEMERAL });
        }
        if (act === 'maintenance-on' || act === 'maintenance-off') {
          if (this.levelOf(me) < 2) fail('Réservé aux administrateurs.');
          const on = act === 'maintenance-on', cfg = A.state.config;
          if (!!cfg.maintenance === on) fail(`La maintenance est déjà ${on ? 'activée' : 'désactivée'}.`);
          A.recordConfig(me.name + ' (Discord)', 'maintenance', cfg.maintenance, on); cfg.maintenance = on; A.applyConfig(); A.save();
          if (on) for (const c of A.onlineClients()) if (A.levelOf(c) < 1) this.ctx.kick(c, cfg.maintenanceMsg);
          A.audit(me.name, on ? 'Maintenance activée (Discord)' : 'Maintenance désactivée (Discord)', '');
          return reply(embed(on ? '🛠️ Maintenance activée' : '✅ Maintenance terminée', on ? 'Les joueurs (hors équipe) sont déconnectés et ne peuvent plus entrer.' : 'Tout le monde peut de nouveau jouer.'), { flags: EPHEMERAL });
        }
        if (act === 'maj' || act === 'maj-forcee') {
          if (this.levelOf(me) < 2) fail('Réservé aux administrateurs.');
          const u = A.updInfo();
          if (!u.installed) fail('Le service de mise à jour à distance n\'est pas installé sur le serveur.');
          if (u.pending) fail('Une mise à jour est déjà en attente.');
          const dir = path.join(this.ctx.dataDir, 'maj'); fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(path.join(dir, 'demande'), JSON.stringify({ at: Date.now(), by: me.name + ' (Discord)', force: act === 'maj-forcee' }));
          A.audit(me.name, 'Mise à jour à distance demandée (Discord)', act === 'maj-forcee' ? 'forcée' : '');
          return reply(embed('⬇️ Mise à jour demandée', act === 'maj-forcee' ? 'Installation dans quelques secondes (les joueurs sont déconnectés un instant).' : 'Elle sera installée dès qu\'aucune partie n\'est en cours.'), { flags: EPHEMERAL });
        }
        fail('Action inconnue.');
      }, [str('action', 'Que faire ?', true, { choices: choices({ statut: 'État du serveur', lier: 'Lier un membre à un compte du jeu', delier: 'Délier un membre', 'maintenance-on': 'Activer la maintenance', 'maintenance-off': 'Terminer la maintenance', maj: 'Installer la mise à jour (après les parties)', 'maj-forcee': 'Installer la mise à jour tout de suite' }) }),
        { type: 6, name: 'membre', description: 'Membre Discord (pour lier / délier)', required: false }, str('pseudo', 'Pseudo dans le jeu (pour lier / délier)', false, { max_length: 16 })], { default_member_permissions: '8' }),
    ];
    const seen = new Set(); for (const c of list) { if (seen.has(c.def.name)) throw new Error('Commande Discord en double : ' + c.def.name); seen.add(c.def.name); }
    return list;
  }
  // l'accès à distance exige un compte lié avec un rôle de l'équipe (modérateur pour l'état, administrateur pour le reste)
  admin(user) {
    const u = this.me(user, false);
    if (!u || this.levelOf(u) < 1) fail('Réservé à l\'équipe du jeu (compte lié avec /register).');
    return u;
  }
}
