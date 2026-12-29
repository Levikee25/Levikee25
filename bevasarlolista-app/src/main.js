// Közös bevásárlólista – Firebase PWA
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from 'firebase/auth';
import {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, addDoc, updateDoc, deleteDoc, setDoc, onSnapshot, query, orderBy, limit, writeBatch, serverTimestamp
} from 'firebase/firestore';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';

const CFG = window.APP_CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* ---------------- részlegek a bolti sorrendben ---------------- */
const SECTIONS = [
  { id: 'zold', floor: 'Felső szint', name: 'Zöldség, gyümölcs', kw: ['alma', 'korte', 'banan', 'narancs', 'mandarin', 'citrom', 'szolo', 'gyumolcs', 'zoldseg', 'hagyma', 'krumpli', 'pityoka', 'burgonya', 'paradicsom', 'paprika', 'uborka', 'repa', 'salata', 'kaposzta', 'gomba', 'olaj', 'cukkini', 'brokkoli', 'kivi', 'eper', 'dinnye', 'avokado', 'petrezselyem'] },
  { id: 'pek', name: 'Pékáru', kw: ['kenyer', 'kifli', 'zsemle', 'kalacs', 'pogacsa', 'bagett', 'croissant', 'buci', 'toast', 'perec', 'peksuti'] },
  { id: 'tej', name: 'Tejtermék, hűtős', kw: ['tej', 'joghurt', 'sajt', 'vaj', 'margarin', 'tojas', 'turo', 'tejszin', 'kefir', 'puding', 'mozzarella'] },
  { id: 'kave', name: 'Kávé, szárazáru', kw: ['kave', 'tea', 'griz', 'liszt', 'cukor', 'rizs', 'teszta', 'fuszer', 'zab', 'muzli', 'kakao', 'bors', 'olajbogyo', 'pehely'] },
  { id: 'konz', name: 'Konzerv, savanyúság', kw: ['konzerv', 'kompot', 'savany', 'bab', 'kukorica', 'borso', 'lekvar', 'tonhal', 'pastetom', 'befott'] },
  { id: 'papir', name: 'Papíráru', kw: ['papirtorlo', 'wc', 'toalettpapir', 'zsebkendo', 'szalveta', 'popsitorlo'] },
  { id: 'furdo', name: 'Fürdőszoba, pipere', kw: ['sampon', 'tusfurdo', 'szappan', 'fogkrem', 'fogkefe', 'szajviz', 'dezodor', 'borotva', 'balzsam', 'tampon', 'betet', 'vatta', 'krem', 'fogselyem', 'testapolo'] },
  { id: 'tiszt', name: 'Tisztítószer, illatosító', kw: ['mosogato', 'moso', 'oblito', 'tisztito', 'illatosito', 'hypo', 'szivacs', 'szemetes', 'zsak', 'ablak', 'sikal', 'folt'] },
  { id: 'hus', floor: 'Alsó szint', name: 'Hús, felvágott', kw: ['hus', 'csirke', 'serte', 'marha', 'daralt', 'kolbasz', 'szalami', 'sonka', 'virsli', 'szalonna', 'felvagott', 'parizsi', 'pulyka', 'karaj', 'comb'] },
  { id: 'udito', name: 'Üdítő', kw: ['udito', 'viz', 'szoda', 'cola', 'kola', 'juice', 'sor', 'nektar', 'szorp'] },
  { id: 'nasi', name: 'Nasi, édesség, szószok', kw: ['nasi', 'chips', 'csoki', 'keksz', 'edesseg', 'ketchup', 'majonez', 'mustar', 'spekulatius', 'cukorka', 'ropi', 'gumicukor', 'napolyi', 'szosz', 'torta', 'fagyi'] },
  { id: 'kassza', name: 'Kassza', kw: ['dohany', 'cigi', 'cigaretta', 'ongyujto', 'filter'] },
  { id: 'egyeb', name: 'Egyéb', kw: [] }
];
const SEC_IDS = new Set(SECTIONS.map(s => s.id));
const ORDER = ['kassza', 'konz', 'papir', 'nasi', 'tej', 'furdo', 'tiszt', 'hus', 'pek', 'kave', 'udito', 'zold'];
const guess = name => {
  const n = norm(name);
  for (const id of ORDER) if (SECTIONS.find(s => s.id === id).kw.some(k => n.includes(k))) return id;
  return 'egyeb';
};
const secOpts = v => SECTIONS.map(s => `<option value="${s.id}"${s.id === v ? ' selected' : ''}>${esc(s.name)}</option>`).join('');

/* ---------------- Firebase ---------------- */
if (!CFG.firebase || !CFG.firebase.apiKey || CFG.firebase.apiKey.startsWith('IDE_')) {
  document.body.innerHTML = '<div class="setup"><h1>Bevásárlólista</h1><p>Az app még nincs összekötve a Firebase-szel. Töltsd ki a <code>public/config.js</code> fájlt (lásd README.md).</p></div>';
  throw new Error('Missing Firebase config');
}
const app = initializeApp(CFG.firebase);
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
// Csak helyi teszteléshez (Firebase emulátor); élesben a config.js-ben nincs useEmulators.
if (CFG.useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  window.__testSignIn = (email, name) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name })));
}
const itemsCol = collection(db, 'items');
const tripsCol = collection(db, 'trips');

let me = null, items = [], trips = [], hide = false, view = 'list';
let unsubItems = null, unsubTrips = null, firstItems = true;
try { hide = localStorage.getItem('hide') === '1'; } catch (e) { }

/* ---------------- UI segédek ---------------- */
let toastT;
function toast(msg, undo) {
  $('toastMsg').textContent = msg;
  const b = $('toastBtn'); b.hidden = !undo;
  b.onclick = () => { undo(); $('toast').classList.remove('open'); };
  $('toast').classList.add('open'); clearTimeout(toastT);
  toastT = setTimeout(() => $('toast').classList.remove('open'), undo ? 6000 : 3500);
}
function ask(text, yesLabel) {
  return new Promise(res => {
    $('dlgText').textContent = text; $('yes').textContent = yesLabel;
    $('dlg').classList.add('open');
    $('yes').onclick = () => { $('dlg').classList.remove('open'); res(true); };
    $('no').onclick = () => { $('dlg').classList.remove('open'); res(false); };
  });
}
const firstName = u => (u && (u.displayName || u.email || '').split(/[\s@]/)[0]) || 'Valaki';
const fmtDate = ms => new Date(ms).toLocaleString('hu-HU', { month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });
function errMsg(e) {
  if (e && e.code === 'permission-denied') return 'Ez a fiók nincs engedélyezve ehhez a listához.';
  return 'Nem sikerült menteni. Ha nincs net, amint lesz, magától szinkronizál.';
}

/* ---------------- bejelentkezés ---------------- */
const provider = new GoogleAuthProvider();
$('loginBtn').onclick = async () => {
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) await signInWithRedirect(auth, provider);
    else $('loginErr').textContent = 'Nem sikerült a bejelentkezés: ' + (e.code || e.message);
  }
};
getRedirectResult(auth).catch(e => { $('loginErr').textContent = 'Nem sikerült a bejelentkezés: ' + (e.code || e.message); });
$('logoutBtn').onclick = async () => { if (await ask('Kijelentkezel?', 'Kijelentkezés')) signOut(auth); };

onAuthStateChanged(auth, u => {
  me = u;
  document.body.classList.toggle('in', !!u);
  unsubItems?.(); unsubTrips?.(); unsubItems = unsubTrips = null;
  if (!u) return;
  $('who').textContent = firstName(u);
  firstItems = true;
  unsubItems = onSnapshot(itemsCol, snap => {
    items = snap.docs.map(d => {
      const x = d.data();
      return { id: d.id, name: String(x.name ?? ''), sec: SEC_IDS.has(x.sec) ? x.sec : 'egyeb', note: x.note ? String(x.note) : '', done: !!x.done, by: String(x.by ?? ''), byUid: String(x.byUid ?? ''), at: Number(x.at) || 0 };
    });
    if (!firstItems) {
      const fromPartner = snap.docChanges().filter(c => c.type === 'added' && !c.doc.metadata.hasPendingWrites && c.doc.data().byUid && c.doc.data().byUid !== me.uid);
      if (fromPartner.length) notifyPartner(fromPartner.map(c => c.doc.data()));
    }
    firstItems = false;
    $('status').textContent = snap.metadata.fromCache ? 'Nincs kapcsolat – a változások szinkronizálódnak, amint lesz net.' : '';
    render();
  }, e => { $('status').textContent = errMsg(e); });
  unsubTrips = onSnapshot(query(tripsCol, orderBy('at', 'desc'), limit(60)), snap => {
    trips = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (view === 'history') renderHistory();
  }, () => { });
});

/* ---------------- értesítés a párod új tételeiről ---------------- */
let pendingNotes = [], noteT;
function notifyPartner(list) {
  pendingNotes.push(...list); clearTimeout(noteT);
  noteT = setTimeout(() => { const l = pendingNotes; pendingNotes = []; showPartnerNote(l); }, 1500);
}
function showPartnerNote(list) {
  const who = list[0].by || 'A párod';
  const names = list.map(x => x.name).slice(0, 5).join(', ') + (list.length > 5 ? '…' : '');
  const title = `${who} írt a listára`;
  toast(`${title}: ${names}`);
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    navigator.serviceWorker?.ready.then(r => r.showNotification(title, { body: names, icon: 'icons/icon-192.png', tag: 'lista', renotify: true })).catch(() => { });
  }
}
function updateNotifBtn() {
  const b = $('notifBtn');
  if (!('Notification' in window)) { b.hidden = true; return; }
  b.hidden = Notification.permission === 'granted';
}
$('notifBtn').onclick = async () => {
  const p = await Notification.requestPermission().catch(() => 'denied');
  updateNotifBtn();
  toast(p === 'granted' ? 'Értesítés bekapcsolva' : 'Az értesítést a telefon beállításaiban tudod engedélyezni.');
};
updateNotifBtn();

/* ---------------- lista kirajzolása ---------------- */
const tick = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function render() {
  let html = '', total = 0, got = 0;
  for (const s of SECTIONS) {
    const its = items.filter(i => i.sec === s.id).sort((a, b) => a.at - b.at);
    if (s.floor) html += `<div class="floor">${esc(s.floor)}</div>`;
    if (!its.length) continue;
    const d = its.filter(i => i.done).length; total += its.length; got += d;
    html += `<section class="sec${d === its.length ? ' all' : ''}"><h2>${esc(s.name)}<b>${d}/${its.length}</b></h2><ul>` +
      its.map(i => {
        const who = i.byUid && me && i.byUid !== me.uid && i.by ? `<span class="who">${esc(i.by)}</span>` : '';
        return `<li class="item${i.done ? ' done' : ''}" data-id="${esc(i.id)}" tabindex="0" role="checkbox" aria-checked="${i.done}">
          <span class="box">${tick}</span>
          <span class="lbl"><span>${esc(i.name)}</span>${who}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span>
          <button class="del" type="button" data-del="${esc(i.id)}" aria-label="Törlés">×</button></li>`;
      }).join('') + '</ul></section>';
  }
  if (!total) html += '<p class="emptyList">A lista üres. Írd be fent, mit kell venni, vagy fotózz le egy cetlit.</p>';
  $('list').innerHTML = html;
  $('count').textContent = `${got} / ${total}`;
  $('fill').style.width = (total ? got / total * 100 : 0) + '%';
  document.body.classList.toggle('hide', hide);
  $('hideBtn').classList.toggle('on', hide);
  $('hideBtn').textContent = hide ? 'Megvettek mutatása' : 'Megvettek elrejtése';
  $('doneBtn').hidden = !got;
  $('empty').hidden = !(total && got === total);
}

/* ---------------- írások ---------------- */
async function addItem(name, sec, note) {
  const data = { name: name.slice(0, 120), sec: SEC_IDS.has(sec) ? sec : guess(name), done: false, at: Date.now(), by: firstName(me), byUid: me.uid };
  if (note) data.note = note.slice(0, 120);
  try { await addDoc(itemsCol, data); } catch (e) { toast(errMsg(e)); }
}
function toggle(id) {
  const it = items.find(i => i.id === id); if (!it) return;
  it.done = !it.done; render();
  updateDoc(doc(itemsCol, id), { done: it.done }).catch(e => toast(errMsg(e)));
}
async function removeItem(id) {
  const it = items.find(i => i.id === id); if (!it) return;
  const { id: _, ...copy } = it;
  try { await deleteDoc(doc(itemsCol, id)); } catch (e) { toast(errMsg(e)); return; }
  toast(`„${it.name}” törölve`, () => setDoc(doc(itemsCol, id), copy).catch(e => toast(errMsg(e))));
}
async function finishTrip() {
  const bought = items.filter(i => i.done);
  if (!bought.length) return;
  if (!await ask(`Elmented a vásárlást (${bought.length} tétel) a korábbi vásárlások közé, és leveszed őket a listáról?`, 'Igen, kész')) return;
  const batch = writeBatch(db);
  batch.set(doc(tripsCol), {
    at: Date.now(), savedAt: serverTimestamp(), by: firstName(me), byUid: me.uid,
    items: bought.map(i => ({ name: i.name, sec: i.sec, note: i.note || '' }))
  });
  for (const i of bought) batch.delete(doc(itemsCol, i.id));
  try { await batch.commit(); toast('Elmentve a korábbi vásárlások közé'); } catch (e) { toast(errMsg(e)); }
}

/* ---------------- események ---------------- */
$('list').addEventListener('click', e => {
  const del = e.target.closest('[data-del]');
  if (del) { e.stopPropagation(); removeItem(del.dataset.del); return; }
  const it = e.target.closest('.item'); if (it) toggle(it.dataset.id);
});
$('list').addEventListener('keydown', e => {
  const it = e.target.closest('.item');
  if (it && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); toggle(it.dataset.id); }
});
$('hideBtn').onclick = () => { hide = !hide; try { localStorage.setItem('hide', hide ? '1' : '0'); } catch (e) { } render(); };
$('doneBtn').onclick = finishTrip;
const sel = $('newSec');
sel.innerHTML = secOpts('egyeb');
let secTouched = false;
$('newName').addEventListener('input', e => { if (!secTouched) sel.value = guess(e.target.value); });
sel.addEventListener('change', () => { secTouched = true; });
$('addForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('newName').value.trim(); if (!name) return;
  addItem(name, sel.value); $('newName').value = ''; secTouched = false; sel.value = 'egyeb'; $('newName').focus();
});

/* ---------------- fülek ---------------- */
function show(v) {
  view = v;
  $('tabList').classList.toggle('on', v === 'list'); $('tabHist').classList.toggle('on', v === 'history');
  $('listView').hidden = v !== 'list'; $('histView').hidden = v !== 'history';
  if (v === 'history') renderHistory();
}
$('tabList').onclick = () => show('list');
$('tabHist').onclick = () => show('history');

/* ---------------- korábbi vásárlások ---------------- */
function renderHistory() {
  if (!trips.length) { $('history').innerHTML = '<p class="emptyList">Még nincs elmentett vásárlás. Bevásárlás után nyomd meg a „Kész a bevásárlás” gombot.</p>'; return; }
  $('history').innerHTML = trips.map(t => {
    const its = Array.isArray(t.items) ? t.items : [];
    return `<details class="trip"><summary><b>${esc(fmtDate(Number(t.at) || 0))}</b><span>${its.length} tétel · ${esc(t.by || '')}</span></summary>
      <ul>${its.map((x, k) => `<li><span>${esc(x.name)}${x.note ? ` <small>${esc(x.note)}</small>` : ''}</span><button class="mini" type="button" data-trip="${esc(t.id)}" data-k="${k}">+ listára</button></li>`).join('')}</ul>
      <button class="btn" type="button" data-again="${esc(t.id)}">Mind vissza a listára</button></details>`;
  }).join('');
}
$('history').addEventListener('click', async e => {
  const one = e.target.closest('[data-trip]');
  const all = e.target.closest('[data-again]');
  const t = trips.find(x => x.id === (one?.dataset.trip || all?.dataset.again)); if (!t) return;
  const pick = one ? [t.items[Number(one.dataset.k)]] : t.items;
  const have = new Set(items.map(i => norm(i.name).trim()));
  const fresh = pick.filter(x => x && !have.has(norm(x.name).trim()));
  for (const x of fresh) await addItem(String(x.name), x.sec, x.note ? String(x.note) : '');
  toast(fresh.length ? `${fresh.length} tétel a listára került` : 'Ezek már rajta vannak a listán');
});

/* ---------------- fénykép → tételek (Gemini a Firebase AI Logicon át) ---------------- */
const MODELS = (CFG.aiModels && CFG.aiModels.length) ? CFG.aiModels : ['gemini-3.6-flash', 'gemini-3-flash', 'gemini-2.5-flash'];
const ai = getAI(app, { backend: new GoogleAIBackend() });
let found = [], stream = null;
const scan = $('scan');

function closeScan() { scan.hidden = true; scan.innerHTML = ''; found = []; $('galleryIn').value = ''; $('cameraIn').value = ''; }

async function shrink(blob) {
  const img = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => null);
  if (!img) return blob;
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise(r => c.toBlob(b => r(b || blob), 'image/jpeg', 0.85));
}
const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });

function buildPrompt() {
  return `A képen egy bevásárlólista van (kézzel írt cetli, nyomtatott lista vagy képernyőkép egy üzenetről). Olvasd ki belőle a megvásárolandó tételeket.
- A neveket nagy kezdőbetűvel, helyes magyar ékezetekkel írd (pl. "GYÜMÖLCS" -> "Gyümölcs").
- Ami zárójelben vagy megjegyzésként áll egy tétel mellett (márka, mennyiség, "neked is", "jó illatú"), az a note mezőbe kerüljön.
- Az áthúzott sorokat hagyd ki. Ha egy szó bizonytalan, írd a legvalószínűbb olvasatot, és a note-ba írd: "nem biztos".
- Minden tételhez válassz részleget ezek közül (csak az azonosítót add vissza):
${SECTIONS.map(s => `${s.id} = ${s.name}`).join('\n')}
Csak egy JSON tömböt adj vissza, pl.: [{"name":"Alma","note":"","sec":"zold"},{"name":"Tejföl","note":"20%-os","sec":"tej"}]
Ha a képen nincs bevásárlólista: []`;
}
async function readList(blob) {
  if (CFG.useEmulators && CFG.mockAI) return CFG.mockAI;
  const data = await toB64(await shrink(blob));
  let lastErr;
  for (const m of MODELS) {
    try {
      const model = getGenerativeModel(ai, { model: m, generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
      const res = await model.generateContent([buildPrompt(), { inlineData: { data, mimeType: 'image/jpeg' } }]);
      const text = res.response.text();
      const json = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1) || '[]');
      return Array.isArray(json) ? json : [];
    } catch (e) {
      lastErr = e;
      if (!/not.?found|404|not supported|unsupported/i.test(String(e && e.message))) throw e; // csak modell-hiánynál próbál másikat
    }
  }
  throw lastErr;
}

async function handlePhoto(blob) {
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  scan.hidden = false;
  scan.innerHTML = `<img alt="A lefotózott lista" src="${url}"><h3>Olvasom a listát…</h3><p class="msg">Ez pár másodperc.</p>`;
  scan.scrollIntoView({ behavior: 'smooth', block: 'start' });
  try {
    const res = await readList(blob);
    const have = new Set(items.map(i => norm(i.name).trim()));
    found = res.map(x => {
      const name = String(x?.name || '').trim().slice(0, 120);
      const dup = have.has(norm(name).trim());
      return { name, note: String(x?.note || '').trim().slice(0, 120), sec: SEC_IDS.has(x?.sec) ? x.sec : guess(name), on: !dup, dup };
    }).filter(x => x.name);
    if (!found.length) {
      scan.innerHTML = `<img alt="" src="${url}"><h3>Nem találtam tételeket a képen.</h3><p class="msg">Próbáld élesebben, egyenesen, jobb fényben.</p><div class="row"><button class="btn" type="button" data-x>Bezár</button></div>`;
      return;
    }
    scan.innerHTML = `<h3>${found.length} tételt találtam</h3><p class="msg">Vedd ki a pipát, amit nem kérsz, és javítsd a részleget, ha kell.</p><ul class="found">` +
      found.map((x, i) => `<li><input type="checkbox" data-i="${i}" ${x.on ? 'checked' : ''} aria-label="${esc(x.name)}"><span class="fn">${esc(x.name)}<small>${esc([x.note, x.dup ? 'már rajta van a listán' : ''].filter(Boolean).join(' · '))}</small></span><select data-s="${i}" aria-label="Részleg">${secOpts(x.sec)}</select></li>`).join('') +
      `</ul><div class="row"><button class="btn on" type="button" data-add>Hozzáadom</button><button class="btn" type="button" data-x>Mégse</button></div>`;
  } catch (e) {
    console.error(e);
    scan.innerHTML = `<h3>Nem sikerült beolvasni a képet.</h3><p class="msg">${esc(aiErr(e))}</p><div class="row"><button class="btn" type="button" data-x>Bezár</button></div>`;
  }
}
function aiErr(e) {
  const m = String(e && (e.message || e.code) || '');
  if (/quota|429|rate/i.test(m)) return 'Elfogyott a mai ingyenes keret, vagy túl sok kérés ment. Próbáld újra később.';
  if (/api.?key|permission|403|not enabled|has not been used/i.test(m)) return 'A Firebase AI Logic nincs bekapcsolva a projektben (lásd README).';
  if (!navigator.onLine) return 'Nincs internet.';
  return 'Próbáld újra. (' + m.slice(0, 120) + ')';
}
scan.addEventListener('change', e => {
  const c = e.target;
  if (c.dataset.i !== undefined) found[c.dataset.i].on = c.checked;
  if (c.dataset.s !== undefined) found[c.dataset.s].sec = c.value;
});
scan.addEventListener('click', async e => {
  if (e.target.closest('[data-x]')) { closeScan(); return; }
  const add = e.target.closest('[data-add]'); if (!add) return;
  add.disabled = true;
  const pick = found.filter(x => x.on);
  for (const x of pick) await addItem(x.name, x.sec, x.note);
  closeScan(); toast(`${pick.length} tétel hozzáadva a listához`);
});

/* galéria */
$('galleryBtn').onclick = () => $('galleryIn').click();
$('galleryIn').onchange = e => handlePhoto(e.target.files?.[0]);
$('cameraIn').onchange = e => handlePhoto(e.target.files?.[0]);

/* beépített kamera */
$('cameraBtn').onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia) { $('cameraIn').click(); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
  } catch (e) { $('cameraIn').click(); return; }
  $('video').srcObject = stream; $('cam').hidden = false;
};
function stopCam() { stream?.getTracks().forEach(t => t.stop()); stream = null; $('cam').hidden = true; $('video').srcObject = null; }
$('camClose').onclick = stopCam;
$('shutter').onclick = () => {
  const v = $('video'); if (!v.videoWidth) return;
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  c.toBlob(b => { stopCam(); handlePhoto(b); }, 'image/jpeg', 0.9);
};

/* ---------------- service worker (telepíthetőség, offline) ---------------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
render();
