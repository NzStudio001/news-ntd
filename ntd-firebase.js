/* =====================================================================
   NEWS NTD — Firebase connector
   The dashboard was built to run as a Claude artifact and talks to its host
   through window.claude.use(name). This file provides that same interface on
   top of Firebase, so the dashboard code itself stays unchanged:
     user      -> Google sign-in + access list (Firestore ntd/access)
     artifact  -> saves the dashboard data to Firestore (ntd/data)
     assets    -> photo uploads to Firebase Storage (images/<id>.jpg)
     downloads -> normal browser downloads
   Photos are referenced in the data as /_blob/<id>, as before; this file
   swaps those for Firebase Storage links when they are shown or fetched.
   ===================================================================== */
import { firebaseConfig, OWNER_EMAIL, SDK } from './firebase-config.js';

const [{ initializeApp }, A, F, S] = await Promise.all([
  import(SDK + 'firebase-app.js'),
  import(SDK + 'firebase-auth.js'),
  import(SDK + 'firebase-firestore.js'),
  import(SDK + 'firebase-storage.js')
]);

const app = initializeApp(firebaseConfig);
const auth = A.getAuth(app);
const db = F.getFirestore(app);
const storage = S.getStorage(app);
const DATA_REF = F.doc(db, 'ntd', 'data');
const ACCESS_REF = F.doc(db, 'ntd', 'access');
const BLOB_PATH = /^\/_blob\/([0-9a-f]{32})$/;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const MAX_JSON = 900000;          // Firestore documents are limited to 1 MiB

let started = false;
let saving = false;
let baseUpdated = '';
let isEditor = false;
let userEmail = '';

/* ---------- Sign-in screen ---------- */
const gateCss = document.createElement('style');
gateCss.textContent = `
#ntdGate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:1.5rem;
  background:linear-gradient(160deg,#2E1065 0%,#6D28D9 100%);font-family:Poppins,-apple-system,BlinkMacSystemFont,sans-serif}
#ntdGate[hidden]{display:none!important}
#ntdGate .card{background:#fff;color:#241447;border-radius:1.1rem;box-shadow:0 .9rem 2.2rem rgba(46,16,101,.3);
  width:min(26rem,100%);padding:2rem 1.8rem;text-align:center}
#ntdGate h1{font-size:1.6rem;margin:0 0 .3rem;color:#2E1065}
#ntdGate p{margin:.5rem 0 0;color:#6B5C8E;line-height:1.5;font-size:.95rem}
#ntdGate b{color:#241447}
#ntdGate .row{display:flex;gap:.6rem;justify-content:center;flex-wrap:wrap;margin-top:1.4rem}
#ntdGate button{font:inherit;font-weight:600;border:0;border-radius:.7rem;padding:.7rem 1.2rem;cursor:pointer;background:#6D28D9;color:#fff}
#ntdGate button.alt{background:#EDE7FB;color:#2E1065}
#ntdGate .spin{width:2rem;height:2rem;border:.25rem solid #EDE7FB;border-top-color:#6D28D9;border-radius:50%;
  margin:1.2rem auto 0;animation:ntdspin 1s linear infinite}
@keyframes ntdspin{to{transform:rotate(360deg)}}
#ntdAcct{position:fixed;left:.8rem;bottom:.8rem;z-index:9999;display:flex;align-items:center;gap:.5rem;
  background:#fff;border:1px solid #E0D8F3;border-radius:2rem;padding:.3rem .4rem .3rem .8rem;
  font:12px Poppins,-apple-system,sans-serif;color:#6B5C8E;box-shadow:0 .35rem 1.3rem rgba(109,40,217,.10)}
#ntdAcct button{font:inherit;font-weight:600;border:0;border-radius:2rem;padding:.25rem .7rem;cursor:pointer;background:#EDE7FB;color:#2E1065}
#ntdNew{position:fixed;left:50%;top:.8rem;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:.7rem;
  background:#2E1065;color:#fff;border-radius:2rem;padding:.45rem .5rem .45rem 1rem;font:13px Poppins,-apple-system,sans-serif;
  box-shadow:0 .9rem 2.2rem rgba(46,16,101,.3)}
#ntdNew button{font:inherit;font-weight:600;border:0;border-radius:2rem;padding:.3rem .8rem;cursor:pointer;background:#fff;color:#2E1065}
`;
document.head.appendChild(gateCss);

const gate = document.createElement('div');
gate.id = 'ntdGate';
document.body.appendChild(gate);

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function showGate(body, buttons = []) {
  gate.hidden = false;
  gate.innerHTML = `<div class="card"><h1>NEWS NTD</h1>${body}<div class="row"></div></div>`;
  const row = gate.querySelector('.row');
  buttons.forEach(([label, fn, alt]) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (alt) b.className = 'alt';
    b.addEventListener('click', fn);
    row.appendChild(b);
  });
  if (!buttons.length) row.remove();
}
function busy(msg) { showGate(`<p>${esc(msg)}</p><div class="spin"></div>`); }

async function signIn() {
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await A.signInWithPopup(auth, provider);
  } catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
      await A.signInWithRedirect(auth, provider);
    } else if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      showSignIn('Sign-in failed: ' + (e.code || e.message));
    }
  }
}
function signOut() { A.signOut(auth).then(() => location.reload()); }

function showSignIn(note) {
  showGate(`<p>Sign in with your Google account to view the dashboard.</p>${note ? `<p><b>${esc(note)}</b></p>` : ''}`,
    [['Sign in with Google', signIn]]);
}
function showDenied(email) {
  showGate(`<p>The Google account <b>${esc(email)}</b> does not have access to this dashboard.</p>
    <p>Ask the owner to add this email to the access list.</p>`,
    [['Use another account', signOut]]);
}
function showError(e) {
  console.error(e);
  showGate(`<p>The dashboard could not be loaded.</p><p><b>${esc((e && (e.code || e.message)) || 'Unknown error')}</b></p>`,
    [['Try again', () => location.reload()], ['Sign out', signOut, true]]);
}

/* ---------- Photo links ---------- */
const URLS_KEY = 'ntd.urls.v1';
let urlCache = {};
try { urlCache = JSON.parse(localStorage.getItem(URLS_KEY) || '{}') || {}; } catch (e) { urlCache = {}; }
let cacheTimer = null;
function remember(id, url) {
  urlCache[id] = url;
  clearTimeout(cacheTimer);
  cacheTimer = setTimeout(() => { try { localStorage.setItem(URLS_KEY, JSON.stringify(urlCache)); } catch (e) { /* full */ } }, 300);
}
const pending = {};
function photoUrl(id) {
  if (urlCache[id]) return Promise.resolve(urlCache[id]);
  if (!pending[id]) {
    pending[id] = S.getDownloadURL(S.ref(storage, 'images/' + id + '.jpg'))
      .then(url => { remember(id, url); return url; })
      .finally(() => { delete pending[id]; });
  }
  return pending[id];
}
async function preloadUrls(ids, onProgress) {
  const todo = ids.filter(id => !urlCache[id]);
  let done = ids.length - todo.length, i = 0;
  onProgress(done, ids.length);
  async function worker() {
    while (i < todo.length) {
      const id = todo[i++];
      try { await photoUrl(id); } catch (e) { /* missing photo: shown blank */ }
      onProgress(++done, ids.length);
    }
  }
  await Promise.all(Array.from({ length: 12 }, worker));
}
function blobId(src) {
  if (!src) return null;
  let m = BLOB_PATH.exec(src);
  if (m) return m[1];
  try {
    const u = new URL(src, location.href);
    if (u.origin === location.origin) { m = BLOB_PATH.exec(u.pathname); if (m) return m[1]; }
  } catch (e) { /* not a URL */ }
  return null;
}
function fixImg(img) {
  const id = blobId(img.getAttribute('src'));
  if (!id) return;
  if (urlCache[id]) { img.src = urlCache[id]; return; }
  img.src = BLANK;
  photoUrl(id).then(url => { if (img.src === BLANK) img.src = url; }, () => { });
}
function watchImages() {
  document.querySelectorAll('img').forEach(fixImg);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'attributes') { if (m.target.tagName === 'IMG') fixImg(m.target); continue; }
      m.addedNodes.forEach(n => {
        if (n.nodeType !== 1) return;
        if (n.tagName === 'IMG') fixImg(n);
        else n.querySelectorAll && n.querySelectorAll('img').forEach(fixImg);
      });
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
}
function patchFetch() {
  const orig = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const id = blobId(url);
    if (!id) return orig(input, init);
    return photoUrl(id).then(u => orig(u, init), () => new Response(null, { status: 404 }));
  };
}

/* ---------- window.claude for the dashboard ---------- */
function randomId() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}
function mapError(e) {
  const c = e && e.code;
  if (c === 'conflict' || c === 'too_large') return e;
  if (c === 'permission-denied' || c === 'storage/unauthorized') return { code: 'not_writer' };
  if (c === 'resource-exhausted' || c === 'storage/quota-exceeded') return { code: 'quota_or_state' };
  if (c === 'storage/retry-limit-exceeded') return { code: 'rate_limited' };
  return { code: 'unavailable', detail: String(c || (e && e.message) || e) };
}

async function publish(doc) {
  const m = /<script type="application\/json" id="app-data">([\s\S]*?)<\/script>/.exec(doc);
  if (!m) throw { code: 'unavailable' };
  const json = m[1];
  const parsed = JSON.parse(json);
  if (json.length > MAX_JSON) throw { code: 'too_large' };
  const updated = String(parsed.updated || new Date().toISOString());
  saving = true;
  try {
    await F.runTransaction(db, async tx => {
      const cur = await tx.get(DATA_REF);
      const curUpdated = cur.exists() ? String(cur.data().updated || '') : '';
      if (curUpdated !== baseUpdated) throw { code: 'conflict' };
      if (cur.exists()) {
        // keep the previous version, so a bad save can be undone from the Firebase console
        tx.set(F.doc(F.collection(db, 'history')), {
          json: cur.data().json, updated: curUpdated, replacedBy: userEmail, replacedAt: F.serverTimestamp()
        });
      }
      tx.set(DATA_REF, { json, updated, by: userEmail, at: F.serverTimestamp() });
    });
  } catch (e) {
    saving = false;
    const err = mapError(e);
    if (err.code === 'conflict') setTimeout(() => location.reload(), 2500);
    throw err;
  }
  baseUpdated = updated;
  // like the Claude host, show the saved version by reloading the page
  setTimeout(() => location.reload(), 400);
  return { ok: true };
}

async function upload(blob, opts) {
  const id = randomId();
  const r = S.ref(storage, 'images/' + id + '.jpg');
  try {
    await S.uploadBytes(r, blob, { contentType: (opts && opts.type) || blob.type || 'image/jpeg', cacheControl: 'private, max-age=31536000' });
    remember(id, await S.getDownloadURL(r));
  } catch (e) { throw mapError(e); }
  return { id };
}

async function save({ filename, data }) {
  const blob = data instanceof Blob ? data : new Blob([data]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename || 'download';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function installClaude() {
  window.claude = {
    use: async function (name) {
      switch (name) {
        case 'user': return { email: userEmail, canEdit: async () => isEditor };
        case 'artifact':
          if (!isEditor) throw { code: 'not_granted' };
          return { publish };
        case 'assets':
          if (!isEditor) throw { code: 'not_granted' };
          // Removing a photo from a programme keeps the file, so older versions in
          // "history" can still be restored with their photos.
          return { upload, delete: async () => { } };
        case 'downloads': return { save };
        default: throw { code: 'not_declared' };
      }
    }
  };
}

/* ---------- Account chip and "updated elsewhere" notice ---------- */
function accountChip() {
  const c = document.createElement('div');
  c.id = 'ntdAcct';
  c.innerHTML = `<span>${esc(userEmail)}${isEditor ? '' : ' · view only'}</span>`;
  const b = document.createElement('button');
  b.textContent = 'Sign out';
  b.addEventListener('click', signOut);
  c.appendChild(b);
  document.body.appendChild(c);
}
function watchRemote() {
  F.onSnapshot(DATA_REF, d => {
    if (saving || !d.exists() || document.getElementById('ntdNew')) return;
    if (String(d.data().updated || '') === baseUpdated) return;
    const n = document.createElement('div');
    n.id = 'ntdNew';
    n.innerHTML = '<span>The dashboard was updated by someone else.</span>';
    const b = document.createElement('button');
    b.textContent = 'Reload';
    b.addEventListener('click', () => location.reload());
    n.appendChild(b);
    document.body.appendChild(n);
  }, () => { });
}

/* ---------- Start ---------- */
async function boot(user) {
  userEmail = String(user.email || '').toLowerCase();
  busy('Loading dashboard…');
  let snap;
  try {
    snap = await F.getDoc(DATA_REF);
  } catch (e) {
    if (e && e.code === 'permission-denied') return showDenied(userEmail);
    throw e;
  }
  isEditor = userEmail === OWNER_EMAIL.toLowerCase();
  if (!isEditor) {
    try {
      const a = await F.getDoc(ACCESS_REF);
      const editors = ((a.exists() && a.data().editors) || []).map(x => String(x).toLowerCase());
      isEditor = editors.includes(userEmail);
    } catch (e) { isEditor = false; }
  }
  if (!snap.exists()) {
    return showGate(`<p>Signed in as <b>${esc(userEmail)}</b>, but there is no dashboard data in Firebase yet.</p>
      <p>The owner needs to run the one-time import first.</p>`, [['Reload', () => location.reload()], ['Sign out', signOut, true]]);
  }
  const json = String(snap.data().json || '{}');
  baseUpdated = String(snap.data().updated || '');

  const ids = Array.from(new Set(Array.from(json.matchAll(/\/_blob\/([0-9a-f]{32})/g), m => m[1])));
  await preloadUrls(ids, (d, n) => busy(`Loading photos… ${d} / ${n}`));

  document.getElementById('app-data').textContent = json;
  installClaude();
  patchFetch();
  watchImages();
  const code = document.getElementById('app-script').textContent;
  const s = document.createElement('script');
  s.textContent = code;
  document.body.appendChild(s);
  started = true;
  gate.hidden = true;
  accountChip();
  watchRemote();
}

busy('Checking sign-in…');
A.getRedirectResult(auth).catch(e => showSignIn('Sign-in failed: ' + (e.code || e.message)));
A.onAuthStateChanged(auth, user => {
  if (started) { if (!user) location.reload(); return; }
  if (!user) return showSignIn();
  boot(user).catch(showError);
});
