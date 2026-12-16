// CLA Title Review: follow-up tracking on checklist items (John, Dec 16 2026).
// Who is working on an item, what it is waiting on, a follow-up date and notes, shared by the whole team.
// Kept as its own small function so the review function does not have to change.
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3 });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const clip = (s: unknown, n: number) => String(s ?? "").trim().slice(0, n);
const STATUS = ["open", "working", "waiting", "done"];
const LABEL: Record<string, string> = { open: "Not started", working: "Working on it", waiting: "Waiting", done: "Done" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  try {
    switch (b.action) {
      case "get": return json(await getTracking(b.review_id));
      case "set": return json(await setTracking(b));
      case "note": return json(await addNote(b));
      case "summary": return json(await summary(b.ids));
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});

async function getTracking(reviewId: string) {
  if (!UUID.test(String(reviewId))) throw new Error("Open a review first.");
  const items = await sql`select finding_id, status, owner, waiting_on, to_char(follow_up, 'YYYY-MM-DD') as follow_up, updated_by, updated_at
                          from title_review.tracking where review_id = ${reviewId}`;
  const notes = await sql`select id, finding_id, note, by_name, auto, created_at from title_review.tracking_notes
                          where review_id = ${reviewId} order by created_at`;
  return { items, notes };
}

async function setTracking(b: any) {
  const by = clip(b.by, 80);
  if (!by) throw new Error("Type your name at the top first.");
  if (!UUID.test(String(b.review_id)) || !clip(b.finding_id, 20)) throw new Error("Missing item.");
  const fid = clip(b.finding_id, 20);
  const [rev] = await sql`select id from title_review.reviews where id = ${b.review_id}`;
  if (!rev) throw new Error("Review not found.");
  const [old] = await sql`select status, owner, waiting_on, to_char(follow_up, 'YYYY-MM-DD') as follow_up from title_review.tracking
                          where review_id = ${b.review_id} and finding_id = ${fid}`;
  const status = STATUS.includes(b.status) ? b.status : (old?.status ?? "open");
  // owner: an explicit value wins; starting work on an item nobody owns makes you the owner.
  let owner = b.owner !== undefined ? clip(b.owner, 80) : (old?.owner ?? "");
  if (!owner && (status === "working" || status === "waiting")) owner = by;
  const waitingOn = status === "waiting" ? (b.waiting_on !== undefined ? clip(b.waiting_on, 120) : (old?.waiting_on ?? "")) : "";
  let followUp: string | null = b.follow_up !== undefined ? (/^\d{4}-\d{2}-\d{2}$/.test(String(b.follow_up)) ? String(b.follow_up) : null) : (old?.follow_up ?? null);
  if (status === "done") followUp = null;
  await sql`insert into title_review.tracking (review_id, finding_id, status, owner, waiting_on, follow_up, updated_by, updated_at)
            values (${b.review_id}, ${fid}, ${status}, ${owner || null}, ${waitingOn || null}, ${followUp}, ${by}, now())
            on conflict (review_id, finding_id) do update set status = excluded.status, owner = excluded.owner, waiting_on = excluded.waiting_on,
              follow_up = excluded.follow_up, updated_by = excluded.updated_by, updated_at = now()`;
  // Keep a history line for each real change, so anyone can see what happened and when.
  const changes: string[] = [];
  if ((old?.status ?? "open") !== status) changes.push(`marked this ${LABEL[status]}${status === "waiting" && waitingOn ? " on " + waitingOn : ""}`);
  else if (status === "waiting" && (old?.waiting_on ?? "") !== waitingOn && waitingOn) changes.push(`is now waiting on ${waitingOn}`);
  if ((old?.owner ?? "") !== owner && owner) changes.push(owner === by ? "took this item" : `assigned this to ${owner}`);
  if ((old?.follow_up ?? null) !== followUp && followUp) changes.push(`set follow-up for ${followUp}`);
  if (changes.length) {
    await sql`insert into title_review.tracking_notes (review_id, finding_id, note, by_name, auto)
              values (${b.review_id}, ${fid}, ${changes.join("; ")}, ${by}, true)`;
  }
  if (clip(b.note, 2000)) {
    await sql`insert into title_review.tracking_notes (review_id, finding_id, note, by_name) values (${b.review_id}, ${fid}, ${clip(b.note, 2000)}, ${by})`;
  }
  return getTracking(b.review_id);
}

async function addNote(b: any) {
  const by = clip(b.by, 80);
  if (!by) throw new Error("Type your name at the top first.");
  if (!UUID.test(String(b.review_id)) || !clip(b.finding_id, 20)) throw new Error("Missing item.");
  if (!clip(b.note, 2000)) throw new Error("Type the note first.");
  const [rev] = await sql`select id from title_review.reviews where id = ${b.review_id}`;
  if (!rev) throw new Error("Review not found.");
  await sql`insert into title_review.tracking_notes (review_id, finding_id, note, by_name) values (${b.review_id}, ${clip(b.finding_id, 20)}, ${clip(b.note, 2000)}, ${by})`;
  return getTracking(b.review_id);
}

// For Past reviews: who is on each file and how many items are still open.
async function summary(ids: unknown) {
  const list = Array.isArray(ids) ? ids.filter((x) => typeof x === "string" && UUID.test(x)).slice(0, 80) : [];
  if (!list.length) return { reviews: [] };
  const rows = await sql`
    select review_id,
           count(*) filter (where status = 'working') as working,
           count(*) filter (where status = 'waiting') as waiting,
           count(*) filter (where status = 'done') as done,
           array_remove(array_agg(distinct owner) filter (where status in ('working','waiting')), null) as owners,
           to_char(min(follow_up) filter (where status <> 'done'), 'YYYY-MM-DD') as next_follow_up
    from title_review.tracking where review_id = any(${list}::uuid[]) group by review_id`;
  return { reviews: rows };
}
