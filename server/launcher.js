// Informations sur la dernière version du launcher (page /telecharger et /api/launcher).
// Les fichiers sont compilés par GitHub Actions (.github/workflows/launcher.yml) et publiés sur GitHub Releases ;
// on lit la dernière publication (mise en cache 10 min) et le fichier d'empreintes SHA256SUMS.txt.
const REPO = process.env.LAUNCHER_REPO || 'LIPMO/eclipse';
const TTL = 10 * 60 * 1000;
let cache = { at: 0, info: null, pending: null };

const KIND = name => /Setup\.exe$/i.test(name) ? 'windows' : /Portable\.exe$/i.test(name) ? 'portable' : /\.AppImage$/i.test(name) ? 'linux' : /\.dmg$/i.test(name) ? 'mac' : null;

async function getJSON(url) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'ECLIPSE-Server', Accept: 'application/vnd.github+json' } });
    if (!r.ok) return { status: r.status, data: null };
    return { status: r.status, data: /\.(txt|sha256)$/.test(url) ? await r.text() : await r.json() };
  } finally { clearTimeout(t); }
}

async function load() {
  const rel = await getJSON(`https://api.github.com/repos/${REPO}/releases/latest`);
  if (rel.status === 404) return { available: false, reason: 'aucune version publiée', repo: REPO };
  if (!rel.data) throw new Error(`GitHub a répondu ${rel.status}`);
  const r = rel.data;
  const sums = {};
  const sumAsset = (r.assets || []).find(a => a.name === 'SHA256SUMS.txt');
  if (sumAsset) {
    try { const s = await getJSON(sumAsset.browser_download_url); for (const line of String(s.data || '').split('\n')) { const m = line.trim().match(/^([0-9a-f]{64})\s+\*?(.+)$/i); if (m) sums[m[2].trim()] = m[1].toLowerCase(); } } catch { /* empreintes indisponibles */ }
  }
  const files = (r.assets || []).filter(a => KIND(a.name)).map(a => ({ name: a.name, kind: KIND(a.name), size: a.size, url: a.browser_download_url, sha256: sums[a.name] || null, downloads: a.download_count }));
  return {
    available: files.length > 0, repo: REPO, version: String(r.tag_name || '').replace(/^launcher-v/, '').replace(/^v/, ''), tag: r.tag_name,
    published: r.published_at, page: r.html_url, files,
    // indiqué par le serveur de compilation dans les notes de version
    signedWindows: /Signature Windows \(Authenticode\)\s*:\s*oui/i.test(r.body || ''),
    attestations: `https://github.com/${REPO}/attestations`,
  };
}

function fallbackInfo(error) {
  const base = `https://github.com/${REPO}/releases/latest/download/`;
  const files = ['ECLIPSE-Launcher-Setup.exe', 'ECLIPSE-Launcher-Portable.exe', 'ECLIPSE-Launcher.AppImage'].map(name => ({ name, kind: KIND(name), size: null, url: base + name, sha256: null }));
  return { available: true, fallback: true, error, repo: REPO, version: null, published: null, page: `https://github.com/${REPO}/releases/latest`, files, signedWindows: false, attestations: `https://github.com/${REPO}/attestations` };
}
// renvoie la dernière info connue (peut être null au tout premier appel) et rafraîchit en arrière-plan si besoin
export function launcherInfo() {
  if (Date.now() - cache.at > TTL && !cache.pending) {
    cache.pending = load().then(info => { cache.info = info; cache.at = Date.now(); }).catch(e => {
      cache.at = Date.now() - TTL + 120000; // nouvel essai dans 2 min
      // GitHub injoignable ou limite atteinte : on garde la dernière info connue, sinon les liens directs (noms de fichiers fixes)
      if (!cache.info?.available) cache.info = fallbackInfo(String(e.message || e));
    }).finally(() => { cache.pending = null; });
  }
  return cache.info;
}
// attend le premier chargement (au plus quelques secondes) : utilisé par la page de téléchargement
export async function launcherInfoFresh() {
  const now = launcherInfo();
  if (now) return now;
  try { await cache.pending; } catch { /* */ }
  return cache.info;
}
export const LAUNCHER_REPO = REPO;

// ECLIPSE OS (1.84) : l'ISO publiée par .github/workflows/os.yml avec l'étiquette « os-v<version> »
const osCache = { at: 0, info: null, pending: null, version: null };
async function loadOs(version) {
  let rel = await getJSON(`https://api.github.com/repos/${REPO}/releases/tags/os-v${version}`), next = null;
  if (rel.status === 404) {
    // cette version est encore en fabrication : on propose la précédente en attendant (1.3 → 1.2 → 1.1 → 1.0 → 0.9…)
    const m = /^(\d+)\.(\d+)$/.exec(version), essais = [];
    if (m) { let [x, y] = [Number(m[1]), Number(m[2])]; while (essais.length < 6 && (x > 0 || y > 0)) { if (y > 0) y--; else { x--; y = 9; } essais.push(`${x}.${y}`); } }
    for (const v of essais) {
      const r = await getJSON(`https://api.github.com/repos/${REPO}/releases/tags/os-v${v}`);
      if (r.data && (r.data.assets || []).some(a => /\.iso$/i.test(a.name))) { rel = r; next = version; break; }
    }
    if (!next) return { available: false, version, page: `https://github.com/${REPO}/actions` };
  }
  if (!rel.data) throw new Error(`GitHub a répondu ${rel.status}`);
  version = String(rel.data.tag_name || '').replace(/^os-v/, '') || version;
  const assets = rel.data.assets || [], iso = assets.find(a => /\.iso$/i.test(a.name)), sumA = assets.find(a => /\.iso\.sha256$/i.test(a.name));
  let sha256 = null;
  if (sumA) { try { const s = await getJSON(sumA.browser_download_url); sha256 = (String(s.data || '').match(/^[0-9a-f]{64}/i) || [])[0] || null; } catch { /* empreinte indisponible */ } }
  if (!iso) return { available: false, version, page: rel.data.html_url };
  return { available: true, version, next, name: iso.name, size: iso.size, url: iso.browser_download_url, sha256, published: rel.data.published_at, page: rel.data.html_url, repo: REPO };
}
export function osInfo(version) {
  if (!version) return null;
  if (osCache.version !== version) { osCache.version = version; osCache.at = 0; osCache.info = null; }
  if (Date.now() - osCache.at > TTL && !osCache.pending) {
    osCache.pending = loadOs(version).then(i => { osCache.info = i; osCache.at = i.available && !i.next ? Date.now() : Date.now() - TTL + 120000; }) // version attendue pas encore publiée : nouvel essai dans 2 min
      .catch(() => { osCache.at = Date.now() - TTL + 120000; if (!osCache.info) osCache.info = { available: false, version, page: `https://github.com/${REPO}/releases` }; })
      .finally(() => { osCache.pending = null; });
  }
  return osCache.info;
}
export async function osInfoFresh(version) {
  const now = osInfo(version);
  if (now) return now;
  try { await osCache.pending; } catch { /* */ }
  return osCache.info;
}
