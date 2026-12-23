// CLA Post Closing review (Matt Landsberg, Dec 23 2026): checks a scanned, signed closing package for missing signatures,
// initials, dates and notary stamps, and sorts its pages into the key documents. Supabase project "CLA Training".
// Rules from Matt: flag anything missing, ask a person about anything questionable, NEVER delete a document.
// So: there is no delete action here, the AI only labels pages, and a person decides every flag.
// Closing packages hold IDs and loan papers: every action needs a signed-in user who is on public.invites.
import postgres from "npm:postgres@3.4.4";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const MODEL = "claude-sonnet-5-5";
const MAX_TOKENS = 12000;
const PRICE_IN = 2.0, PRICE_OUT = 10.0;
const BUCKET = "title-review";
const RELAY_URL = "https://aqcervntopidtcazcmlv.supabase.co/functions/v1/claude-relay";
const RELAY_TOKEN = "0LuyYaZiw2TqIo6sDcojrSABf_5LLhsw";
const PART_PAGES = 20, MAX_PAGES = 600;
const CATS = ["buyer_alta", "seller_alta", "alta_both", "deed", "dot", "loan", "seller_docs", "buyer_id", "seller_id", "other"];

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3 });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);
class Denied extends Error {}

async function signedIn(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Denied("Sign in first.");
  const { data, error } = await sb.auth.getUser(token);
  const email = data?.user?.email;
  if (error || !email) throw new Denied("Your sign-in has expired. Sign in again.");
  const [inv] = await sql`select 1 from public.invites where lower(email) = lower(${email})`;
  if (!inv) throw new Denied("You are not on the access list for Post Closing. Ask John or Matt.");
  return email;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let body: any; try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  try {
    const email = await signedIn(req);
    switch (body.action) {
      case "create": return json(await create(body, email));
      case "run": return json(await run(body));
      case "status": return json(await status(body.id));
      case "get": return json(await get(body.id));
      case "save": return json(await save(body, email));
      case "reviewed": return json(await reviewed(body, email));
      case "list": return json(await list(body.q));
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    if (e instanceof Denied) return json({ error: e.message, denied: true }, 401);
    console.error(e); return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});

// The page splits the scan into 20-page parts (redrawn small) and uploads them, plus the untouched original when it fits.
async function create(b: any, email: string) {
  const pages = Number(b.pages) || 0;
  if (pages < 1) throw new Error("That PDF has no pages.");
  if (pages > MAX_PAGES) throw new Error(`That package has ${pages} pages. The limit is ${MAX_PAGES}. Split it in two and run each half.`);
  const nParts = Math.ceil(pages / PART_PAGES);
  const name = clip(b.name, 160) || "closing-package.pdf";
  const [r] = await sql`insert into title_review.post_closings (created_by, file_no, pages, status) values (${email}, ${clip(b.file_no, 60)}, ${pages}, 'uploading') returning id`;
  const up = async (path: string) => { const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(path); if (error) throw error; return { path, token: data.token }; };
  const original = b.store_original ? await up(`post-closing/${r.id}/original.pdf`) : null;
  const parts = [];
  for (let i = 0; i < nParts; i++) {
    const from = i * PART_PAGES + 1, to = Math.min(pages, (i + 1) * PART_PAGES);
    const u = await up(`post-closing/${r.id}/part-${String(i).padStart(3, "0")}.pdf`);
    await sql`insert into title_review.post_closing_parts (post_closing_id, idx, from_page, to_page, path) values (${r.id}, ${i}, ${from}, ${to}, ${u.path})`;
    parts.push({ idx: i, from, to, ...u });
  }
  await sql`update title_review.post_closings set original = ${sql.json({ path: original?.path ?? null, name, bytes: Number(b.bytes) || 0, stored: !!original })} where id = ${r.id}`;
  return { id: r.id, original, parts };
}

// Start (or retry) the parts that are waiting or failed. Each call handles up to 4 parts so one request never runs too long.
async function run(b: any) {
  await sql`update title_review.post_closing_parts set status = 'error', error = 'This part was cut off. It will be retried.' where post_closing_id = ${b.id} and status = 'running' and started_at < now() - interval '6 minutes'`;
  const parts = await sql`update title_review.post_closing_parts set status = 'running', started_at = now(), error = null
    where id in (select id from title_review.post_closing_parts where post_closing_id = ${b.id} and status in ('waiting','error') order by idx limit 4) returning id, idx, from_page, to_page, path`;
  if (parts.length) {
    await sql`update title_review.post_closings set status = 'running' where id = ${b.id}`;
    // @ts-ignore
    EdgeRuntime.waitUntil(Promise.all(parts.map((p: any) => runPart(b.id, p))));
  }
  return { started: parts.length };
}

async function runPart(pcId: string, p: any) {
  try {
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(p.path, 3600);
    if (error || !data?.signedUrl) throw new Error("A part of the scan didn't upload. Upload the package again.");
    const n = p.to_page - p.from_page + 1;
    const content = [
      { type: "document", source: { type: "url", url: data.signedUrl }, title: `Closing package pages ${p.from_page}-${p.to_page}` },
      { type: "text", text: pagePrompt(n) },
    ];
    const reqBody = JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, output_config: { effort: "medium" }, system: SYSTEM, messages: [{ role: "user", content }] });
    const ownKey = (Deno.env.get("ANTHROPIC_API_KEY") ?? "").trim();
    const resp = ownKey
      ? await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": ownKey, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: reqBody })
      : await fetch(RELAY_URL, { method: "POST", headers: { "x-cla-relay-token": RELAY_TOKEN, "content-type": "application/json" }, body: reqBody });
    const out: any = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(resp.status === 429 || resp.status >= 500 ? "Claude is busy right now. It will be retried." : `Claude returned an error (${resp.status}): ${clip(out?.error?.message, 200)}`);
    const text = (out.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
    const parsed = parseJson(text);
    if (!parsed || !Array.isArray(parsed.pages)) throw new Error("This part came back unreadable. It will be retried.");
    const seen = new Set<number>(); const pages = [];
    for (const g of parsed.pages) {
      const local = Number(g.p); if (!(local >= 1 && local <= n) || seen.has(local)) continue; seen.add(local);
      const st = (v: unknown) => ["ok", "missing", "unclear", "na"].includes(String(v)) ? String(v) : "unclear";
      pages.push({ page: p.from_page + local - 1, doc: clip(g.doc, 80) || "Unlabeled page", cat: CATS.includes(g.cat) ? g.cat : "other", isNew: !!g.new,
        sig: st(g.sig), ini: st(g.ini), date: st(g.date), notary: st(g.notary), note: clip(g.note, 240) });
    }
    // a page the AI skipped is never dropped: it is kept as "other" and sent to a person
    for (let local = 1; local <= n; local++) if (!seen.has(local)) pages.push({ page: p.from_page + local - 1, doc: "Page the AI did not label", cat: "other", isNew: true, sig: "unclear", ini: "na", date: "na", notary: "na", note: "The AI did not report on this page. Please look at it." });
    pages.sort((a, b) => a.page - b.page);
    const u = out.usage ?? {};
    const usage = { input_tokens: u.input_tokens ?? 0, output_tokens: u.output_tokens ?? 0, est_cost_usd: Math.round((((u.input_tokens ?? 0) * PRICE_IN + (u.output_tokens ?? 0) * PRICE_OUT) / 1e6) * 100) / 100 };
    await sql`update title_review.post_closing_parts set status = 'done', result = ${sql.json({ facts: parsed.facts ?? {}, pages })}, usage = ${sql.json(usage)}, completed_at = now() where id = ${p.id}`;
  } catch (e) {
    console.error("post-closing part failed", pcId, p.idx, e);
    await sql`update title_review.post_closing_parts set status = 'error', error = ${clip((e as Error)?.message ?? e, 500)}, completed_at = now() where id = ${p.id}`;
  }
  const [left] = await sql`select count(*) filter (where status <> 'done')::int as open from title_review.post_closing_parts where post_closing_id = ${pcId}`;
  if (left.open === 0) await finish(pcId);
}

// When every part is done: fill in the file number, buyer and address the AI read, unless a person already typed them.
async function finish(id: string) {
  const parts = await sql`select result from title_review.post_closing_parts where post_closing_id = ${id} order by idx`;
  const pick = (k: string) => { const c: Record<string, number> = {}; for (const p of parts) { const v = clip(([] as unknown[]).concat(p.result?.facts?.[k] ?? []).join(" and "), 200).trim(); if (v) c[v] = (c[v] ?? 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? ""; };
  await sql`update title_review.post_closings set status = 'done',
    file_no = coalesce(nullif(file_no, ''), ${pick("file_no")}), buyer = coalesce(nullif(buyer, ''), ${pick("buyers")}), address = coalesce(nullif(address, ''), ${pick("address")}) where id = ${id}`;
}

async function status(id: string) {
  const [r] = await sql`select id, status, pages from title_review.post_closings where id = ${id}`;
  if (!r) throw new Error("Package not found.");
  const parts = await sql`select idx, status, error from title_review.post_closing_parts where post_closing_id = ${id} order by idx`;
  return { ...r, parts };
}

async function get(id: string) {
  const [r] = await sql`select * from title_review.post_closings where id = ${id}`;
  if (!r) throw new Error("Package not found.");
  const parts = await sql`select idx, from_page, to_page, path, status, result, usage from title_review.post_closing_parts where post_closing_id = ${id} order by idx`;
  const sign = async (path: string | null) => path ? (await sb.storage.from(BUCKET).createSignedUrl(path, 3600)).data?.signedUrl ?? null : null;
  const pages = parts.flatMap((p: any) => p.result?.pages ?? []);
  const cost = Math.round(parts.reduce((s: number, p: any) => s + (p.usage?.est_cost_usd ?? 0), 0) * 100) / 100;
  const facts = { sellers: [...new Set(parts.flatMap((p: any) => ([] as string[]).concat(p.result?.facts?.sellers ?? [])))].slice(0, 6), lender: parts.map((p: any) => p.result?.facts?.lender).find(Boolean) ?? "" };
  return { package: { id: r.id, created_at: r.created_at, created_by: r.created_by, file_no: r.file_no, buyer: r.buyer, address: r.address, pages: r.pages, status: r.status,
      overrides: r.overrides, decisions: r.decisions, reviewed_by: r.reviewed_by, reviewed_at: r.reviewed_at, original_name: r.original?.name, cost },
    facts, pages, original_url: r.original?.stored ? await sign(r.original.path) : null,
    parts: await Promise.all(parts.map(async (p: any) => ({ idx: p.idx, from: p.from_page, to: p.to_page, status: p.status, url: await sign(p.path) }))) };
}

// A person's edits. Only adds or changes labels and decisions; nothing is ever removed from storage.
async function save(b: any, email: string) {
  const [r] = await sql`select overrides, decisions, reviewed_at from title_review.post_closings where id = ${b.id}`;
  if (!r) throw new Error("Package not found.");
  const overrides = { ...r.overrides }, decisions = { ...r.decisions };
  for (const [k, v] of Object.entries(b.overrides ?? {})) if (/^\d+$/.test(k) && CATS.includes(String(v))) overrides[k] = v;
  for (const [k, v] of Object.entries(b.decisions ?? {}) as [string, any][]) if (/^\d+$/.test(k) && ["ok", "fix"].includes(v?.decision)) decisions[k] = { decision: v.decision, note: clip(v.note, 500), by: email, at: new Date().toISOString() };
  await sql`update title_review.post_closings set overrides = ${sql.json(overrides)}, decisions = ${sql.json(decisions)},
    file_no = ${b.file_no === undefined ? sql`file_no` : clip(b.file_no, 60)}, buyer = ${b.buyer === undefined ? sql`buyer` : clip(b.buyer, 200)}, address = ${b.address === undefined ? sql`address` : clip(b.address, 240)} where id = ${b.id}`;
  return { ok: true, overrides, decisions };
}

async function reviewed(b: any, email: string) {
  const [r] = await sql`select file_no, buyer, address, decisions, status from title_review.post_closings where id = ${b.id}`;
  if (!r) throw new Error("Package not found.");
  if (r.status !== "done") throw new Error("The review is still running.");
  if (!clip(r.file_no, 60).trim() || !clip(r.buyer, 200).trim() || !clip(r.address, 240).trim()) throw new Error("Add the file number, buyer name and address first.");
  const parts = await sql`select result from title_review.post_closing_parts where post_closing_id = ${b.id}`;
  const open = parts.flatMap((p: any) => p.result?.pages ?? []).filter((g: any) => ["sig", "ini", "date", "notary"].some((k) => g[k] === "missing" || g[k] === "unclear") && !r.decisions?.[String(g.page)]);
  if (open.length) throw new Error(`${open.length} flagged page${open.length === 1 ? " still needs" : "s still need"} a decision (page ${open.slice(0, 5).map((g: any) => g.page).join(", ")}${open.length > 5 ? "…" : ""}).`);
  await sql`update title_review.post_closings set reviewed_by = ${email}, reviewed_at = now() where id = ${b.id}`;
  return { ok: true };
}

async function list(q: unknown) {
  const s = clip(q, 80).trim(), like = `%${s.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await sql`select id, created_at, created_by, file_no, buyer, address, pages, status, reviewed_by, reviewed_at from title_review.post_closings
    where ${s ? sql`(file_no ilike ${like} or buyer ilike ${like} or address ilike ${like})` : sql`true`} order by created_at desc limit 60`;
  return { packages: rows };
}

const SYSTEM = `You are a post-closing reviewer at CLA Title & Escrow (Maryland, DC, Virginia, Florida) checking a scanned closing package that the buyers and sellers signed at settlement.
You look at each page as a picture. You only report what you can see. You never guess.
Your two jobs for every page:
1. Say what document the page belongs to and which CLA folder it goes in.
2. Say whether everything that should be signed, initialed, dated or notarized on that page is filled in.
Rules:
- "ok" means you can see it is filled in. "missing" means there is a blank line, box or notary block that clearly should have been completed and is empty. "unclear" means you cannot tell (faint scan, cut-off page, a line that may not apply to this deal, a second borrower line when you cannot tell if there is a second borrower). "na" means the page has nothing of that kind.
- When in doubt, use "unclear". A person will look at every "missing" and "unclear" page. Never mark "ok" unless you see ink or a stamp.
- Lines meant for the lender, the settlement agent, a witness that is not required, or a recorder's office are not the buyer's or seller's to sign: do not mark those missing; use "unclear" only if it matters and you cannot tell.
- Notary: a notarized document needs the notary's signature AND seal/stamp AND the date/commission expiration in the acknowledgment. If any is missing, notary is "missing" and say which in the note.
- Initials: only where the page has initial lines or boxes (for example the bottom of each page of a note or deed of trust).
- Never repeat Social Security numbers, account numbers, ID numbers or dates of birth in your answer.`;

function pagePrompt(n: number) {
  return `This PDF is ${n} page${n === 1 ? "" : "s"} from the middle of a larger closing package, so a document may start before it or continue after it.
Return ONLY one JSON object, no other text:
{"facts":{"file_no":"CLA file number if printed, e.g. MD-26-33056","buyers":["full names"],"sellers":["full names"],"address":"property street, city, state zip","lender":""},
"pages":[{"p":1,"doc":"short document title, e.g. Deed of Trust, Promissory Note, Owner's Affidavit","cat":"one folder code","new":true,"sig":"ok|missing|unclear|na","ini":"ok|missing|unclear|na","date":"ok|missing|unclear|na","notary":"ok|missing|unclear|na","note":"only if something is missing or unclear: what and where on the page, one short sentence"}]}
Give exactly one entry for every page, p = 1 to ${n} in order. "new" is true when the page is the first page of a document.
Leave a fact empty if it is not printed on these pages.
Folder codes:
- buyer_alta: ALTA settlement statement, buyer/borrower version. seller_alta: seller version. alta_both: one combined ALTA statement signed by both sides.
- deed: the deed transferring the property (with its intake sheet and any exhibit or affidavit recorded with it).
- dot: the deed of trust or mortgage and its riders.
- loan: every other lender document (note, Closing Disclosure, loan application, lender disclosures, first payment letter, escrow papers, compliance agreements, lender affidavits).
- seller_docs: seller compliance papers (owner's/seller's affidavit, 1099-S form, W-9, state residency or withholding forms, FIRPTA, payoff or HELOC close-out letters, seller's power of attorney, entity or estate papers for the seller).
- buyer_id: photo ID of a buyer/borrower. seller_id: photo ID of a seller.
- other: anything else (title company forms the buyer signs, privacy notices, survey, cover sheets, blank pages).`;
}

function parseJson(t: string) {
  try { return JSON.parse(t); } catch { /* */ }
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (m) { try { return JSON.parse(m[1]); } catch { /* */ } }
  const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* */ } }
  return null;
}
