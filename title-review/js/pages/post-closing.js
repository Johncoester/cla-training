/* post-closing.js : the Post Closing Review screen (Matt Landsberg, Dec 23 2026). Talks to the post-closing service.
 * The scan is cut into 20-page parts in the browser (each page redrawn as a small picture) so the AI can read a long package;
 * the untouched original is stored too when it is under the storage limit. Nothing is ever deleted. */
import { PDFDocument } from 'https://esm.sh/pdf-lib@1.17.1';
import { FOLDERS, CATEGORY_NAMES, groupDocuments, folderPages, flagsFor, safeName } from '../data/post-closing-sort.js?v=202612231300';

const CFG = { url: 'https://upkrpewcsvfltqwmxmjs.supabase.co', key: 'sb_publishable_L1f8ADmFXkPqsSGvLMibDA_6uah2q6v' };
const FN = CFG.url + '/functions/v1/post-closing', BUCKET = 'title-review';
const PART_PAGES = 20, ORIGINAL_LIMIT = 48 * 1024 * 1024, TARGET_WIDTH = 1275, QUALITY = 0.6;
const sb = window.supabase.createClient(CFG.url, CFG.key);
const pdfjs = window.pdfjsLib; pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const show = (id, on) => $(id).classList.toggle('hidden', !on);
const params = new URLSearchParams(location.search);
let session = null, data = null, docs = [];

async function api(action, body = {}) {
  const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action, ...body }) });
  let out = {}; try { out = await r.json(); } catch (e) { /* */ }
  if (out.denied) { showSignIn(out.error); throw new Error(out.error); }
  if (!r.ok || out.error) throw new Error(out.error || "The post-closing service didn't answer. Wait a moment and refresh.");
  return out;
}

/* ---------- sign-in ---------- */
function showSignIn(msg) { show('#home', false); show('#pkg', false); show('#signin', true); $('#status').textContent = msg || ''; }
$('#sendLink').onclick = async () => {
  const email = $('#email').value.trim(); if (!email) return;
  $('#signMsg').textContent = 'Sending…';
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href } });
  $('#signMsg').textContent = error ? (/not_invited|invite/i.test(error.message) ? "That email isn't on the access list. Ask John or Matt." : /rate|too many/i.test(error.message) ? 'Too many sign-in emails right now. Wait a few minutes and try once.' : error.message) : 'Check your email for the sign-in link.';
};
async function start() {
  session = (await sb.auth.getSession()).data.session;
  sb.auth.onAuthStateChange((_e, s) => { session = s; });
  if (!session) return showSignIn('');
  $('#me').textContent = '· ' + session.user.email;
  try { if (params.get('id')) await openPackage(params.get('id')); else await openHome(); }
  catch (e) { $('#status').textContent = e.message; }
}

/* ---------- home: upload and search ---------- */
async function openHome() { show('#home', true); $('#status').textContent = ''; await search(''); }
let qTimer; $('#q').addEventListener('input', (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => search(e.target.value), 300); });
async function search(q) {
  const { packages } = await api('list', { q });
  $('#past').innerHTML = packages.length ? packages.map((p) => `<li><a href="?id=${p.id}"><b>${esc(p.file_no || 'No file number yet')}</b></a> · ${esc(p.buyer || 'buyer not set')} · ${esc(p.address || 'address not set')}
    <span class="note"> · ${p.pages} pages · ${new Date(p.created_at).toLocaleDateString()} · ${p.reviewed_at ? 'review complete' : p.status === 'done' ? 'needs review' : p.status}</span></li>`).join('') : '<li class="note">Nothing found.</li>';
}
const progress = (msg, pct) => { $('#workMsg').textContent = msg; if (pct != null) $('#workBar').value = pct; };
const toBlob = (canvas) => new Promise((res, rej) => canvas.toBlob((b) => (b ? b.arrayBuffer().then(res, rej) : rej(new Error("A page couldn't be redrawn."))), 'image/jpeg', QUALITY));

$('#go').onclick = async () => {
  const file = $('#pdf').files[0];
  if (!file) { $('#status').textContent = 'Choose the scanned package first.'; return; }
  $('#go').disabled = true; show('#work', true); $('#status').textContent = '';
  try {
    progress('Opening the PDF…', 0);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const src = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    const made = await api('create', { pages: src.numPages, name: file.name, bytes: file.size, file_no: $('#fileNo').value.trim(), store_original: file.size <= ORIGINAL_LIMIT });
    const upload = async (u, blob) => { const { error } = await sb.storage.from(BUCKET).uploadToSignedUrl(u.path, u.token, blob, { contentType: 'application/pdf' }); if (error) throw new Error("A file didn't upload. Check your connection and try again."); };
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    for (const part of made.parts) {
      const out = await PDFDocument.create();
      for (let n = part.from; n <= part.to; n++) {
        progress(`Preparing page ${n} of ${src.numPages}…`, Math.round((n / src.numPages) * 60));
        const page = await src.getPage(n), base = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: Math.min(2, TARGET_WIDTH / Math.min(base.width, base.height)) });
        canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const jpg = await out.embedJpg(await toBlob(canvas));
        out.addPage([base.width, base.height]).drawImage(jpg, { x: 0, y: 0, width: base.width, height: base.height });
      }
      await upload(part, new Blob([await out.save()], { type: 'application/pdf' }));
    }
    if (made.original) { progress('Saving the original scan…', 65); await upload(made.original, new Blob([bytes], { type: 'application/pdf' })); }
    await runAll(made.id, made.parts.length);
    location.href = '?id=' + made.id;
  } catch (e) { $('#status').textContent = e.message; show('#work', false); }
  $('#go').disabled = false;
};

// Parts are checked four at a time. A failed part is retried up to three more times.
async function runAll(id, total) {
  let rounds = 0;
  for (let i = 0; i < 400; i++) {
    const st = await api('status', { id });
    const n = (s) => st.parts.filter((p) => p.status === s).length;
    progress(`Checking pages: ${n('done')} of ${total} sections done…`, 65 + Math.round((n('done') / total) * 35));
    if (n('done') === total) return;
    if (!n('running')) {
      if (!n('waiting') && ++rounds > 4) throw new Error(`${n('error')} section(s) could not be checked: ${st.parts.find((p) => p.status === 'error')?.error || ''} Open the package from the list and click Retry.`);
      await api('run', { id });
    }
    await sleep(5000);
  }
  throw new Error('The review is taking too long. Open the package from the list later.');
}

/* ---------- one package ---------- */
async function openPackage(id) {
  data = await api('get', { id });
  const p = data.package;
  if (p.status !== 'done') {
    show('#home', false); $('#status').innerHTML = `This package has not finished checking. <button class="btn" id="retry" type="button">Continue checking</button>`;
    $('#retry').onclick = async () => { show('#home', true); show('#work', true); $('#go').disabled = true; try { await runAll(id, data.parts.length); location.reload(); } catch (e) { $('#status').textContent = e.message; } };
    return;
  }
  $('#status').textContent = ''; show('#pkg', true);
  $('#lFile').value = p.file_no || ''; $('#lBuyer').value = p.buyer || ''; $('#lAddr').value = p.address || '';
  $('#meta').textContent = `${p.pages} pages · uploaded ${new Date(p.created_at).toLocaleString()} by ${p.created_by}` + (data.facts.sellers.length ? ` · seller: ${data.facts.sellers.join(', ')}` : '') + (data.facts.lender ? ` · lender: ${data.facts.lender}` : '') + (data.original_url ? '' : ' · the original was too large to store, so folders use the redrawn pages');
  draw();
}
function draw() {
  const p = data.package;
  docs = groupDocuments(data.pages, p.overrides);
  const flags = flagsFor(data.pages, p.decisions), open = flags.filter((f) => !f.decision).length;
  $('#flagCount').textContent = flags.length ? `${open} of ${flags.length} still need a decision` : '';
  $('#flags').innerHTML = flags.length ? flags.map((f) => `<div class="flag" data-page="${f.page}">
      <div class="hd"><b>Page ${f.page}</b> <span>${esc(f.doc)}</span> ${f.items.map((i) => `<span class="pill ${i.state === 'missing' ? 'miss' : 'unc'}">${esc(i.what)} ${i.state === 'missing' ? 'missing' : 'unclear'}</span>`).join(' ')}
        ${f.decision ? `<span class="pill ${f.decision.decision === 'ok' ? 'good' : 'fixp'}">${f.decision.decision === 'ok' ? 'OK as is' : 'Needs fixing'}</span>` : ''}</div>
      ${f.note ? `<p>${esc(f.note)}</p>` : ''}${f.decision ? `<p class="note">${esc(f.decision.by)}${f.decision.note ? ': ' + esc(f.decision.note) : ''}</p>` : ''}
      <div class="bar"><button class="btn ghost" data-view="${f.page}" type="button">View page</button><input class="in" placeholder="Note (optional)" style="flex:1 1 160px">
        <button class="btn" data-dec="ok" type="button">It's fine</button><button class="btn" data-dec="fix" type="button">Needs fixing</button></div></div>`).join('')
    : '<p class="note">No missing signatures, initials, dates or notary stamps were found. Still glance through the package before you rely on that.</p>';
  $('#docs').innerHTML = docs.map((d) => `<tr><td>${d.from === d.to ? d.from : d.from + '–' + d.to}</td><td>${esc(d.title)}${d.changed ? ' <span class="note">(moved by a person)</span>' : ''}</td>
      <td><select data-doc="${d.from}">${Object.entries(CATEGORY_NAMES).map(([k, v]) => `<option value="${k}"${k === d.cat ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></td>
      <td><button class="btn ghost" data-view="${d.from}" type="button">View</button></td></tr>`).join('');
  $('#folders').innerHTML = FOLDERS.map(([k, name]) => { const n = folderPages(docs, k).length; return `<button type="button" data-folder="${k}" ${n ? '' : 'disabled'}><b>${esc(name)}</b><small>${n ? n + ' page' + (n === 1 ? '' : 's') : 'not found in this package'}</small></button>`; }).join('')
    + `<button type="button" data-folder="all"><b>Entire Closing Package</b><small>${p.pages} pages</small></button>`;
  show('#doneTag', !!p.reviewed_at); $('#doneTag').className = 'pill good' + (p.reviewed_at ? '' : ' hidden'); $('#doneTag').textContent = p.reviewed_at ? `Review complete · ${p.reviewed_by}` : '';
}
const labelBody = () => ({ file_no: $('#lFile').value.trim(), buyer: $('#lBuyer').value.trim(), address: $('#lAddr').value.trim() });
async function save(extra, msgEl) {
  const out = await api('save', { id: data.package.id, ...labelBody(), ...extra });
  Object.assign(data.package, labelBody(), { overrides: out.overrides, decisions: out.decisions }); if (msgEl) $(msgEl).textContent = 'Saved.'; draw();
}
$('#saveLabel').onclick = () => save({}, '#labelMsg').catch((e) => { $('#labelMsg').textContent = e.message; });
$('#markDone').onclick = async () => { try { await save({}); await api('reviewed', { id: data.package.id }); data.package.reviewed_at = new Date().toISOString(); data.package.reviewed_by = session.user.email; draw(); $('#doneMsg').textContent = 'Marked complete.'; } catch (e) { $('#doneMsg').textContent = e.message; } };
document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.view) view(Number(t.dataset.view));
  if (t.dataset.dec) { const box = t.closest('.flag'); save({ decisions: { [box.dataset.page]: { decision: t.dataset.dec, note: box.querySelector('input').value } } }).catch((err) => { $('#status').textContent = err.message; }); }
  if (t.dataset.folder) download(t.dataset.folder).catch((err) => { $('#dlMsg').textContent = err.message; });
});
document.addEventListener('change', (e) => { if (e.target.dataset.doc) save({ overrides: { [e.target.dataset.doc]: e.target.value } }).catch((err) => { $('#status').textContent = err.message; }); });

/* ---------- where a page lives: the stored original, or else the 20-page parts ---------- */
const cache = {};
const bytesOf = (url) => (cache[url] ||= fetch(url).then((r) => { if (!r.ok) throw new Error("The file link expired. Refresh the page."); return r.arrayBuffer(); }));
function source(page) {
  if (data.original_url) return { url: data.original_url, index: page - 1 };
  const part = data.parts.find((x) => page >= x.from && page <= x.to);
  return { url: part.url, index: page - part.from };
}
let viewing = 0;
async function view(page) {
  if (page < 1 || page > data.package.pages) return;
  viewing = page; show('#viewer', true); $('#vTitle').textContent = `Page ${page} of ${data.package.pages}`;
  const s = source(page), doc = await (cache['js:' + s.url] ||= bytesOf(s.url).then((b) => pdfjs.getDocument({ data: new Uint8Array(b.slice(0)) }).promise));
  if (viewing !== page) return;
  const pg = await doc.getPage(s.index + 1), vp = pg.getViewport({ scale: 1.6 }), c = $('#vCanvas');
  c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
}
$('#vClose').onclick = () => { viewing = 0; show('#viewer', false); }; $('#vPrev').onclick = () => view(viewing - 1); $('#vNext').onclick = () => view(viewing + 1);

async function download(folder) {
  const p = data.package, name = folder === 'all' ? 'Entire Closing Package' : FOLDERS.find((f) => f[0] === folder)[1];
  const pages = folder === 'all' ? Array.from({ length: p.pages }, (_, i) => i + 1) : folderPages(docs, folder);
  if (!pages.length) return;
  $('#dlMsg').textContent = `Building ${name}…`;
  let blob;
  if (folder === 'all' && data.original_url) blob = new Blob([await bytesOf(data.original_url)], { type: 'application/pdf' });   // the untouched scan
  else {
    const out = await PDFDocument.create(), loaded = {};
    for (const n of pages) {
      const s = source(n), doc = await (loaded[s.url] ||= bytesOf(s.url).then((b) => PDFDocument.load(b, { ignoreEncryption: true })));
      const [copy] = await out.copyPages(doc, [s.index]); out.addPage(copy);
    }
    blob = new Blob([await out.save()], { type: 'application/pdf' });
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = safeName([p.file_no || $('#lFile').value, p.buyer, name].filter(Boolean).join(' - ')) + '.pdf';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  $('#dlMsg').textContent = `${name} downloaded (${pages.length} pages).`;
}

start();
