/* Költségvetés app – V1
 * Offline-first: minden adat a telefonon (IndexedDB), a Google Sheet szinkron a háttérben fut.
 */
'use strict';
const APP_VERZIO = '1.4.0';
const LAPOK = ['Szamlak', 'Kategoriak', 'Tetelek', 'Ismetlodo'];
const ALAP_ARFOLYAM = { HUF: 1, EUR: 369.6, USD: 339.3 };
const CEL_MIN = 100000, CEL_MAX = 150000;
/** Megtakarítási cél állapota: mínusz = piros, plusz de cél alatt = narancs, célban vagy felette = zöld. */
function celAllapot(v) {
  if (v < 0) return { cls: 'neg', szin: 'var(--neg)', cimke: 'Mínuszban' };
  if (v < CEL_MIN) return { cls: 'warn', szin: 'var(--warn)', cimke: 'Cél alatt' };
  return { cls: 'pos', szin: 'var(--pos)', cimke: v <= CEL_MAX ? 'Cél elérve' : 'Cél felett' };
}
const HONAP = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
const HONAP_NEV = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
const NAP_ROVID = ['v', 'h', 'k', 'sze', 'cs', 'p', 'szo'];
const NAP_NEV = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
const GYAK = { het: 'hetente', ho: 'havonta', ev: 'évente' };

// ------------------------------------------------------------------ segédfüggvények
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nbsp = ' ';
function ezres(n) { return Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, nbsp); }
function ft(n, elojel) { const s = ezres(n) + nbsp + 'Ft'; return elojel ? (n < 0 ? '−' : '+') + s : (n < 0 ? '−' + s : s); }
function szam(n, elojel) { const s = ezres(n); return elojel ? (n < 0 ? '−' : '+') + s : (n < 0 ? '−' + s : s); }
function ezer(n, elojel) { const s = ezres(Math.abs(n) / 1000) + nbsp + 'e'; return (n < 0 ? '−' : (elojel ? '+' : '')) + s; }
function penz(n, cur, elojel) {
  if (cur === 'HUF') return ft(n, elojel);
  const s = Math.abs(n).toLocaleString('hu-HU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + nbsp + (cur === 'EUR' ? '€' : '$');
  return (n < 0 ? '−' : (elojel ? '+' : '')) + s;
}
const pad = (n) => String(n).padStart(2, '0');
function maISO() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function idoMost() { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function napEltol(iso, n) { const [y, m, d] = iso.split('-').map(Number); const x = new Date(y, m - 1, d + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; }
function datumRovid(iso) { const [, m, d] = iso.split('-').map(Number); return `${HONAP[m - 1]} ${d}.`; }
function napNeve(iso) { const [y, m, d] = iso.split('-').map(Number); return NAP_NEV[new Date(y, m - 1, d).getDay()]; }
function ujId(elotag) { return elotag + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function rovidKat(nev) { return nev.replace(/^Gyerekek - /, ''); }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }
const ICON = {
  home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  minus: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
  plus: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  chart: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  down: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>',
  up: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 14l5-5 5 5"/></svg>',
  cal: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>',
  atvez: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg>',
  repeat: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg>'
};

// ------------------------------------------------------------------ helyi adatbázis (IndexedDB)
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('koltsegvetes', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        LAPOK.forEach((l) => db.createObjectStore(l, { keyPath: 'id' }));
        db.createObjectStore('meta');
        db.createObjectStore('kimeno');
      };
      r.onsuccess = () => { DB.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  all(store) {
    return new Promise((res, rej) => {
      const out = [];
      const req = DB.db.transaction(store).objectStore(store).openCursor();
      req.onsuccess = () => { const c = req.result; if (c) { out.push({ key: c.key, value: c.value }); c.continue(); } else res(out); };
      req.onerror = () => rej(req.error);
    });
  },
  putMany(store, items, keyed) {   // items: [rec] vagy keyed esetén [[key, value]]
    return new Promise((res, rej) => {
      const tx = DB.db.transaction(store, 'readwrite');
      const os = tx.objectStore(store);
      items.forEach((it) => (keyed ? os.put(it[1], it[0]) : os.put(it)));
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  },
  del(store, keys) {
    return new Promise((res, rej) => {
      const tx = DB.db.transaction(store, 'readwrite');
      keys.forEach((k) => tx.objectStore(store).delete(k));
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  },
  clear(store) {
    return new Promise((res, rej) => {
      const tx = DB.db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
};

// ------------------------------------------------------------------ állapot
const S = {
  Szamlak: new Map(), Kategoriak: new Map(), Tetelek: new Map(), Ismetlodo: new Map(),
  meta: { url: '', kulcs: '', since: 0, arfolyam: {}, tema: 'auto', utolsoSzinkron: 0, utolsoSzamla: '' },
  kimeno: new Map(),      // 'Lap|id' -> rekord
  szinkronAllapot: 'idle', // idle | fut | hiba | offline | kulcs
  szinkronHiba: '',
  cache: null             // számított adatok, minden változásnál törlődik
};

async function betolt() {
  await DB.open();
  for (const l of LAPOK) (await DB.all(l)).forEach(({ value }) => S[l].set(value.id, value));
  (await DB.all('meta')).forEach(({ key, value }) => { S.meta[key] = value; });
  (await DB.all('kimeno')).forEach(({ key, value }) => S.kimeno.set(key, value));
}
async function metaMent(kv) {
  Object.assign(S.meta, kv);
  await DB.putMany('meta', Object.entries(kv), true);
}

/** Helyi mentés: azonnal a telefonra, majd a kimenő sorba a szinkronhoz. */
async function ment(lap, rec) {
  rec.modositva = Date.now();
  S[lap].set(rec.id, rec);
  S.kimeno.set(lap + '|' + rec.id, rec);
  S.cache = null;
  await DB.putMany(lap, [rec]);
  await DB.putMany('kimeno', [[lap + '|' + rec.id, rec]], true);
  szinkronKesve();
}

// ------------------------------------------------------------------ szinkron
let szinkronTimer = null, szinkronFut = false;
function szinkronKesve(ms = 1500) { clearTimeout(szinkronTimer); szinkronTimer = setTimeout(szinkron, ms); }

async function szinkron(teljes) {
  if (szinkronFut || !S.meta.url || !S.meta.kulcs) return;
  if (!navigator.onLine) { S.szinkronAllapot = 'offline'; frissitStatusz(); return; }
  szinkronFut = true; S.szinkronAllapot = 'fut'; frissitStatusz();
  const elkuldott = [...S.kimeno.entries()].map(([k, r]) => [k, r.modositva]);
  const valtozasok = {};
  S.kimeno.forEach((rec, k) => { const lap = k.split('|')[0]; (valtozasok[lap] = valtozasok[lap] || []).push(rec); });
  try {
    const resp = await fetch(S.meta.url, {
      method: 'POST', body: JSON.stringify({ kulcs: S.meta.kulcs, since: teljes ? 0 : (S.meta.since || 0), valtozasok }), redirect: 'follow'
    });
    const v = await resp.json();
    if (!v.ok) {
      S.szinkronAllapot = v.hiba === 'kulcs' ? 'kulcs' : 'hiba';
      S.szinkronHiba = v.hiba || 'ismeretlen';
    } else {
      // elküldött tételek törlése a sorból (ha közben nem módosultak újra)
      const torlendo = elkuldott.filter(([k, m]) => S.kimeno.get(k) && S.kimeno.get(k).modositva === m).map(([k]) => k);
      torlendo.forEach((k) => S.kimeno.delete(k));
      await DB.del('kimeno', torlendo);
      let valtozott = 0;
      for (const lap of LAPOK) {
        const bejovo = (v.adatok && v.adatok[lap]) || [];
        const ment_ = [];
        bejovo.forEach((rec) => {
          if (String(rec.id).startsWith('__ures')) return;
          const fuggo = S.kimeno.get(lap + '|' + rec.id);
          if (fuggo && fuggo.modositva > rec.modositva) return;   // helyben újabb, az megy fel legközelebb
          S[lap].set(rec.id, rec);
          ment_.push(rec);
        });
        if (ment_.length) { await DB.putMany(lap, ment_); valtozott += ment_.length; }
      }
      const arf = {};
      if (v.arfolyam) Object.entries(v.arfolyam).forEach(([k, x]) => { if (x) arf[k] = x; });
      await metaMent(Object.assign({ since: v.ido, utolsoSzinkron: Date.now(), arfolyam: Object.assign({}, S.meta.arfolyam, arf) }, v.inflacio && typeof v.inflacio.atlag === 'number' ? { inflacio: v.inflacio } : {}));
      S.szinkronAllapot = 'idle'; S.szinkronHiba = '';
      if (valtozott) { S.cache = null; javaslatTerkep = null; if (!aktivSzerkesztes()) render(); }
    }
  } catch (err) {
    S.szinkronAllapot = navigator.onLine ? 'hiba' : 'offline';
    S.szinkronHiba = String(err && err.message || err);
  }
  szinkronFut = false;
  frissitStatusz();
  if (S.kimeno.size && S.szinkronAllapot === 'idle') szinkronKesve(500);
}

function statuszHtml() {
  const f = S.kimeno.size;
  const ido = S.meta.utolsoSzinkron ? new Date(S.meta.utolsoSzinkron) : null;
  const idoS = ido ? `${pad(ido.getHours())}:${pad(ido.getMinutes())}` : '–';
  let cls = '', txt;
  if (!S.meta.url || !S.meta.kulcs) { cls = 'warn'; txt = 'Nincs beállítva'; }
  else if (S.szinkronAllapot === 'fut') { cls = 'warn'; txt = 'Szinkron…'; }
  else if (S.szinkronAllapot === 'kulcs') { cls = 'err'; txt = 'Hibás kulcs'; }
  else if (S.szinkronAllapot === 'hiba') { cls = 'err'; txt = f ? `${f} vár · hiba` : 'Szinkronhiba'; }
  else if (S.szinkronAllapot === 'offline' || f) { cls = 'warn'; txt = f ? `${f} tétel vár` : 'Offline'; }
  else txt = 'Szinkron · ' + idoS;
  return `<span class="dot ${cls}"></span><span>${esc(txt)}</span>`;
}
function frissitStatusz() { document.querySelectorAll('[data-statusz]').forEach((el) => { el.innerHTML = statuszHtml(); }); }

// ------------------------------------------------------------------ számítások
const elo = (r) => r && !r.torolve;
function szamlak() { return [...S.Szamlak.values()].filter((a) => elo(a) && !a.archivalt).sort((a, b) => a.sorrend - b.sorrend); }
function arfolyam(cur) { return cur === 'HUF' ? 1 : (S.meta.arfolyam[cur] || ALAP_ARFOLYAM[cur] || 1); }
function szamlaPn(id) { const a = S.Szamlak.get(id); return a ? a.penznem : 'HUF'; }
function tetelHuf(t) { return typeof t.huf === 'number' && t.huf !== 0 ? t.huf : t.osszeg * arfolyam(szamlaPn(t.szamla)); }
function katNev(id) { const k = S.Kategoriak.get(id); return k ? k.nev : ''; }

function szamit() {
  if (S.cache) return S.cache;
  const tetelek = [...S.Tetelek.values()].filter(elo).sort((a, b) => (a.datum < b.datum ? 1 : -1));
  const egyenleg = new Map();
  S.Szamlak.forEach((a) => egyenleg.set(a.id, Number(a.kezdo) || 0));
  tetelek.forEach((t) => {
    if (t.tipus === 'ki') egyenleg.set(t.szamla, (egyenleg.get(t.szamla) || 0) - t.osszeg);
    else if (t.tipus === 'be') egyenleg.set(t.szamla, (egyenleg.get(t.szamla) || 0) + t.osszeg);
    else if (t.tipus === 'at') {
      egyenleg.set(t.szamla, (egyenleg.get(t.szamla) || 0) - t.osszeg);
      egyenleg.set(t.cel_szamla, (egyenleg.get(t.cel_szamla) || 0) + (t.cel_osszeg === '' || t.cel_osszeg == null ? t.osszeg : t.cel_osszeg));
    }
  });
  const osszesbenId = new Set(szamlak().filter((a) => a.osszesben).map((a) => a.id));
  let osszes = 0;
  osszesbenId.forEach((id) => { osszes += (egyenleg.get(id) || 0) * arfolyam(szamlaPn(id)); });
  // havi összesítők (rejtett nélkül és rejtettel)
  const havi = {}, haviR = {};
  tetelek.forEach((t) => {
    if (t.tipus === 'at') return;
    const m = t.datum.slice(0, 7), h = tetelHuf(t);
    for (const [obj, ok] of [[havi, !t.rejtett], [haviR, true]]) {
      if (!ok) continue;
      obj[m] = obj[m] || { be: 0, ki: 0 };
      obj[m][t.tipus] += h;
    }
  });
  S.cache = { tetelek, egyenleg, osszes, osszesbenId, havi, haviR };
  return S.cache;
}

/** Napi összes pénz (rejtett tételek nélkül, mai árfolyamon), a 30 napos átlag változásához. */
/** Napi összes pénz (az összesbe számító zsebek, rejtett tételek nélkül) az első tétel napjától máig. */
function napiOsszes() {
  const c = szamit();
  if (c.napi !== undefined) return c.napi;
  const delta = new Map();
  const add = (nap, v) => delta.set(nap, (delta.get(nap) || 0) + v);
  let kezdo = 0;
  c.osszesbenId.forEach((id) => { const a = S.Szamlak.get(id); kezdo += (Number(a.kezdo) || 0) * arfolyam(a.penznem); });
  c.tetelek.forEach((t) => {
    if (t.rejtett) return;
    const nap = t.datum.slice(0, 10);
    if (t.tipus === 'ki' && c.osszesbenId.has(t.szamla)) add(nap, -t.osszeg * arfolyam(szamlaPn(t.szamla)));
    if (t.tipus === 'be' && c.osszesbenId.has(t.szamla)) add(nap, t.osszeg * arfolyam(szamlaPn(t.szamla)));
    if (t.tipus === 'at') {
      if (c.osszesbenId.has(t.szamla)) add(nap, -t.osszeg * arfolyam(szamlaPn(t.szamla)));
      if (c.osszesbenId.has(t.cel_szamla)) add(nap, (t.cel_osszeg === '' || t.cel_osszeg == null ? t.osszeg : t.cel_osszeg) * arfolyam(szamlaPn(t.cel_szamla)));
    }
  });
  const napok = [...delta.keys()].sort();
  c.napi = null;
  if (!napok.length) return null;
  const ma = maISO(), sor = [];
  let e = kezdo, i = 0;
  for (let d = napok[0]; d <= ma; d = napEltol(d, 1)) {
    while (i < napok.length && napok[i] <= d) { e += delta.get(napok[i]); i++; }
    sor.push(e);
  }
  c.napi = { d0: napok[0], sor };
  return c.napi;
}
function trend() {
  const n = napiOsszes();
  if (!n || n.sor.length < 400) return null;
  const sor = n.sor;
  const atlag = (a, b) => sor.slice(a, b).reduce((x, y) => x + y, 0) / (b - a);
  const most = atlag(sor.length - 30, sor.length), egyEve = atlag(sor.length - 395, sor.length - 365);
  return { kul: most - egyEve, szaz: egyEve ? ((most - egyEve) / Math.abs(egyEve)) * 100 : 0 };
}

function honapKulcs(eltol = 0) { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth() + eltol, 1); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}`; }

/** Megtakarítási cél: az aktuális hónap a tavalyi ugyanazon hónaphoz mérve (kiadási görbe és bevétel is). */
function celElorejelzes() {
  const c = szamit();
  const most = new Date(), nap = most.getDate(), utolso = new Date(most.getFullYear(), most.getMonth() + 1, 0).getDate();
  const mk = honapKulcs(0), tk = honapKulcs(-12);
  const tavNapi = new Array(32).fill(0), aktNapi = new Array(32).fill(0);
  let bevTavaly = 0;
  c.tetelek.forEach((t) => {
    if (t.rejtett || t.tipus === 'at') return;
    const m = t.datum.slice(0, 7), d = Number(t.datum.slice(8, 10));
    if (m === tk) { if (t.tipus === 'ki') tavNapi[d] += tetelHuf(t); else bevTavaly += tetelHuf(t); }
    else if (m === mk && t.tipus === 'ki') aktNapi[d] += tetelHuf(t);
  });
  const tav = [0], akt = [0];
  for (let d = 1; d <= 31; d++) { tav[d] = tav[d - 1] + tavNapi[d]; akt[d] = akt[d - 1] + aktNapi[d]; }
  const eddig = akt[nap], tavalyNapig = tav[nap];
  const varhatoKiadas = eddig + Math.max(0, tav[31] - tavalyNapig);
  return { nap, utolso, eddig, tavalyNapig, bevTavaly, varhatoKiadas, varhato: bevTavaly - varhatoKiadas, tav, akt, tavalyCim: `${tk.slice(0, 4)}. ${HONAP_NEV[Number(tk.slice(5)) - 1]}` };
}

function topKategoriak(tipus, n) {
  const tol = napEltol(maISO(), -365), db = new Map(), mind = new Map();
  szamit().tetelek.forEach((t) => {
    if (t.tipus !== tipus || t.ismetlodo || !t.kategoria) return;
    mind.set(t.kategoria, (mind.get(t.kategoria) || 0) + 1);
    if (t.datum >= tol) db.set(t.kategoria, (db.get(t.kategoria) || 0) + 1);
  });
  const lista = [...db.entries()].sort((a, b) => b[1] - a[1] || (mind.get(b[0]) || 0) - (mind.get(a[0]) || 0)).map(([id]) => id).filter((id) => elo(S.Kategoriak.get(id)));
  if (lista.length < n) {
    [...S.Kategoriak.values()].filter((k) => elo(k) && k.tipus === tipus && k.szulo && !lista.includes(k.id))
      .sort((a, b) => a.sorrend - b.sorrend).forEach((k) => lista.push(k.id));
  }
  return lista.slice(0, n);
}

/** Megjegyzés első szava -> kategória (legalább 4 előfordulás, 75%-os többség). */
let javaslatTerkep = null;
function javaslat(megj, tipus) {
  if (!javaslatTerkep) {
    const m = new Map();
    szamit().tetelek.forEach((t) => {
      if (t.tipus === 'at' || !t.megjegyzes || !t.kategoria) return;
      const k = t.tipus + '|' + t.megjegyzes.trim().toLowerCase().split(/[ ,.;]+/)[0];
      if (k.length < 5) return;
      const x = m.get(k) || new Map();
      x.set(t.kategoria, (x.get(t.kategoria) || 0) + 1);
      m.set(k, x);
    });
    javaslatTerkep = new Map();
    m.forEach((x, k) => {
      const ossz = [...x.values()].reduce((a, b) => a + b, 0);
      const [kat, n] = [...x.entries()].sort((a, b) => b[1] - a[1])[0];
      if (ossz >= 4 && n / ossz >= 0.75) javaslatTerkep.set(k, kat);
    });
  }
  const szo = (megj || '').trim().toLowerCase().split(/[ ,.;]+/)[0];
  return szo.length >= 3 ? javaslatTerkep.get(tipus + '|' + szo) || null : null;
}

// ------------------------------------------------------------------ útvonalak
let UI = { tobbZseb: false, listaNapok: 30, riportRejtett: false, zseb: '', utvonal: '', katTipus: 'ki', katIdo: 'ho1', katNyit: new Set() };
let F = null;   // a rögzítő / szerkesztő űrlap állapota
function aktivSzerkesztes() { const h = location.hash; return h.startsWith('#/uj') || h.startsWith('#/szerk') || h.startsWith('#/ism/') || h.startsWith('#/beallitas') || h.startsWith('#/zseb') || h.startsWith('#/egyeztet/'); }
function menj(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function render() {
  const h = location.hash || '#/';
  const app = $('#app');
  if (!S.meta.url || !S.meta.kulcs) { if (!h.startsWith('#/beallitas')) { location.hash = '#/beallitas'; return; } }
  let html = '';
  if (h === '#/' || h === '') html = nezetAttekintes();
  else if (h.startsWith('#/uj')) html = nezetRogzites(null);
  else if (h.startsWith('#/szerk/')) html = nezetRogzites(decodeURIComponent(h.slice(8)));
  else if (h === '#/tetelek') html = nezetTetelek();
  else if (h === '#/riportok') html = nezetRiportok();
  else if (h === '#/beallitas') html = nezetBeallitas();
  else if (h === '#/ism') html = nezetIsmLista();
  else if (h.startsWith('#/ism/')) html = nezetIsmSzerk(decodeURIComponent(h.slice(6)));
  else if (h === '#/zsebek') html = nezetZsebLista();
  else if (h.startsWith('#/zseb/')) html = nezetZsebSzerk(decodeURIComponent(h.slice(7)));
  else if (h.startsWith('#/egyeztet/')) html = nezetEgyeztet(decodeURIComponent(h.slice(11)));
  else html = nezetAttekintes();
  const ugyanaz = UI.utvonal === h;
  const gorg = ugyanaz ? [...app.querySelectorAll('.screen,.entryMid')].map((el) => el.scrollTop) : [];
  app.innerHTML = html;
  if (h.startsWith('#/uj') || h.startsWith('#/szerk/')) rogzitesFrissit();
  if (ugyanaz) app.querySelectorAll('.screen,.entryMid').forEach((el, i) => { if (gorg[i]) el.scrollTop = gorg[i]; });
  const sor = app.querySelector('.chipsScroll'), akt = sor && sor.querySelector('.chip.on');
  if (akt) sor.scrollLeft = Math.max(0, akt.offsetLeft - sor.offsetLeft - 40);
  if (UI.atmenet) { const sc = app.querySelector('.screen'); if (sc) sc.classList.add('csuszik-' + UI.atmenet); UI.atmenet = ''; }
  UI.utvonal = h;
  frissitStatusz();
}

function tabbar(akt) {
  return `<nav class="tabbar">
    <button class="tab ${akt === 'att' ? 'on' : ''}" data-go="#/">${ICON.home}<span>Áttekintés</span></button>
    <div class="fabs"><button class="fab ki" data-uj="ki" aria-label="Új kiadás">${ICON.minus}</button><button class="fab be" data-uj="be" aria-label="Új bevétel">${ICON.plus}</button></div>
    <button class="tab ${akt === 'rip' ? 'on' : ''}" data-go="#/riportok">${ICON.chart}<span>Riportok</span></button>
  </nav>`;
}

// ------------------------------------------------------------------ Áttekintés
function nezetAttekintes() {
  const c = szamit();
  const tr = trend();
  // 7 nap
  const ma = maISO(), napok = [];
  for (let i = 6; i >= 0; i--) napok.push(napEltol(ma, -i));
  const napiKi = new Map(napok.map((d) => [d, 0]));
  c.tetelek.forEach((t) => { const d = t.datum.slice(0, 10); if (t.tipus === 'ki' && !t.rejtett && napiKi.has(d)) napiKi.set(d, napiKi.get(d) + tetelHuf(t)); });
  const max = Math.max(1, ...napiKi.values()), het = [...napiKi.values()].reduce((a, b) => a + b, 0);
  const W = 100 / 7;
  const oszlopok = napok.map((d, i) => {
    const v = napiKi.get(d), hgt = v > 0 ? Math.max(3, (v / max) * 110) : 0, ma_ = d === ma;
    const [y, m, dd] = d.split('-').map(Number), wd = NAP_ROVID[new Date(y, m - 1, dd).getDay()];
    const lbl = v >= 10000 ? Math.round(v / 1000) + nbsp + 'e' : v > 0 ? (v / 1000).toFixed(1).replace('.', ',') + nbsp + 'e' : '';
    return `<div class="b ${ma_ ? 'today' : ''}" style="left:calc(${(i + 0.5) * W}% - 14px);top:${128 - hgt}px;height:${hgt}px"></div>
      <div class="bl num" style="left:${i * W}%;width:${W}%;top:${128 - hgt - 16}px">${lbl}</div>
      <div class="dl ${ma_ ? 'today' : ''}" style="left:${i * W}%;width:${W}%">${wd}<br>${ma_ ? 'ma' : datumRovid(d)}</div>`;
  }).join('');
  // hónap
  const m0 = honapKulcs(0), m1 = honapKulcs(-1);
  const h0 = c.havi[m0] || { be: 0, ki: 0 }, h1 = c.havi[m1] || { be: 0, ki: 0 };
  const e0 = h0.be - h0.ki, e1 = h1.be - h1.ki;
  const [hy, hm] = m0.split('-').map(Number);
  // cél
  const cel = celElorejelzes();
  const v = cel.varhato, poz = (x) => Math.max(0, Math.min(100, ((x + 300000) / 600000) * 100));
  const ca = celAllapot(v), celBadge = `<span class="badge ${ca.cls}">${ca.cimke}</span>`;
  // zsebek
  const csop = [];
  szamlak().forEach((a) => {
    const e = c.egyenleg.get(a.id) || 0;
    if (a.penznem !== 'HUF' && Math.abs(e) < 0.5) return;
    let g = csop.find((x) => x.nev === a.csoport);
    if (!g) { g = { nev: a.csoport, sorok: [], ossz: 0, bent: a.osszesben }; csop.push(g); }
    g.sorok.push({ a, e });
    g.ossz += e * arfolyam(a.penznem);
  });
  const latszik = csop.filter((g) => g.bent).slice(0, 3), rejtett = csop.filter((g) => !latszik.includes(g));
  const csopHtml = (g) => `<div class="grp"><div class="grpH num"><span>${esc(g.nev)}</span><span>${g.sorok.some((s) => s.a.penznem !== 'HUF') ? '≈ ' : ''}${ft(g.ossz)}</span></div>
    ${g.sorok.map(({ a, e }) => `<div class="acctRow num" data-szamla="${esc(a.id)}" role="button" tabindex="0"><span class="acN">${esc(a.nev)}${a.osszesben ? '' : '<br><span class="sm muted">nincs az összesben</span>'}</span>
      <button class="atvBtn" data-atv="${esc(a.id)}" aria-label="Átvezetés innen: ${esc(a.nev)}">${ICON.atvez}</button><span style="text-align:right"><b>${penz(e, a.penznem)}</b>${a.penznem !== 'HUF' ? `<br><span class="sm muted">≈ ${ft(e * arfolyam(a.penznem))}</span>` : ''}</span></div>`).join('')}</div>`;
  const utolso = c.tetelek.slice(0, 5);
  return `<div class="screen">
    <div class="hdr"><h1>Áttekintés</h1><button class="pill" data-go="#/beallitas" data-statusz aria-label="Szinkron állapota és beállítások"></button></div>
    <div class="card" style="gap:4px"><div class="lbl">Összes pénz</div><div class="big num">${ft(c.osszes)}</div>
      ${tr !== null ? `<div class="sm ${tr.kul >= 0 ? 'pos' : 'neg'}" style="font-size:13px;font-weight:500">${tr.kul >= 0 ? '↑' : '↓'} ${ezer(tr.kul, true)} Ft (${tr.kul >= 0 ? '+' : '−'}${String(Math.abs(tr.szaz).toFixed(1)).replace('.', ',')}%) egy év alatt (30 napos átlag)</div>` : ''}
      ${tr !== null && inflacio() ? `<div class="sm muted" style="font-size:13px">Infláció: ${inflSzoveg(inflacio())} (${inflCimke(inflacio())})</div>` : ''}</div>
    <div class="card"><div class="rowb"><h2>Kiadások – elmúlt 7 nap</h2><span class="num neg" style="font-size:13px;font-weight:600">${ft(-het)}</span></div>
      <div class="bars" role="img" aria-label="Napi kiadások az elmúlt 7 napban"><div class="base"></div>${oszlopok}</div></div>
    <div class="card"><div class="rowb"><h2>${HONAP_NEV[hm - 1][0].toUpperCase() + HONAP_NEV[hm - 1].slice(1)} ${hy}</h2><span class="sm muted">Ft</span></div>
      <div class="grid3 num"><div><div class="sm muted">Bevétel</div><div class="v pos">${szam(h0.be, true)}</div></div>
        <div><div class="sm muted">Kiadás</div><div class="v neg">${szam(-h0.ki, true)}</div></div>
        <div class="divL"><div class="sm muted">Egyenleg</div><div class="v ${e0 >= 0 ? 'pos' : 'neg'}" style="font-weight:700">${szam(e0, true)}</div></div></div>
      <div class="sm muted num sepT">${HONAP_NEV[Number(m1.slice(5)) - 1][0].toUpperCase() + HONAP_NEV[Number(m1.slice(5)) - 1].slice(1)}: <span class="pos">${szam(h1.be, true)}</span> · <span class="neg">${szam(-h1.ki, true)}</span> · <span class="${e1 >= 0 ? 'pos' : 'neg'}" style="font-weight:600">${szam(e1, true)}</span></div></div>
    <div class="card"><div class="row"><h2>Megtakarítási cél</h2>${celBadge}</div>
      <div class="rowb" style="justify-content:flex-start;gap:8px"><span class="num ${ca.cls}" style="font-size:28px;font-weight:700">${ezer(v, true)} Ft</span><span class="sm muted" style="font-size:13px">várható hó végén</span></div>
      <div class="scale"><div class="band" style="left:${poz(CEL_MIN)}%;width:${poz(CEL_MAX) - poz(CEL_MIN)}%"></div><div class="zero" style="left:50%"></div>
        <div class="mk" style="left:${poz(v)}%;background:${ca.szin}"></div></div>
      <div class="scaleL num"><span style="left:0">−300 e</span><span style="left:50%;transform:translateX(-50%)">0</span><span class="pos" style="left:${(poz(CEL_MIN) + poz(CEL_MAX)) / 2}%;transform:translateX(-50%);font-weight:600">cél: +100–150 e</span><span style="right:0">+300 e</span></div>
      <div style="font-size:13px;line-height:1.45;color:var(--text2)">${datumRovid(maISO())[0].toUpperCase() + datumRovid(maISO()).slice(1, -1)}-ig ${ezer(cel.eddig)} Ft ment el. Tavaly ilyenkor (${cel.tavalyCim}) ${ezer(cel.tavalyNapig)} Ft-nál tartott a költés.</div></div>
    <div class="card" style="gap:14px"><h2>Zsebek</h2>
      ${latszik.map(csopHtml).join('')}
      ${UI.tobbZseb ? rejtett.map(csopHtml).join('') : ''}
      ${rejtett.length ? `<button class="more" data-act="tobbZseb">${UI.tobbZseb ? 'Kevesebb ' + ICON.up : `További zsebek (${rejtett.length}) ` + ICON.down}</button>` : ''}</div>
    <div class="card"><h2>Utolsó 5 tétel</h2>${utolso.map(sorHtml).join('') || '<div class="empty">Még nincs tétel.</div>'}
      <button class="more" data-go="#/tetelek">Összes tétel (elmúlt 30 nap) →</button></div>
  </div>${tabbar('att')}`;
}

function sorHtml(t, zsebId) {
  const ido = t.datum.slice(11, 16), nap = t.datum.slice(0, 10), ma = maISO();
  const mikor = nap === ma ? 'ma ' + ido : nap === napEltol(ma, -1) ? 'tegnap ' + ido : datumRovid(nap) + ' ' + ido;
  let cim, al, osszeg, cls;
  if (t.tipus === 'at') {
    const a = S.Szamlak.get(t.szamla), b = S.Szamlak.get(t.cel_szamla);
    cim = 'Átvezetés'; al = `${a ? a.nev : '?'} → ${b ? b.nev : '?'} · ${mikor}`; cls = 'acc';
    if (zsebId && t.cel_szamla === zsebId) osszeg = penz(t.cel_osszeg === '' ? t.osszeg : t.cel_osszeg, szamlaPn(t.cel_szamla), true);
    else if (zsebId) osszeg = penz(-t.osszeg, szamlaPn(t.szamla), true);
    else osszeg = penz(t.osszeg, szamlaPn(t.szamla));
  } else {
    const a = S.Szamlak.get(t.szamla);
    cim = katNev(t.kategoria) || '(nincs kategória)'; al = `${a ? a.nev : '?'} · ${mikor}`;
    osszeg = penz(t.tipus === 'ki' ? -t.osszeg : t.osszeg, szamlaPn(t.szamla), true); cls = t.tipus === 'ki' ? 'neg' : 'pos';
  }
  return `<button class="txRow" data-go="#/szerk/${encodeURIComponent(t.id)}"><span class="l"><span class="t">${esc(cim)}${t.megjegyzes ? `<span> · ${esc(t.megjegyzes)}</span>` : ''}${t.rejtett ? '<span> · rejtett</span>' : ''}</span><span class="s">${esc(al)}${t.ismetlodo ? ' · ismétlődő' : ''}</span></span><span class="a num ${cls}">${osszeg}</span></button>`;
}

// ------------------------------------------------------------------ Tételek (gördülő 30 nap)
function nezetTetelek() {
  const c = szamit(), tol = napEltol(maISO(), -(UI.listaNapok - 1));
  const zseb = UI.zseb && S.Szamlak.get(UI.zseb) ? S.Szamlak.get(UI.zseb) : null;
  const lista = c.tetelek.filter((t) => t.datum.slice(0, 10) >= tol && (!zseb || t.szamla === zseb.id || t.cel_szamla === zseb.id));
  let be = 0, ki = 0;
  const napok = new Map();
  lista.forEach((t) => {
    const d = t.datum.slice(0, 10);
    if (!napok.has(d)) napok.set(d, []);
    napok.get(d).push(t);
    if (zseb) {   // zsebre szűrve: minden pénzmozgás a zseb szemszögéből, a zseb pénznemében
      if (t.tipus === 'be') be += t.osszeg;
      else if (t.tipus === 'ki') ki += t.osszeg;
      else if (t.cel_szamla === zseb.id) be += (t.cel_osszeg === '' ? t.osszeg : t.cel_osszeg);
      else ki += t.osszeg;
    } else {
      if (!t.rejtett && t.tipus === 'be') be += tetelHuf(t);
      if (!t.rejtett && t.tipus === 'ki') ki += tetelHuf(t);
    }
  });
  const fmt = (n) => (zseb && zseb.penznem !== 'HUF' ? penz(n, zseb.penznem, true) : szam(n, true));
  const cimkek = zseb ? ['Befolyt', 'Kifolyt', 'Változás'] : ['Bevétel', 'Kiadás', 'Egyenleg'];
  const ma = maISO();
  const kartyak = [...napok.entries()].map(([d, ts]) => {
    const napiKi = ts.filter((t) => t.tipus === 'ki').reduce((s, t) => s + tetelHuf(t), 0);
    const cim = (d === ma ? 'Ma · ' : d === napEltol(ma, -1) ? 'Tegnap · ' : '') + datumRovid(d) + ', ' + napNeve(d);
    return `<div class="card" style="padding:12px 16px"><div class="rowb sm muted num" style="font-weight:600"><span>${esc(cim)}</span><span>${napiKi ? ft(-napiKi) : ''}</span></div>${ts.map((t) => sorHtml(t, zseb ? zseb.id : '')).join('')}</div>`;
  }).join('');
  return `<div class="screen">
    <div class="navbar"><button class="linkbtn l" data-go="#/">${ICON.back}Áttekintés</button><span></span><span class="r pill" data-statusz></span></div>
    <div class="hdr" style="padding-top:0"><h1>Tételek</h1></div>
    <div class="sm muted" style="font-size:13px;margin:-4px 4px 10px">Elmúlt ${UI.listaNapok} nap · ${datumRovid(tol)} – ${datumRovid(ma)} · ${lista.length} tétel</div>
    <div class="chipsScroll" role="group" aria-label="Szűrés zseb szerint">
      <button class="chip ${zseb ? '' : 'on'}" data-zseb="">Mind</button>
      ${szamlak().map((a) => `<button class="chip ${zseb && zseb.id === a.id ? 'on' : ''}" data-zseb="${esc(a.id)}">${esc(a.nev)}</button>`).join('')}
    </div>
    <div class="card">${zseb ? `<div class="rowb sm"><span class="muted">${esc(zseb.nev)} egyenlege most</span><b class="num">${penz(c.egyenleg.get(zseb.id) || 0, zseb.penznem)}</b></div>` : ''}<div class="grid3 num"><div><div class="xs muted">${cimkek[0]}</div><div style="font-weight:600" class="pos">${fmt(be)}</div></div>
      <div><div class="xs muted">${cimkek[1]}</div><div style="font-weight:600" class="neg">${fmt(-ki)}</div></div>
      <div><div class="xs muted">${cimkek[2]}</div><div style="font-weight:700" class="${be - ki >= 0 ? 'pos' : 'neg'}">${fmt(be - ki)}</div></div></div>
      ${zseb ? '<div class="xs muted">Az átvezetésekkel együtt, a zseb szemszögéből.</div>' : ''}</div>
    ${kartyak || `<div class="empty">${zseb ? 'Ebben a zsebben nincs tétel ebben az időszakban.' : 'Nincs tétel ebben az időszakban.'}</div>`}
    <button class="secondary" data-act="tobbNap">Korábbi 30 nap betöltése</button>
  </div>${tabbar('')}`;
}

// ------------------------------------------------------------------ Riportok (V1: havi táblázat)
// ------------------------------------------------------------------ grafikon segédek
const HO3 = ['jan', 'feb', 'márc', 'ápr', 'máj', 'jún', 'júl', 'aug', 'szept', 'okt', 'nov', 'dec'];
function grafSzel() { return Math.max(250, Math.min(window.innerWidth || 390, 600) - 66); }
function lepes(tartomany, db) {
  const nyers = tartomany / Math.max(1, db), p = Math.pow(10, Math.floor(Math.log10(nyers || 1))), r = nyers / p;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p;
}
function rovidOsszeg(v) {
  const a = Math.abs(v), s = v < 0 ? '−' : '';
  if (a >= 1e6) return s + (a / 1e6).toFixed(a % 1e6 === 0 ? 0 : 1).replace('.', ',') + ' M';
  if (a >= 1000) return s + Math.round(a / 1000) + ' e';
  return s + Math.round(a);
}
function utvonal(pontok) { return pontok.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' '); }
function racsFelirat(min, max, yf) {
  const st = lepes(max - min, 3), out = [];
  for (let v = Math.ceil(min / st) * st; v <= max; v += st) if (Math.abs(v) >= st / 1000) out.push(`<text x="0" y="${(yf(v) - 3).toFixed(1)}">${rovidOsszeg(v)}</text>`);
  return out.join('');
}
function racs(min, max, W, yf) {
  const st = lepes(max - min, 3), out = [];
  for (let v = Math.ceil(min / st) * st; v <= max; v += st) {
    if (Math.abs(v) < st / 1000) continue;
    const y = yf(v);
    out.push(`<line x1="0" y1="${y.toFixed(1)}" x2="${W}" y2="${y.toFixed(1)}" class="gl"/><text x="0" y="${(y - 3).toFixed(1)}">${rovidOsszeg(v)}</text>`);
  }
  return out.join('');
}

/** Megtakarítási cél grafikon: halmozott havi kiadás a tavalyi ugyanazon hónap görbéjével. */
function riportCel(W) {
  const cel = celElorejelzes(), { nap, utolso, tav, akt } = cel, m0 = new Date().getMonth();
  const varh = (d) => akt[nap] + Math.max(0, tav[d] - tav[nap]);
  const H = 140, max = Math.max(1, tav[utolso], varh(utolso), akt[nap]) * 1.08;
  const x = (d) => ((d - 1) / Math.max(1, utolso - 1)) * W, yf = (v) => H - (v / max) * (H - 8);
  const pAtl = [], pAkt = [], pVarh = [];
  for (let d = 1; d <= utolso; d++) { pAtl.push([x(d), yf(tav[d])]); if (d <= nap) pAkt.push([x(d), yf(akt[d])]); if (d >= nap) pVarh.push([x(d), yf(varh(d))]); }
  const v = cel.varhato;
  const ca = celAllapot(v), badge = `<span class="badge ${ca.cls}">${ca.cimke}</span>`;
  const hNev = HONAP_NEV[m0];
  return `<div class="card"><div class="row"><h2>Megtakarítási cél – ${hNev}</h2>${badge}</div>
    <div class="rowb" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><span class="num ${ca.cls}" style="font-size:26px;font-weight:700">${ezer(v, true)} Ft</span><span class="sm muted">várható hó végén · cél: <b class="pos">+100–150 e</b></span></div>
    <svg class="cx" width="${W}" height="${H + 22}" viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="Halmozott havi kiadás a tavalyi ugyanazon hónaphoz képest">
      ${racs(0, max, W, yf)}<line x1="0" y1="${H}" x2="${W}" y2="${H}" class="ax"/>
      <path d="${utvonal(pAtl)}" class="ln-atl"/>
      ${pVarh.length > 1 ? `<path d="${utvonal(pVarh)}" class="ln-varh"/>` : ''}
      <path d="${utvonal(pAkt)}" class="ln-fo"/>
      <circle cx="${x(nap).toFixed(1)}" cy="${yf(tav[nap]).toFixed(1)}" r="3.5" class="pt-atl"/><circle cx="${x(nap).toFixed(1)}" cy="${yf(akt[nap]).toFixed(1)}" r="4.5" class="pt-fo"/>
      <text x="0" y="${H + 16}">1.</text><text x="${x(10).toFixed(1)}" y="${H + 16}" text-anchor="middle">10.</text><text x="${x(20).toFixed(1)}" y="${H + 16}" text-anchor="middle">20.</text><text x="${W}" y="${H + 16}" text-anchor="end">${utolso}.</text>
    </svg>
    <div class="legend"><span><i class="lg-fo"></i>${hNev} eddig</span><span><i class="lg-varh"></i>várható</span><span><i class="lg-atl"></i>${cel.tavalyCim}</span></div>
    <div style="font-size:13px;line-height:1.45;color:var(--text2)">${datumRovid(maISO())[0].toUpperCase() + datumRovid(maISO()).slice(1, -1)}-ig ${ezer(cel.eddig)} Ft ment el, tavaly ilyenkor ${ezer(cel.tavalyNapig)} Ft. Várható bevétel: ${ezer(cel.bevTavaly)} Ft (${cel.tavalyCim}), várható kiadás: ${ezer(cel.varhatoKiadas)} Ft.</div></div>`;
}

/** Összes pénz az elmúlt 12 hónapban: napi érték és 30 napos átlag. */
function riportOsszes(W) {
  const n = napiOsszes();
  if (!n || n.sor.length < 60) return '';
  const sor = n.sor, L = Math.min(366, sor.length), kezd = sor.length - L;
  const atl = [];
  for (let i = kezd; i < sor.length; i++) { const a = Math.max(0, i - 29); let s = 0; for (let j = a; j <= i; j++) s += sor[j]; atl.push(s / (i - a + 1)); }
  const napi = sor.slice(kezd);
  let min = Math.min(...napi, ...atl), max = Math.max(...napi, ...atl);
  const tav = Math.max(1, max - min); min -= tav * 0.06; max += tav * 0.06;
  const H = 140, x = (i) => (i / Math.max(1, L - 1)) * W, yf = (v) => H - ((v - min) / (max - min)) * (H - 8);
  const d0 = napEltol(maISO(), -(L - 1));
  const jelek = [];
  let db = 0;
  for (let i = L - 1; i >= 0; i--) {
    const d = napEltol(d0, i);
    if (d.slice(8) === '01') { const xx = x(i).toFixed(1); jelek.push(`<line x1="${xx}" y1="${H}" x2="${xx}" y2="${H + 4}" class="ax"/>${db % 2 === 0 && i > 8 && i < L - 8 ? `<text x="${xx}" y="${H + 16}" text-anchor="middle">${HO3[Number(d.slice(5, 7)) - 1]}</text>` : ''}`); db++; }
  }
  const eleje = atl[0], vege = atl[atl.length - 1], kul = vege - eleje;
  return `<div class="card"><h2>Összes pénz – elmúlt 12 hónap</h2>
    <div class="num" style="font-size:13px;color:var(--text2)">30 napos átlag: ${ezres(eleje)} → ${ezres(vege)} Ft <b class="${kul >= 0 ? 'pos' : 'neg'}">(${ezer(kul, true)})</b></div>
    <svg class="cx" width="${W}" height="${H + 22}" viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="Napi összes pénz és 30 napos átlag az elmúlt 12 hónapban">
      ${racs(min, max, W, yf)}<line x1="0" y1="${H}" x2="${W}" y2="${H}" class="ax"/>${jelek.join('')}
      <path d="${utvonal(napi.map((v, i) => [x(i), yf(v)]))}" class="ln-vek"/>
      <path d="${utvonal(atl.map((v, i) => [x(i), yf(v)]))}" class="ln-fo"/>
      ${racsFelirat(min, max, yf)}
    </svg>
    <div class="legend"><span><i class="lg-vek"></i>napi egyenleg</span><span><i class="lg-fo"></i>30 napos átlag</span></div>
    <div class="sm muted">Az Összes pénzbe számító zsebek, a rejtett tételek nélkül (pl. autóeladás és -vétel).</div></div>`;
}

/** Havi egyenleg oszlopdiagram a célsávval. */
function riportOszlopok(W, ertekek) {
  const H = 150, maxP = Math.max(CEL_MAX * 1.15, ...ertekek.map((r) => r.v)), minN = Math.min(0, ...ertekek.map((r) => r.v));
  const yf = (v) => 8 + ((maxP - v) / (maxP - minN)) * (H - 16), nul = yf(0), slot = W / ertekek.length, bw = Math.min(26, slot * 0.62);
  const oszl = ertekek.map((r, i) => {
    const y = yf(Math.max(0, r.v)), h = Math.max(2, Math.abs(yf(r.v) - nul)), cx = slot * i + slot / 2;
    return `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(r.v >= 0 ? y : nul).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" class="${r.v >= 0 ? 'b-pos' : 'b-neg'}" ${r.folyamatban ? 'opacity="0.55"' : ''}/>
      <text x="${cx.toFixed(1)}" y="${H + 14}" text-anchor="middle">${r.cimke}</text>`;
  }).join('');
  return `<svg class="cx" width="${W}" height="${H + 20}" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="Havi egyenleg oszlopdiagram a 100–150 ezres célsávval">
    <rect x="0" y="${yf(CEL_MAX).toFixed(1)}" width="${W}" height="${(yf(CEL_MIN) - yf(CEL_MAX)).toFixed(1)}" class="band"/>
    <text x="${W}" y="${(yf(CEL_MAX) - 4).toFixed(1)}" text-anchor="end" class="bandL">cél 100–150 e</text>
    <line x1="0" y1="${nul.toFixed(1)}" x2="${W}" y2="${nul.toFixed(1)}" class="nul"/>${oszl}</svg>`;
}

/** Kategóriánkénti bontás. */
function riportKategoriak() {
  const c = szamit(), tipus = UI.katTipus, ido = UI.katIdo;
  const honapok = ido === 'ho0' ? [honapKulcs(0)] : ido === 'ho1' ? [honapKulcs(-1)] : Array.from({ length: 12 }, (_, i) => honapKulcs(-1 - i));
  const oszto = ido === 'ev' ? 12 : 1;
  const csop = new Map();
  let ossz = 0;
  c.tetelek.forEach((t) => {
    if (t.tipus !== tipus || (t.rejtett && !UI.riportRejtett) || !honapok.includes(t.datum.slice(0, 7))) return;
    const k = S.Kategoriak.get(t.kategoria), pid = k ? (k.szulo || k.id) : '_', kid = k ? k.id : '_';
    if (!csop.has(pid)) csop.set(pid, { id: pid, nev: pid === '_' ? 'Kategória nélkül' : katNev(pid), ossz: 0, al: new Map() });
    const g = csop.get(pid), h = tetelHuf(t);
    g.ossz += h; g.al.set(kid, (g.al.get(kid) || 0) + h); ossz += h;
  });
  const lista = [...csop.values()].sort((a, b) => b.ossz - a.ossz), max = Math.max(1, ...lista.map((g) => g.ossz));
  const sor = (g) => {
    const nyitva = UI.katNyit.has(g.id), al = [...g.al.entries()].sort((a, b) => b[1] - a[1]);
    return `<button class="katRow" data-katp="${esc(g.id)}" aria-expanded="${nyitva}"><span class="katT"><span>${esc(g.nev)}</span><span class="num"><b>${ezres(g.ossz / oszto)}</b> <span class="muted">${Math.round((g.ossz / Math.max(1, ossz)) * 100)}%</span></span></span>
      <span class="katBar"><span class="${tipus === 'ki' ? 'b-neg' : 'b-pos'}" style="width:${((g.ossz / max) * 100).toFixed(1)}%"></span></span></button>
      ${nyitva && al.length > 1 ? `<div class="katAl">${al.map(([kid, v]) => `<div class="rowb num"><span>${esc(kid === '_' ? '–' : rovidKat(katNev(kid)))}</span><span>${ezres(v / oszto)}</span></div>`).join('')}</div>` : ''}`;
  };
  return `<div class="card"><h2>Kategóriák</h2>
    <div class="seg" style="grid-template-columns:repeat(2,minmax(0,1fr))">${[['ki', 'Kiadás'], ['be', 'Bevétel']].map(([k, l]) => `<button data-act="katTipus" data-v="${k}" class="${tipus === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="chips">${[['ho0', 'Ez a hó'], ['ho1', 'Előző hó'], ['ev', '12 havi átlag']].map(([k, l]) => `<button class="chip ${ido === k ? 'on' : ''}" data-act="katIdo" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="rowb num" style="font-size:14px"><span class="muted">${ido === 'ev' ? 'Havonta átlagosan' : 'Összesen'}</span><b class="${tipus === 'ki' ? 'neg' : 'pos'}">${ft(ossz / oszto)}</b></div>
    ${lista.map(sor).join('') || '<div class="empty">Nincs tétel ebben az időszakban.</div>'}
    <div class="sm muted">Koppints egy kategóriára a bontásért. ${ido === 'ev' ? `Az előző 12 teljes hónap (${HO3[Number(honapok[11].slice(5)) - 1]}–${HO3[Number(honapok[0].slice(5)) - 1]}) havi átlaga. ` : ''}A rejtett tételek a „Rejtettekkel” kapcsoló szerint számítanak.</div></div>`;
}

/** Infláció (KSH) a szinkron válaszából: { ev, atlag, utolsoHo, utolso, honapok }. */
function inflacio() { const i = S.meta.inflacio; return i && typeof i.atlag === 'number' ? i : null; }
function inflSzoveg(i) { return `${String(i.atlag.toFixed(1)).replace('.', ',')}%`; }
function inflCimke(i) { return `${i.ev}. ${i.honapok > 1 ? `jan–${HO3[i.honapok - 1]}` : 'jan'} átlag, KSH`; }

/** Fizetés-riport közös része: naptári év havonta a tavalyival, időarányos (YTD) összevetés.
 *  sorok: tétel → { f: fizetés, j: jatt } vagy null; opciók: cim, jatt (van-e jatt), tablazat. */
function riportFizetes(W, { cim, valogat, jattal, tablazat, aria }) {
  const c = szamit(), ma = new Date(), ev = ma.getFullYear(), nap = ma.getDate(), ho = ma.getMonth() + 1;
  const mmnn = maISO().slice(5), adat = {};
  let ytd = 0, lytd = 0;
  c.tetelek.forEach((t) => {
    if (t.tipus !== 'be') return;
    const v = valogat(t);
    if (!v) return;
    const y = Number(t.datum.slice(0, 4));
    if (y !== ev && y !== ev - 1) return;
    const m = t.datum.slice(0, 7), h = tetelHuf(t);
    adat[m] = adat[m] || { f: 0, j: 0, fN: 0, jN: 0 };
    adat[m][v] += h;
    if (t.datum.slice(5, 10) <= mmnn) { adat[m][v + 'N'] += h; if (y === ev) ytd += h; else lytd += h; }
  });
  const honapok = [];
  for (let m = 1; m <= 12; m++) {
    const k = `${ev}-${pad(m)}`, lk = `${ev - 1}-${pad(m)}`, a = adat[k] || { f: 0, j: 0 }, b = adat[lk] || { f: 0, j: 0, fN: 0, jN: 0 };
    const folyamatban = m === ho, jovo = m > ho;
    honapok.push({ m, f: jovo ? 0 : a.f, j: jovo ? 0 : a.j, lf: folyamatban ? b.fN : b.f, lj: folyamatban ? b.jN : b.j, lfTeljes: b.f, ljTeljes: b.j, folyamatban, jovo });
  }
  // grafikon: hónaponként tavalyi és idei oszlop (a jövőbeli hónapoknál a teljes tavalyi)
  const H = 150, max = Math.max(1, ...honapok.map((h) => Math.max(h.f + h.j, h.lfTeljes + h.ljTeljes))) * 1.08;
  const yf = (v) => H - (v / max) * (H - 6), slot = W / 12, bw = Math.min(12, (slot - 6) / 2);
  const oszlop = (x, f, j, cf, cj, op) => {
    if (f + j <= 0) return '';
    const yF = yf(f), yJ = yf(f + j);
    return `<rect x="${x.toFixed(1)}" y="${yF.toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - yF).toFixed(1)}" class="${cf}" ${op}/>` +
      (j > 0 ? `<rect x="${x.toFixed(1)}" y="${yJ.toFixed(1)}" width="${bw.toFixed(1)}" height="${(yF - yJ).toFixed(1)}" class="${cj}" ${op}/>` : '');
  };
  const oszlopok = honapok.map((h, i) => {
    const cx = slot * i + slot / 2;
    return oszlop(cx - bw - 1, h.lfTeljes, h.ljTeljes, 'a-lf', 'a-lj', '') + oszlop(cx + 1, h.f, h.j, 'a-f', 'a-j', h.folyamatban ? 'opacity="0.6"' : '') +
      `<text x="${cx.toFixed(1)}" y="${H + 14}" text-anchor="middle">${HO3[i].slice(0, 3)}</text>`;
  }).join('');
  const st = lepes(max, 3);
  let racsV = '', feliratV = '';
  for (let v = st; v < max; v += st) { racsV += `<line x1="0" y1="${yf(v).toFixed(1)}" x2="${W}" y2="${yf(v).toFixed(1)}" class="gl"/>`; feliratV += `<text x="0" y="${(yf(v) - 3).toFixed(1)}">${rovidOsszeg(v)}</text>`; }
  // időarányos összevetés és infláció
  const kul = ytd - lytd, szaz = lytd ? (kul / lytd) * 100 : null, infl = inflacio();
  const pct = (x) => { const r = Math.round(x * 10) / 10; return `${r > 0 ? '+' : r < 0 ? '−' : ''}${String(Math.abs(r).toFixed(1)).replace('.', ',')}%`; };
  const real = szaz !== null && infl ? ((1 + szaz / 100) / (1 + infl.atlag / 100) - 1) * 100 : null;
  const fej = `<div class="ytd">
      <div class="rowb num"><span class="muted">Idén jan. 1–${datumRovid(maISO())}</span><b>${ezer(ytd)} Ft</b></div>
      <div class="rowb num"><span class="muted">Tavaly ugyaneddig</span><span>${ezer(lytd)} Ft</span></div>
      <div class="rowb num" style="font-size:20px;font-weight:700"><span style="font-size:15px;font-weight:600">Változás</span><span class="${kul >= 0 ? 'pos' : 'neg'}">${szaz !== null ? pct(szaz) : '–'} <span style="font-size:14px;font-weight:600">(${ezer(kul, true)} Ft)</span></span></div>
      ${infl ? `<div class="rowb num"><span class="muted">Infláció (${inflCimke(infl)})</span><span>${inflSzoveg(infl)}</span></div>` : ''}
      ${real !== null ? `<div class="rowb num"><span class="muted">Valódi (inflációval csökkentett) változás</span><b class="${Math.round(real * 10) / 10 >= 0 ? 'pos' : 'neg'}">${pct(real)}</b></div>` : ''}
    </div>`;
  let tabla = '';
  if (tablazat) {
    let sf = 0, sj = 0, slf = 0, slj = 0;
    const sorok = honapok.filter((h) => !h.jovo).map((h) => {
      sf += h.f; sj += h.j; slf += h.lf; slj += h.lj;
      const e = h.f + h.j, l = h.lf + h.lj;
      return `<tr><th scope="row" style="font-weight:500">${HONAP[h.m - 1]}${h.folyamatban ? '*' : ''}</th><td>${szam(h.f)}</td><td>${szam(h.j)}</td><td class="${e >= l ? 'pos' : 'neg'}" style="font-weight:600">${szam(e)}</td><td class="muted">${szam(l)}</td></tr>`;
    }).join('');
    tabla = `<div class="tblWrap"><table class="tbl num"><thead><tr><th scope="col" style="width:20%">Hónap</th><th scope="col" style="width:20%">Fizetés</th><th scope="col" style="width:20%">Jatt</th><th scope="col" style="width:20%">Együtt</th><th scope="col" style="width:20%">Tavaly</th></tr></thead>
      <tbody>${sorok}</tbody>
      <tfoot><tr><td>Össz.</td><td>${ezer(sf)}</td><td>${ezer(sj)}</td><td class="${sf + sj >= slf + slj ? 'pos' : 'neg'}">${ezer(sf + sj)}</td><td class="muted">${ezer(slf + slj)}</td></tr>
      <tr class="ly"><td>Tavaly</td><td>${ezer(slf)}</td><td>${ezer(slj)}</td><td>${ezer(slf + slj)}</td><td></td></tr></tfoot></table></div>`;
  }
  return `<div class="card"><h2>${cim}</h2>${fej}
    <svg class="cx" width="${W}" height="${H + 20}" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="${aria}">
      ${racsV}<line x1="0" y1="${H}" x2="${W}" y2="${H}" class="ax"/>${oszlopok}${feliratV}</svg>
    <div class="legend">${jattal ? '<span><i class="lg-af"></i>fizetés</span><span><i class="lg-aj"></i>jatt</span>' : `<span><i class="lg-af"></i>${ev}</span>`}<span><i class="lg-al"></i>${ev - 1} (bal oldali oszlop)</span></div>
    ${tabla}
    <div class="sm muted">${tablazat ? 'Az „Együtt” zöld, ha több, mint tavaly ugyanebben a hónapban, piros, ha kevesebb. ' : ''}Időarányos összevetés: idén és tavaly is január 1-jétől ${datumRovid(maISO())}-ig. A folyamatban lévő hónap halványabb${tablazat ? ', a táblázatban tavaly ugyanazon napjáig mérve' : ''}.</div></div>`;
}

function katIdNev(nev) { const k = [...S.Kategoriak.values()].find((x) => elo(x) && x.tipus === 'be' && x.nev === nev && x.szulo); return k ? k.id : null; }
/** Roli fizetése: a Fizetés kategória Roli csoportú zsebbe érkezett tételei (bónusszal, célprémiummal). */
function riportRoli(W) {
  const fizId = katIdNev('Fizetés');
  if (!fizId) return '';
  return riportFizetes(W, { cim: 'Roli fizetése', jattal: false, tablazat: false, aria: 'Roli havi fizetése idén és tavaly',
    valogat: (t) => (t.kategoria === fizId && (S.Szamlak.get(t.szamla) || {}).csoport === 'Roli' ? 'f' : null) });
}
/** Anita bevételei: fizetés (a Fizetés kategória, ha nem Roli zsebébe érkezett) és jatt (a Jatt kategória minden tétele). */
function riportAnita(W) {
  const fizId = katIdNev('Fizetés'), jattId = katIdNev('Jatt');
  if (!fizId && !jattId) return '';
  return riportFizetes(W, { cim: 'Anita bevételei', jattal: true, tablazat: true, aria: 'Anita havi fizetése és jattja idén és tavaly',
    valogat: (t) => (t.kategoria === jattId ? 'j' : t.kategoria === fizId && (S.Szamlak.get(t.szamla) || {}).csoport !== 'Roli' ? 'f' : null) });
}

function nezetRiportok() {
  const c = szamit(), forras = UI.riportRejtett ? c.haviR : c.havi, W = grafSzel();
  const sorok = [], ertekek = [];
  let tb = 0, tk = 0;
  for (let i = 12; i >= 0; i--) {
    const m = honapKulcs(-i), h = forras[m] || { be: 0, ki: 0 };
    tb += h.be; tk += h.ki;
    const [y, mm] = m.split('-').map(Number);
    ertekek.push({ v: h.be - h.ki, cimke: HO3[mm - 1].slice(0, 3), folyamatban: i === 0 });
    sorok.push(`<tr><th scope="row" style="font-weight:500">${y !== new Date().getFullYear() ? String(y).slice(2) + '. ' : ''}${HONAP[mm - 1]}${i === 0 ? '*' : ''}</th><td class="pos">${szam(h.be)}</td><td class="neg">${szam(h.ki)}</td><td class="${h.be - h.ki >= 0 ? 'pos' : 'neg'}" style="font-weight:600">${szam(h.be - h.ki, true)}</td></tr>`);
  }
  // tavaly ugyaneddig: az aktuális hónap 1-jétől a mai napig, egy évvel korábban
  const ma = new Date(), nap = ma.getDate(), lyM = `${ma.getFullYear() - 1}-${pad(ma.getMonth() + 1)}`;
  const ly = { be: 0, ki: 0 };
  c.tetelek.forEach((t) => {
    if (t.tipus === 'at' || (t.rejtett && !UI.riportRejtett)) return;
    if (t.datum.slice(0, 7) === lyM && Number(t.datum.slice(8, 10)) <= nap) ly[t.tipus] += tetelHuf(t);
  });
  sorok.push(`<tr class="ly"><th scope="row" style="font-weight:500">tavaly 1–${nap}.</th><td class="pos">${szam(ly.be)}</td><td class="neg">${szam(ly.ki)}</td><td class="${ly.be - ly.ki >= 0 ? 'pos' : 'neg'}" style="font-weight:600">${szam(ly.be - ly.ki, true)}</td></tr>`);
  return `<div class="screen">
    <div class="hdr"><h1>Riportok</h1><span class="pill" data-statusz></span></div>
    ${riportCel(W)}
    ${riportOsszes(W)}
    <div class="card"><div class="row"><h2>Havi bevétel – kiadás</h2>
      <button class="switch ${UI.riportRejtett ? 'on' : ''}" role="switch" aria-checked="${UI.riportRejtett}" data-act="riportRejtett"><span class="sm">Rejtettekkel</span><span class="tr"><span class="kn"></span></span></button></div>
      ${riportOszlopok(W, ertekek)}
      <div class="tblWrap"><table class="tbl num"><thead><tr><th scope="col" style="width:22%">Hónap</th><th scope="col" style="width:26%">Bevétel</th><th scope="col" style="width:26%">Kiadás</th><th scope="col" style="width:26%">Egyenleg</th></tr></thead>
      <tbody>${sorok.join('')}</tbody>
      <tfoot><tr><td>Össz.</td><td class="pos">${szam(tb)}</td><td class="neg">${szam(tk)}</td><td class="${tb - tk >= 0 ? 'pos' : 'neg'}">${szam(tb - tk, true)}</td></tr></tfoot></table></div>
      <div class="sm muted">* folyamatban lévő hónap. „Tavaly 1–${nap}.”: tavaly ugyanebben a hónapban a ${nap}. napig, hogy a folyamatban lévő hónap összevethető legyen.</div></div>
    ${riportRoli(W)}
    ${riportAnita(W)}
    ${riportKategoriak()}
  </div>${tabbar('rip')}`;
}

// ------------------------------------------------------------------ Rögzítés / szerkesztés
function ujUrlap(id) {
  if (id && S.Tetelek.get(id)) {
    const t = S.Tetelek.get(id);
    const pn = szamlaPn(t.szamla);
    return {
      mod: 'szerk', id, tipus: t.tipus, osszeg: String(t.osszeg).replace('.', ','), szamla: t.szamla, cel: t.cel_szamla || '',
      celOsszeg: t.tipus === 'at' && t.cel_osszeg !== '' ? String(t.cel_osszeg).replace('.', ',') : '',
      kat: t.kategoria || '', datum: t.datum.slice(0, 10), ido: t.datum.slice(11, 16) || '12:00', megj: t.megjegyzes || '',
      rejtett: !!t.rejtett, huf: pn !== 'HUF' && t.huf ? String(Math.round(t.huf)) : '', ism: t.ismetlodo || '', sugg: '', eredeti: t
    };
  }
  const elso = szamlak()[0];
  const usz = S.meta.utolsoSzamla && S.Szamlak.get(S.meta.utolsoSzamla);
  const szamla = usz && elo(usz) && !usz.archivalt ? usz.id : (elso ? elso.id : '');
  return { mod: 'uj', id: ujId('T'), tipus: 'ki', osszeg: '', szamla, cel: '', celOsszeg: '', kat: topKategoriak('ki', 1)[0] || '', datum: maISO(), ido: idoMost(), megj: '', rejtett: false, huf: '', ism: '', sugg: '' };
}
const szamOlv = (s) => { const n = parseFloat(String(s || '').replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };

function nezetRogzites(id) {
  if (!F || F.id !== (id || F.id) || (id === null && F.mod === 'szerk') || F.fresh) { F = ujUrlap(id); }
  return `<div class="entry">
    <div class="navbar"><button class="linkbtn l" data-act="megse">Mégse</button><span class="ttl">${F.mod === 'szerk' ? 'Tétel szerkesztése' : ({ ki: 'Új kiadás', be: 'Új bevétel', at: 'Új átvezetés' })[F.tipus]}</span><span class="r sm muted" id="fDatumCim">${esc(datumCim())}</span></div>
    ${F.mod === 'szerk' ? `<div class="seg">${[['ki', 'Kiadás'], ['be', 'Bevétel'], ['at', 'Átvezetés']].map(([k, l]) => `<button data-tipus="${k}" class="${F.tipus === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
    <div><div id="fOsszeg" class="amount num"></div><div id="fAl" class="sub num"></div></div>
    <div class="entryMid">
      <div id="fSzamlaSor"></div>
      <div class="row" style="justify-content:flex-start;gap:8px"><span class="sm muted" style="font-size:14px">Dátum</span>${datumChipek()}</div>
      <div class="field"><label for="fMegj">Megjegyzés</label><input id="fMegj" type="text" autocomplete="off" placeholder="pl. Lidl" value="${esc(F.megj)}"></div>
      <div id="fChipek"></div>
      <div id="fDeviza"></div>
      ${F.mod === 'szerk' ? '<button class="secondary danger" data-act="torles">Tétel törlése</button>' : ''}
    </div>
    <div class="entryFoot">
      <div class="keys">${billentyuk()}</div>
      <button class="primary big" data-act="mentes">Mentés</button>
    </div>
  </div>`;
}
function datumCim() { const ma = maISO(); return F.datum === ma ? 'Ma, ' + datumRovid(ma) : F.datum === napEltol(ma, -1) ? 'Tegnap, ' + datumRovid(F.datum) : datumRovid(F.datum); }
function datumChipek() {
  const ma = maISO(), teg = napEltol(ma, -1), egyedi = F.datum !== ma && F.datum !== teg;
  return `<button class="chip ${F.datum === ma ? 'on' : ''}" data-nap="${ma}">Ma</button>
    <button class="chip ${F.datum === teg ? 'on' : ''}" data-nap="${teg}">Tegnap</button>
    <label class="chip ${egyedi ? 'on' : ''}">${ICON.cal}<span>${egyedi ? datumRovid(F.datum) : 'Választ…'}</span><input type="date" id="fDatum" max="${ma}" value="${F.datum}" aria-label="Dátum választása"></label>`;
}
function billentyuk() {
  const dev = F.tipus !== 'at' ? szamlaPn(F.szamla) !== 'HUF' : szamlaPn(F.szamla) !== 'HUF';
  return ['1', '2', '3', '4', '5', '6', '7', '8', '9', dev ? ',' : '000', '0', 'del']
    .map((k) => `<button class="num" data-key="${k}" aria-label="${k === 'del' ? 'Törlés' : k}">${k === 'del' ? '⌫' : k}</button>`).join('');
}
/** Gyors frissítés számgomb-nyomásra: csak az összeg és az alatta lévő sor változik. */
function osszegFrissit() {
  const pn = szamlaPn(F.szamla), szin = { ki: 'neg', be: 'pos', at: 'acc' }[F.tipus];
  const el = $('#fOsszeg');
  if (!el) return;
  const ures = !F.osszeg, n = szamOlv(F.osszeg);
  el.className = 'amount num ' + (ures ? 'empty' : szin);
  el.textContent = (ures ? '0' : ({ ki: '−', be: '+', at: '' }[F.tipus]) + F.osszeg.replace(/\B(?=(\d{3})+(?!\d))/g, nbsp).replace(/(,\d*)\u00a0/g, '$1')) + nbsp + (pn === 'HUF' ? 'Ft' : pn === 'EUR' ? '€' : '$');
  $('#fAl').textContent = F.tipus !== 'at' && pn !== 'HUF' && n ? `≈ ${ft(F.huf ? szamOlv(F.huf) : n * arfolyam(pn))}` : '';
  const h = $('#fHuf'); if (h) h.placeholder = n ? ezres(n * arfolyam(pn)) : '';
  const c = $('#fCelOsszeg'); if (c && n) c.placeholder = (n * arfolyam(pn) / arfolyam(szamlaPn(F.cel))).toFixed(2).replace('.', ',');
}
function rogzitesFrissit() {   // részleges frissítés (a megjegyzés mező fókusza megmarad)
  const pn = szamlaPn(F.szamla), szin = { ki: 'neg', be: 'pos', at: 'acc' }[F.tipus];
  const ures = !F.osszeg;
  const el = $('#fOsszeg');
  if (!el) return;
  el.className = 'amount num ' + (ures ? 'empty' : szin);
  const n = szamOlv(F.osszeg);
  el.textContent = (ures ? '0' : ({ ki: '−', be: '+', at: '' }[F.tipus]) + F.osszeg.replace(/\B(?=(\d{3})+(?!\d))/g, nbsp).replace(/(,\d*) /g, '$1')) + nbsp + (pn === 'HUF' ? 'Ft' : pn === 'EUR' ? '€' : '$');
  $('#fAl').textContent = pn !== 'HUF' && n ? `≈ ${ft(F.huf ? szamOlv(F.huf) : n * arfolyam(pn))}` : '';
  // számla sor
  const a = S.Szamlak.get(F.szamla), b = S.Szamlak.get(F.cel);
  $('#fSzamlaSor').innerHTML = F.tipus === 'at'
    ? `<div class="row" style="gap:8px"><button class="fieldBtn" style="flex:1" data-act="valSzamla"><span class="k">Honnan</span><span class="v">${esc(a ? a.nev : '–')}</span>${ICON.down}</button>
       <button class="fieldBtn" style="flex:1" data-act="valCel"><span class="k">Hová</span><span class="v">${esc(b ? b.nev : 'válassz')}</span>${ICON.down}</button></div>`
    : `<div class="row"><button class="fieldBtn" style="flex:0 1 auto" data-act="valSzamla"><span class="k">Számla:</span><span class="v">${esc(a ? a.nev : '–')}</span>${ICON.down}</button>
       <button class="switch ${F.rejtett ? 'on' : ''}" role="switch" aria-checked="${F.rejtett}" data-act="rejtett"><span>Rejtett</span><span class="tr"><span class="kn"></span></span></button></div>`;
  // kategória chipek
  const ch = $('#fChipek');
  if (F.tipus === 'at') ch.innerHTML = '';
  else {
    let lista = topKategoriak(F.tipus, F.tipus === 'ki' ? 10 : 6);
    if (F.kat && !lista.includes(F.kat)) lista = [F.kat, ...lista];
    const cim = F.sugg ? `JAVASLAT A „${esc(F.megj.trim().split(/[ ,.;]+/)[0].toUpperCase())}” ALAPJÁN: ${esc(rovidKat(katNev(F.sugg)).toUpperCase())}` : (F.tipus === 'ki' ? 'Leggyakoribb kategóriák (12 hó)' : 'Kategória');
    ch.innerHTML = `<div class="h3" style="margin-bottom:6px;${F.sugg ? 'color:var(--accent)' : ''}">${cim}</div><div class="chips">${lista.map((k) => `<button class="chip ${k === F.kat ? 'on' : ''}" style="--cur:var(--${F.tipus === 'ki' ? 'neg' : 'pos'})" data-kat="${k}">${esc(rovidKat(katNev(k)))}</button>`).join('')}<button class="chip" data-act="valKat">Több…</button></div>`;
  }
  // deviza
  const dv = $('#fDeviza');
  if (F.tipus !== 'at' && pn !== 'HUF') {
    const rate = F.huf && n ? szamOlv(F.huf) / n : arfolyam(pn);
    dv.innerHTML = `<div class="row" style="gap:8px"><div class="field" style="flex:1"><label for="fHuf">Forintban</label><input id="fHuf" inputmode="numeric" placeholder="${n ? ezres(n * arfolyam(pn)) : ''}" value="${esc(F.huf)}"></div>
      <div class="field" style="flex:1"><label for="fRate">Árfolyam</label><input id="fRate" inputmode="decimal" value="${rate.toFixed(2).replace('.', ',')}"></div></div>`;
  } else if (F.tipus === 'at' && b && pn !== szamlaPn(F.cel)) {
    dv.innerHTML = `<div class="field"><label for="fCelOsszeg">Érkezett (${esc(szamlaPn(F.cel))})</label><input id="fCelOsszeg" inputmode="decimal" placeholder="${n ? (n * arfolyam(pn) / arfolyam(szamlaPn(F.cel))).toFixed(2).replace('.', ',') : ''}" value="${esc(F.celOsszeg)}"></div>`;
  } else dv.innerHTML = '';
}

async function rogzitesMent() {
  const n = szamOlv(F.osszeg);
  if (!(n > 0)) return toast('Adj meg egy összeget.');
  if (F.tipus !== 'at' && !F.kat) return toast('Válassz kategóriát.');
  if (F.tipus === 'at' && (!F.cel || F.cel === F.szamla)) return toast('Válaszd ki, hová megy az átvezetés.');
  const pn = szamlaPn(F.szamla);
  let huf = n * arfolyam(pn);
  if (F.tipus !== 'at' && pn !== 'HUF' && F.huf) huf = szamOlv(F.huf);
  let celOsszeg = '';
  if (F.tipus === 'at') {
    const pn2 = szamlaPn(F.cel);
    celOsszeg = pn2 === pn ? n : (F.celOsszeg ? szamOlv(F.celOsszeg) : Math.round((n * arfolyam(pn) / arfolyam(pn2)) * 100) / 100);
  }
  const rec = Object.assign({}, F.eredeti || {}, {
    id: F.id, datum: F.datum + 'T' + (F.ido || '12:00'), tipus: F.tipus, osszeg: n, szamla: F.szamla,
    cel_szamla: F.tipus === 'at' ? F.cel : '', cel_osszeg: celOsszeg, kategoria: F.tipus === 'at' ? '' : F.kat,
    megjegyzes: F.megj.trim(), huf: Math.round(huf), rejtett: F.tipus === 'at' ? false : F.rejtett, ismetlodo: F.ism || '', torolve: false
  });
  await ment('Tetelek', rec);
  if (F.mod === 'uj') await metaMent({ utolsoSzamla: F.szamla });
  javaslatTerkep = null;
  toast(F.mod === 'szerk' ? 'Módosítva' : 'Mentve');
  F = null;
  if (history.length > 1) history.back(); else menj('#/');
}

// ------------------------------------------------------------------ választó lap
function valaszto(cim, csoportok, onPick) {
  const bg = document.createElement('div');
  bg.className = 'sheetBg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(cim)}"><div class="grab"></div><h3>${esc(cim)}</h3>
    ${csoportok.map((g) => `${g.nev ? `<div class="optH">${esc(g.nev)}</div>` : ''}<div class="optGrp">${g.opciok.map((o) => `<button class="opt" data-v="${esc(o.v)}"><span>${esc(o.l)}</span><span class="sm muted num">${esc(o.r || '')}</span></button>`).join('')}</div>`).join('')}</div>`;
  bg.addEventListener('click', (e) => {
    const o = e.target.closest('.opt');
    if (o) { onPick(o.dataset.v); bg.remove(); } else if (e.target === bg) bg.remove();
  });
  document.body.appendChild(bg);
}
function szamlaValaszto(cim, kizar, onPick) {
  const c = szamit(), csop = [];
  szamlak().forEach((a) => {
    if (a.id === kizar) return;
    let g = csop.find((x) => x.nev === a.csoport);
    if (!g) { g = { nev: a.csoport, opciok: [] }; csop.push(g); }
    g.opciok.push({ v: a.id, l: a.nev, r: penz(c.egyenleg.get(a.id) || 0, a.penznem) });
  });
  valaszto(cim, csop, onPick);
}
function katValaszto(tipus, onPick) {
  const szulok = [...S.Kategoriak.values()].filter((k) => elo(k) && k.tipus === tipus && !k.szulo).sort((a, b) => a.sorrend - b.sorrend);
  const csop = szulok.map((p) => ({
    nev: p.nev, opciok: [...S.Kategoriak.values()].filter((k) => elo(k) && k.szulo === p.id).sort((a, b) => a.sorrend - b.sorrend).map((k) => ({ v: k.id, l: k.nev }))
  })).filter((g) => g.opciok.length);
  valaszto('Kategória', csop, onPick);
}

// ------------------------------------------------------------------ Ismétlődő tételek
function nezetIsmLista() {
  const lista = [...S.Ismetlodo.values()].filter(elo).sort((a, b) => (a.aktiv === b.aktiv ? (a.kovetkezo < b.kovetkezo ? -1 : 1) : a.aktiv ? -1 : 1));
  const sor = (r) => {
    const a = S.Szamlak.get(r.szamla), pn = a ? a.penznem : 'HUF';
    const cim = r.megjegyzes || katNev(r.kategoria) || (r.tipus === 'at' ? 'Átvezetés' : '');
    return `<button class="txRow" data-go="#/ism/${encodeURIComponent(r.id)}"><span class="l"><span class="t">${esc(cim)}${r.aktiv ? '' : '<span> · szünetel</span>'}</span>
      <span class="s">${esc(GYAK[r.gyakorisag] || '')} · köv.: ${r.kovetkezo ? datumRovid(r.kovetkezo) : '–'}${r.hatralevo !== '' && r.hatralevo != null ? ` · még ${r.hatralevo}×` : ''} · ${esc(a ? a.nev : '')}</span></span>
      <span class="a num ${r.tipus === 'ki' ? 'neg' : r.tipus === 'be' ? 'pos' : 'acc'}">${penz(r.tipus === 'ki' ? -r.osszeg : r.osszeg, pn, r.tipus !== 'at')}</span></button>`;
  };
  const havi = lista.filter((r) => r.aktiv && r.tipus === 'ki').reduce((s, r) => s + r.osszeg * arfolyam(szamlaPn(r.szamla)) * ({ het: 52 / 12, ho: 1, ev: 1 / 12 }[r.gyakorisag] || 1), 0);
  return `<div class="screen noTab">
    <div class="navbar"><button class="linkbtn l" data-go="#/beallitas">${ICON.back}Beállítások</button><span class="ttl">Ismétlődő tételek</span><button class="linkbtn r" data-go="#/ism/uj">Új</button></div>
    <div class="sm muted" style="margin:4px 4px 10px;font-size:13px">Az esedékes tételeket a rendszer minden reggel automatikusan rögzíti. Havi teher: <b class="neg num">${ft(-havi)}</b></div>
    <div class="card">${lista.map(sor).join('') || '<div class="empty">Nincs ismétlődő tétel.</div>'}</div>
  </div>`;
}

let I = null;   // ismétlődő űrlap állapota
function nezetIsmSzerk(id) {
  if (!I || I.id !== id || I.fresh) {
    const r = id !== 'uj' && S.Ismetlodo.get(id);
    I = r ? Object.assign({}, r) : { id: 'uj', megjegyzes: '', tipus: 'ki', osszeg: '', szamla: (szamlak()[0] || {}).id, cel_szamla: '', kategoria: topKategoriak('ki', 1)[0] || '', gyakorisag: 'ho', kovetkezo: napEltol(maISO(), 1), hatralevo: '', aktiv: true };
  }
  const opt = (lista, val) => lista.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const szOpt = szamlak().map((a) => [a.id, a.nev]);
  const katOpt = [...S.Kategoriak.values()].filter((k) => elo(k) && k.szulo && k.tipus === (I.tipus === 'be' ? 'be' : 'ki')).sort((a, b) => a.nev.localeCompare(b.nev, 'hu')).map((k) => [k.id, k.nev]);
  return `<div class="screen noTab stack">
    <div class="navbar"><button class="linkbtn l" data-go="#/ism">Mégse</button><span class="ttl">${id === 'uj' ? 'Új ismétlődő' : 'Ismétlődő tétel'}</span><span></span></div>
    <div class="seg">${[['ki', 'Kiadás'], ['be', 'Bevétel'], ['at', 'Átvezetés']].map(([k, l]) => `<button data-itipus="${k}" class="${I.tipus === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="field"><label for="iMegj">Megnevezés</label><input id="iMegj" data-i="megjegyzes" value="${esc(I.megjegyzes)}" placeholder="pl. Netflix"></div>
    <div class="field"><label for="iOsszeg">Összeg</label><input id="iOsszeg" data-i="osszeg" inputmode="decimal" value="${esc(String(I.osszeg).replace('.', ','))}" style="text-align:right"></div>
    <div class="field"><label for="iSzamla">${I.tipus === 'at' ? 'Honnan' : 'Számla'}</label><select id="iSzamla" data-i="szamla">${opt(szOpt, I.szamla)}</select></div>
    ${I.tipus === 'at' ? `<div class="field"><label for="iCel">Hová</label><select id="iCel" data-i="cel_szamla"><option value="">válassz</option>${opt(szOpt, I.cel_szamla)}</select></div>`
      : `<div class="field"><label for="iKat">Kategória</label><select id="iKat" data-i="kategoria">${opt(katOpt, I.kategoria)}</select></div>`}
    <div class="field"><label for="iGyak">Gyakoriság</label><select id="iGyak" data-i="gyakorisag">${opt([['het', 'Hetente'], ['ho', 'Havonta'], ['ev', 'Évente']], I.gyakorisag)}</select></div>
    <div class="field"><label for="iKov">Következő</label><input id="iKov" data-i="kovetkezo" type="date" value="${esc(I.kovetkezo)}" style="text-align:right"></div>
    <div class="field"><label for="iHatra">Hátralévő alkalom</label><input id="iHatra" data-i="hatralevo" inputmode="numeric" placeholder="végtelen" value="${esc(I.hatralevo)}" style="text-align:right"></div>
    <button class="switch ${I.aktiv ? 'on' : ''}" role="switch" aria-checked="${I.aktiv}" data-act="iAktiv" style="justify-content:space-between;width:100%;padding:0 4px"><span>Aktív (rögzítse automatikusan)</span><span class="tr"><span class="kn"></span></span></button>
    <button class="primary" data-act="iMentes">Mentés</button>
    ${id !== 'uj' ? '<button class="secondary danger" data-act="iTorles">Ismétlődő tétel törlése</button>' : ''}
    <div class="sm muted">A már rögzített tételeket a törlés nem érinti; azokat a Tételek listában lehet szerkeszteni.</div>
  </div>`;
}
async function ismMent() {
  const n = szamOlv(I.osszeg);
  if (!(n > 0)) return toast('Adj meg egy összeget.');
  if (!I.kovetkezo) return toast('Add meg a következő dátumot.');
  if (I.tipus === 'at' && (!I.cel_szamla || I.cel_szamla === I.szamla)) return toast('Válaszd ki, hová megy az átvezetés.');
  const h = String(I.hatralevo).trim();
  const rec = {
    id: I.id === 'uj' ? ujId('I') : I.id, megjegyzes: (I.megjegyzes || '').trim(), tipus: I.tipus, osszeg: n, szamla: I.szamla,
    cel_szamla: I.tipus === 'at' ? I.cel_szamla : '', kategoria: I.tipus === 'at' ? '' : I.kategoria, gyakorisag: I.gyakorisag,
    kovetkezo: I.kovetkezo, hatralevo: h === '' ? '' : Math.max(0, parseInt(h, 10) || 0), aktiv: !!I.aktiv, torolve: false
  };
  await ment('Ismetlodo', rec);
  I = null;
  toast('Mentve');
  menj('#/ism');
}

// ------------------------------------------------------------------ Zsebek
let Z = null;   // zseb űrlap állapota
function nezetZsebLista() {
  const c = szamit();
  const mind = [...S.Szamlak.values()].filter(elo).sort((a, b) => a.sorrend - b.sorrend);
  const sor = (a) => `<button class="txRow" data-go="#/zseb/${encodeURIComponent(a.id)}"><span class="l"><span class="t">${esc(a.nev)}</span>
      <span class="s">${esc(a.csoport || '')} · ${esc(a.penznem)}${a.osszesben ? '' : ' · nincs az összesben'}</span></span>
      <span class="a num">${penz(c.egyenleg.get(a.id) || 0, a.penznem)}</span></button>`;
  const aktiv = mind.filter((a) => !a.archivalt), arch = mind.filter((a) => a.archivalt);
  return `<div class="screen noTab">
    <div class="navbar"><button class="linkbtn l" data-go="#/beallitas">${ICON.back}Beállítások</button><span class="ttl">Zsebek</span><button class="linkbtn r" data-go="#/zseb/uj">Új</button></div>
    <div class="sm muted" style="margin:4px 4px 10px;font-size:13px">Koppints egy zsebre a szerkesztéshez. Az egyenleget az Áttekintésben, a zsebre koppintva tudod egyeztetni.</div>
    <div class="card">${aktiv.map(sor).join('') || '<div class="empty">Nincs zseb.</div>'}</div>
    ${arch.length ? `<div class="card"><h2>Archivált</h2>${arch.map(sor).join('')}</div>` : ''}
  </div>`;
}
function nezetZsebSzerk(id) {
  const uj = id === 'uj';
  if (!Z || Z.id !== id) {
    const a = !uj && S.Szamlak.get(id);
    Z = a ? { id, nev: a.nev, csoport: a.csoport || '', penznem: a.penznem, kezdo: '', osszesben: !!a.osszesben, archivalt: !!a.archivalt }
      : { id: 'uj', nev: '', csoport: '', penznem: 'HUF', kezdo: '', osszesben: true, archivalt: false };
  }
  const vanTetel = !uj && [...S.Tetelek.values()].some((t) => elo(t) && (t.szamla === id || t.cel_szamla === id));
  const csoportok = [...new Set([...S.Szamlak.values()].filter((a) => elo(a) && !a.archivalt && a.csoport).map((a) => a.csoport))];
  const sw = (act, on, cim) => `<button class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-act="${act}" style="justify-content:space-between;width:100%;padding:0 4px"><span>${cim}</span><span class="tr"><span class="kn"></span></span></button>`;
  return `<div class="screen noTab stack">
    <div class="navbar"><button class="linkbtn l" data-act="zMegse">Mégse</button><span class="ttl">${uj ? 'Új zseb' : 'Zseb'}</span><span></span></div>
    <div class="field"><label for="zNev">Név</label><input id="zNev" data-z="nev" autocomplete="off" value="${esc(Z.nev)}" placeholder="pl. Revolut megtakarítás" style="text-align:right"></div>
    <div class="field"><label for="zCsop">Csoport</label><input id="zCsop" data-z="csoport" list="zCsopLista" autocomplete="off" value="${esc(Z.csoport)}" placeholder="pl. Roli" style="text-align:right">
      <datalist id="zCsopLista">${csoportok.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></div>
    <div class="field"><label for="zPn">Pénznem</label><select id="zPn" data-z="penznem" ${vanTetel ? 'disabled' : ''}>${['HUF', 'EUR', 'USD'].map((p) => `<option ${Z.penznem === p ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
    ${uj ? `<div class="field"><label for="zKezdo">Nyitó egyenleg</label><input id="zKezdo" data-z="kezdo" inputmode="decimal" autocomplete="off" value="${esc(Z.kezdo)}" placeholder="0" style="text-align:right"><button class="linkbtn" data-act="elojel" data-mezo="zKezdo" aria-label="Előjel váltása">±</button></div>` : ''}
    ${sw('zOssz', Z.osszesben, 'Beleszámít az Összes pénzbe')}
    ${uj ? '' : sw('zArch', Z.archivalt, 'Archivált (elrejtve)')}
    <button class="primary" data-act="zMentes">Mentés</button>
    <div class="sm muted">${uj ? 'A csoport alapján kerül az Áttekintésben a többi zseb mellé. ' : ''}${vanTetel ? 'A pénznem nem módosítható, mert már vannak tételei. ' : ''}${uj ? '' : 'Az egyenleget az Áttekintésben, a zsebre koppintva tudod egyeztetni. '}Az archivált zseb eltűnik az Áttekintésből és a választókból, a tételei megmaradnak.</div>
  </div>`;
}
function kiolvasZseb() { document.querySelectorAll('[data-z]').forEach((el) => { Z[el.dataset.z] = el.value; }); }
async function zsebMent() {
  const nev = (Z.nev || '').trim();
  if (!nev) return toast('Adj nevet a zsebnek.');
  if ([...S.Szamlak.values()].some((a) => elo(a) && a.id !== Z.id && a.nev.trim().toLowerCase() === nev.toLowerCase())) return toast('Már van ilyen nevű zseb.');
  const uj = Z.id === 'uj', regi = uj ? {} : S.Szamlak.get(Z.id);
  if (!uj && Z.archivalt && !regi.archivalt) {
    const e = szamit().egyenleg.get(Z.id) || 0;
    if (Math.abs(e) >= 0.5 && !confirm(`A zseb egyenlege ${penz(e, regi.penznem)}. Archiválva ez kimarad az Összes pénzből. Archiválod?`)) return;
  }
  const rec = Object.assign({}, regi, { id: uj ? ujId('A') : Z.id, nev, csoport: (Z.csoport || '').trim() || 'Egyéb', penznem: Z.penznem, osszesben: !!Z.osszesben, archivalt: !!Z.archivalt, torolve: false });
  if (uj) {
    rec.kezdo = szamOlv(Z.kezdo);
    rec.sorrend = Math.max(0, ...[...S.Szamlak.values()].map((a) => Number(a.sorrend) || 0)) + 1;
  }
  await ment('Szamlak', rec);
  Z = null;
  toast('Mentve');
  if (history.length > 1) history.back(); else menj('#/zsebek');
}

// ------------------------------------------------------------------ Egyenleg-egyeztetés
const KORR = { ki: { id: 'KNAKI', szulo: 'K10' }, be: { id: 'KNABE', szulo: 'K14' } };
async function korrKategoria(tipus) {
  const k = KORR[tipus], van = S.Kategoriak.get(k.id);
  if (van && elo(van)) return k.id;
  const szulo = elo(S.Kategoriak.get(k.szulo)) ? k.szulo : '';
  const sorrend = Math.max(0, ...[...S.Kategoriak.values()].filter((x) => x.szulo === szulo).map((x) => Number(x.sorrend) || 0)) + 1;
  await ment('Kategoriak', Object.assign({}, van || {}, { id: k.id, nev: 'Nem azonosított', tipus, szulo, sorrend, torolve: false }));
  return k.id;
}
let E = null;   // egyeztetés állapota
function nezetEgyeztet(id) {
  const a = S.Szamlak.get(id);
  if (!elo(a)) return `<div class="screen noTab"><div class="navbar"><button class="linkbtn l" data-go="#/">${ICON.back}Áttekintés</button><span class="ttl">Egyeztetés</span><span></span></div><div class="empty">Nincs ilyen zseb.</div></div>`;
  if (!E || E.id !== id) E = { id, valos: '' };
  const e = szamit().egyenleg.get(id) || 0;
  return `<div class="screen noTab stack">
    <div class="navbar"><button class="linkbtn l" data-act="vissza">${ICON.back}Vissza</button><span class="ttl">Egyeztetés</span><span></span></div>
    <div class="card" style="gap:4px"><div class="lbl">${esc(a.nev)} · egyenleg az appban</div><div class="big num">${penz(e, a.penznem)}</div>${a.penznem !== 'HUF' ? `<div class="sm muted num">≈ ${ft(e * arfolyam(a.penznem))}</div>` : ''}</div>
    <div class="field"><label for="eValos">Valós egyenleg</label><input id="eValos" inputmode="decimal" autocomplete="off" value="${esc(E.valos)}" placeholder="0" style="text-align:right"><button class="linkbtn" data-act="elojel" data-mezo="eValos" aria-label="Előjel váltása">±</button></div>
    <div class="num" id="eKul" style="margin:0 4px;font-size:14px">${egyeztetSzoveg()}</div>
    <button class="primary" data-act="eMentes">Korrekció rögzítése</button>
    <div class="sm muted" style="margin:0 4px">A különbözet „Nem azonosított” kategóriával kerül be: kiadásként, ha kevesebb a pénz, bevételként, ha több. A havi riportban is megjelenik.</div>
    <button class="secondary" data-act="eTetelek">A zseb tételei</button>
    <button class="secondary" data-act="eSzerk">Zseb szerkesztése</button>
  </div>`;
}
function egyeztetKul() {
  const v = String(E.valos || '').trim();
  if (!v || v === '-') return null;
  const k = szamOlv(v) - (szamit().egyenleg.get(E.id) || 0);
  return szamlaPn(E.id) === 'HUF' ? Math.round(k) : Math.round(k * 100) / 100;
}
function egyeztetSzoveg() {
  const k = egyeztetKul();
  if (k === null) return '<span class="muted">Írd be, mennyi pénz van valójában a zsebben.</span>';
  if (k === 0) return '<span class="pos">Egyezik, nincs teendő.</span>';
  return `Különbözet: <b class="${k < 0 ? 'neg' : 'pos'}">${penz(k, szamlaPn(E.id), true)}</b> <span class="muted">→ ${k < 0 ? 'kiadás' : 'bevétel'}</span>`;
}
async function egyeztetMent() {
  const k = egyeztetKul();
  if (k === null) return toast('Írd be a valós egyenleget.');
  if (k === 0) return toast('Egyezik, nincs mit rögzíteni.');
  const tipus = k < 0 ? 'ki' : 'be', n = Math.abs(k), pn = szamlaPn(E.id);
  const kat = await korrKategoria(tipus);
  await ment('Tetelek', { id: ujId('T'), datum: maISO() + 'T' + idoMost(), tipus, osszeg: n, szamla: E.id, cel_szamla: '', cel_osszeg: '', kategoria: kat,
    megjegyzes: 'Egyenleg-egyeztetés', huf: Math.round(n * arfolyam(pn)), rejtett: false, ismetlodo: '', torolve: false });
  E = null;
  toast('Korrekció rögzítve');
  if (history.length > 1) history.back(); else menj('#/');
}

// ------------------------------------------------------------------ Beállítások
function nezetBeallitas() {
  const beallitva = S.meta.url && S.meta.kulcs;
  const u = S.meta.utolsoSzinkron ? new Date(S.meta.utolsoSzinkron).toLocaleString('hu-HU') : 'még nem volt';
  return `<div class="screen noTab stack">
    <div class="navbar">${beallitva ? `<button class="linkbtn l" data-go="#/">${ICON.back}Áttekintés</button>` : '<span></span>'}<span class="ttl">Beállítások</span><span></span></div>
    ${beallitva ? '' : '<div class="card"><h2>Üdv!</h2><div style="font-size:14px;line-height:1.5">Add meg a Google Apps Script webes alkalmazás címét és a közös kulcsot. Mindkettőt a táblázat <b>Költségvetés → Kulcs megjelenítése</b> menüje és a telepítés adja. Ha kaptál beállító linket a másik telefonról, illeszd be a <b>Cím</b> mezőbe, a kulcs mező ekkor üresen maradhat.</div></div>'}
    <div class="card"><h2>Kapcsolat</h2>
      <div class="field"><label for="bUrl">Cím</label><input id="bUrl" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.meta.url)}"></div>
      <div class="field"><label for="bKulcs">Kulcs</label><input id="bKulcs" type="password" autocomplete="off" value="${esc(S.meta.kulcs)}"></div>
      <button class="primary" data-act="bMentes">Mentés és szinkron</button>
      <div class="row sm"><span class="muted">Állapot</span><span class="pill" data-statusz></span></div>
      <div class="row sm"><span class="muted">Utolsó szinkron</span><span>${esc(u)}</span></div>
      <div class="row sm"><span class="muted">Küldésre vár</span><span>${S.kimeno.size} tétel</span></div>
      ${S.szinkronHiba ? `<div class="sm neg">Hiba: ${esc(S.szinkronHiba)}</div>` : ''}
      ${beallitva ? '<button class="secondary" data-act="bSzinkron">Szinkron most</button><button class="secondary" data-act="bLink">Beállító link másolása a másik telefonhoz</button>' : ''}
    </div>
    ${beallitva ? `<div class="card"><h2>Kezelés</h2><button class="secondary" data-go="#/zsebek">Zsebek kezelése</button><button class="secondary" data-go="#/ism">${ICON.repeat}&nbsp;Ismétlődő tételek kezelése</button></div>` : ''}
    <div class="card"><h2>Megjelenés</h2>
      <div class="field"><label for="bTema">Téma</label><select id="bTema">${[['auto', 'Telefon szerint'], ['light', 'Világos'], ['dark', 'Sötét']].map(([v, l]) => `<option value="${v}" ${S.meta.tema === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    ${beallitva ? '<div class="card"><h2>Haladó</h2><button class="secondary" data-act="bUjratolt">Minden adat újratöltése a táblázatból</button><div class="sm muted">Csak akkor kell, ha valami nem stimmel. A küldésre váró tételek megmaradnak.</div></div>' : ''}
    <div class="sm muted" style="text-align:center">Költségvetés · v${APP_VERZIO}</div>
  </div>`;
}
function temaAlkalmaz() {
  const r = document.documentElement;
  r.classList.toggle('t-light', S.meta.tema === 'light');
  r.classList.toggle('t-dark', S.meta.tema === 'dark');
}

// ------------------------------------------------------------------ események
document.addEventListener('click', async (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { if (go.dataset.go.startsWith('#/uj')) F = null; if (go.dataset.go.startsWith('#/zseb/')) Z = null; menj(go.dataset.go); return; }
  const uj = e.target.closest('[data-uj]');
  if (uj) { const tp = uj.dataset.uj; F = ujUrlap(null); F.tipus = tp; F.kat = topKategoriak(tp, 1)[0] || ''; F.sugg = ''; menj('#/uj'); return; }
  const atv = e.target.closest('[data-atv]');
  if (atv) { F = ujUrlap(null); F.tipus = 'at'; F.szamla = atv.dataset.atv; F.cel = ''; F.kat = ''; F.sugg = ''; menj('#/uj'); return; }
  const szr = e.target.closest('[data-szamla]');
  if (szr) { E = null; menj('#/egyeztet/' + encodeURIComponent(szr.dataset.szamla)); return; }
  const el = e.target.closest('[data-act],[data-tipus],[data-key],[data-kat],[data-nap],[data-itipus],[data-zseb],[data-katp]');
  if (!el) return;
  const d = el.dataset;
  if ('zseb' in d) { UI.zseb = d.zseb; render(); return; }
  if (d.katp) { if (UI.katNyit.has(d.katp)) UI.katNyit.delete(d.katp); else UI.katNyit.add(d.katp); render(); return; }
  if (d.tipus) { F.tipus = d.tipus; F.sugg = ''; if (d.tipus !== 'at') F.kat = topKategoriak(d.tipus, 1)[0] || ''; if (d.tipus === 'at') F.cel = ''; render(); return; }
  if (d.key) {
    if (d.key === 'del') F.osszeg = F.osszeg.slice(0, -1);
    else if (d.key === ',') { if (!F.osszeg.includes(',')) F.osszeg = (F.osszeg || '0') + ','; }
    else {
      const [egesz, tized] = F.osszeg.split(',');
      if (tized !== undefined) { if (tized.length < 2) F.osszeg += d.key; }
      else if ((egesz + d.key).replace(/^0+/, '').length <= 9) F.osszeg = (F.osszeg + d.key).replace(/^0+(?=\d)/, '');
    }
    osszegFrissit(); return;
  }
  if (d.kat) { F.kat = d.kat; F.sugg = ''; rogzitesFrissit(); return; }
  if (d.nap) { F.datum = d.nap; render(); return; }
  if (d.itipus) { kiolvasIsm(); I.tipus = d.itipus; render(); return; }
  switch (d.act) {
    case 'tobbZseb': UI.tobbZseb = !UI.tobbZseb; render(); break;
    case 'tobbNap': UI.listaNapok += 30; render(); break;
    case 'riportRejtett': UI.riportRejtett = !UI.riportRejtett; render(); break;
    case 'katTipus': UI.katTipus = d.v; UI.katNyit.clear(); render(); break;
    case 'katIdo': UI.katIdo = d.v; render(); break;
    case 'megse': F = null; if (history.length > 1) history.back(); else menj('#/'); break;
    case 'rejtett': F.rejtett = !F.rejtett; rogzitesFrissit(); break;
    case 'valSzamla': szamlaValaszto(F.tipus === 'at' ? 'Honnan' : 'Számla', null, (v) => { F.szamla = v; if (F.cel === v) F.cel = ''; F.huf = ''; render(); }); break;
    case 'valCel': szamlaValaszto('Hová', F.szamla, (v) => { F.cel = v; F.celOsszeg = ''; render(); }); break;
    case 'valKat': katValaszto(F.tipus, (v) => { F.kat = v; F.sugg = ''; rogzitesFrissit(); }); break;
    case 'mentes': rogzitesMent(); break;
    case 'torles':
      if (confirm('Biztosan törlöd ezt a tételt?')) { await ment('Tetelek', Object.assign({}, F.eredeti, { torolve: true })); F = null; toast('Törölve'); if (history.length > 1) history.back(); else menj('#/'); }
      break;
    case 'iAktiv': kiolvasIsm(); I.aktiv = !I.aktiv; render(); break;
    case 'zOssz': kiolvasZseb(); Z.osszesben = !Z.osszesben; render(); break;
    case 'zArch': kiolvasZseb(); Z.archivalt = !Z.archivalt; render(); break;
    case 'zMentes': kiolvasZseb(); zsebMent(); break;
    case 'zMegse': Z = null; if (history.length > 1) history.back(); else menj('#/zsebek'); break;
    case 'vissza': E = null; if (history.length > 1) history.back(); else menj('#/'); break;
    case 'eMentes': egyeztetMent(); break;
    case 'eTetelek': UI.zseb = E.id; menj('#/tetelek'); break;
    case 'eSzerk': Z = null; menj('#/zseb/' + encodeURIComponent(E.id)); break;
    case 'elojel': {
      const inp = $('#' + d.mezo); if (!inp) break;
      const v = inp.value.trim(); inp.value = v.startsWith('-') ? v.slice(1) : '-' + v;
      inp.dispatchEvent(new Event('input', { bubbles: true })); break;
    }
    case 'iMentes': kiolvasIsm(); ismMent(); break;
    case 'iTorles':
      if (confirm('Biztosan törlöd ezt az ismétlődő tételt? A jövőben nem rögzül automatikusan.')) { await ment('Ismetlodo', Object.assign({}, S.Ismetlodo.get(I.id), { torolve: true, aktiv: false })); I = null; toast('Törölve'); menj('#/ism'); }
      break;
    case 'bMentes': {
      let url = $('#bUrl').value.trim(), kulcs = $('#bKulcs').value.trim();
      const sm = url.match(/#setup=(.+)$/);
      if (sm) { try { const o = JSON.parse(atob(decodeURIComponent(sm[1]))); url = o.u; kulcs = o.k; } catch (err) { return toast('Hibás beállító link'); } }
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return toast('A cím egy script.google.com/…/exec link legyen.');
      if (!kulcs || kulcs.length < 20) return toast('A kulcs túl rövid.');
      await metaMent({ url, kulcs });
      await szinkron();
      render();
      if (S.szinkronAllapot === 'idle') { toast('Kapcsolódva'); menj('#/'); }
      break;
    }
    case 'bSzinkron': await szinkron(); render(); break;
    case 'bLink': {
      const link = location.origin + location.pathname + '#setup=' + encodeURIComponent(btoa(JSON.stringify({ u: S.meta.url, k: S.meta.kulcs })));
      try { await navigator.clipboard.writeText(link); toast('Link másolva – küldd el a másik telefonra'); } catch (err) { prompt('Másold ki a linket:', link); }
      break;
    }
    case 'bUjratolt':
      if (confirm('Minden adat újratöltése a táblázatból? (A küldésre váró tételek megmaradnak.)')) {
        for (const l of LAPOK) { S[l].clear(); await DB.clear(l); }
        await metaMent({ since: 0 }); S.cache = null; await szinkron(true); render();
      }
      break;
  }
});
function kiolvasIsm() { document.querySelectorAll('[data-i]').forEach((el) => { I[el.dataset.i] = el.value; }); }

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'fMegj') {
    F.megj = t.value;
    const k = F.tipus !== 'at' ? javaslat(F.megj, F.tipus) : null;
    if (k && elo(S.Kategoriak.get(k))) { F.kat = k; F.sugg = k; } else if (F.sugg) { F.sugg = ''; }
    rogzitesFrissit();
  } else if (t.id === 'fHuf') { F.huf = t.value.replace(/[^\d]/g, ''); const n = szamOlv(F.osszeg); const r = $('#fRate'); if (r && n && F.huf) r.value = (szamOlv(F.huf) / n).toFixed(2).replace('.', ','); $('#fAl').textContent = n ? `≈ ${ft(F.huf ? szamOlv(F.huf) : n * arfolyam(szamlaPn(F.szamla)))}` : ''; }
  else if (t.id === 'fRate') { const n = szamOlv(F.osszeg), r = szamOlv(t.value); if (n && r) { F.huf = String(Math.round(n * r)); const h = $('#fHuf'); if (h) h.value = F.huf; $('#fAl').textContent = `≈ ${ft(n * r)}`; } }
  else if (t.id === 'fCelOsszeg') { F.celOsszeg = t.value; }
  else if (t.id === 'eValos' && E) { E.valos = t.value; const k = $('#eKul'); if (k) k.innerHTML = egyeztetSzoveg(); }
  else if (t.dataset && t.dataset.z && Z) { Z[t.dataset.z] = t.value; }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.id === 'fDatum' && t.value) { F.datum = t.value; render(); }
  else if (t.id === 'bTema') { await metaMent({ tema: t.value }); temaAlkalmaz(); }
  else if (t.dataset && t.dataset.i && I) { I[t.dataset.i] = t.value; }
  else if (t.dataset && t.dataset.z && Z) { Z[t.dataset.z] = t.value; }
});

// ------------------------------------------------------------------ indulás
// ------------------------------------------------------------------ húzás: Áttekintés ⇄ Riportok
let huzas = null;
function vizszintesenGorget(el) {
  for (; el && el !== document.body; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'hidden' && getComputedStyle(el).overflowX !== 'visible') return true;
  return false;
}
document.addEventListener('touchstart', (e) => {
  const h = location.hash || '#/';
  huzas = (h === '#/' || h === '#/riportok') && e.touches.length === 1 && !vizszintesenGorget(e.target)
    ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), h } : null;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!huzas) return;
  const d = e.changedTouches[0], dx = d.clientX - huzas.x, dy = d.clientY - huzas.y, h = huzas.h;
  huzas = null;
  if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
  if (h === '#/' && dx < 0) { UI.atmenet = 'balra'; menj('#/riportok'); }
  else if (h === '#/riportok' && dx > 0) { UI.atmenet = 'jobbra'; menj('#/'); }
}, { passive: true });

let frissitesVar = false;   // új verzió érkezett szerkesztés közben: a következő képernyőváltáskor tölt újra
window.addEventListener('hashchange', () => { if (frissitesVar && !aktivSzerkesztes()) { location.reload(); return; } render(); });
function frissitesKeres() { if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {}); }
window.addEventListener('online', () => szinkron());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { szinkron(); frissitesKeres(); } });

(async function indul() {
  await betolt();
  temaAlkalmaz();
  // beállító link: #setup=<base64 JSON {u,k}>
  const m = location.hash.match(/^#setup=(.+)$/);
  if (m) {
    try {
      const { u, k } = JSON.parse(atob(decodeURIComponent(m[1])));
      if (u && k) { await metaMent({ url: u, kulcs: k }); toast('Beállítva'); }
    } catch (err) { toast('Hibás beállító link'); }
    history.replaceState(null, '', location.pathname + '#/');
  }
  if (!location.hash) history.replaceState(null, '', location.pathname + '#/');
  render();
  szinkron();
  setInterval(() => { if (document.visibilityState === 'visible') szinkron(); }, 60000);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    let ujratoltve = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (ujratoltve) return;
      if (aktivSzerkesztes()) { frissitesVar = true; return; }
      ujratoltve = true; location.reload();
    });
  }
})();
