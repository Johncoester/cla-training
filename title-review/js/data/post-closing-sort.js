/* Post Closing: turns the AI's page-by-page labels into documents, folders and flags (Matt Landsberg, Dec 23 2026).
 * No page is ever dropped: every page lands in exactly one document, and "Entire Closing Package" always holds all of them. */
export const FOLDERS = [
  ['buyer_alta', 'Buyer ALTA'], ['seller_alta', 'Seller ALTA'], ['deed', 'Signed Deed'], ['dot', 'Signed DOT'], ['loan', 'Loan Package'],
  ['seller_docs', 'Seller Compliance Docs'], ['buyer_id', 'Buyer ID'], ['seller_id', 'Seller ID']
];
export const CATEGORY_NAMES = { buyer_alta: 'Buyer ALTA', seller_alta: 'Seller ALTA', alta_both: 'ALTA (buyer and seller together)', deed: 'Signed Deed', dot: 'Signed DOT', loan: 'Loan Package',
  seller_docs: 'Seller Compliance Docs', buyer_id: 'Buyer ID', seller_id: 'Seller ID', other: 'Other (entire package only)' };
const CHECKS = [['sig', 'Signature'], ['ini', 'Initials'], ['date', 'Date'], ['notary', 'Notary stamp']];

/** pages: [{page, doc, cat, isNew, ...}] in any order. overrides: {"<first page>": cat}. Returns documents in page order. */
export function groupDocuments(pages, overrides = {}) {
  const sorted = [...pages].sort((a, b) => a.page - b.page), docs = [];
  for (const p of sorted) {
    const last = docs[docs.length - 1];
    if (!last || p.isNew || p.cat !== last.aiCat || p.page !== last.to + 1) docs.push({ from: p.page, to: p.page, title: p.doc, aiCat: p.cat, pages: [p.page] });
    else { last.to = p.page; last.pages.push(p.page); }
  }
  for (const d of docs) { d.cat = overrides[String(d.from)] || d.aiCat; d.changed = d.cat !== d.aiCat; }
  return docs;
}

/** Page numbers for one folder. A combined ALTA goes into both the buyer and the seller folder. */
export function folderPages(docs, folder) {
  const want = (c) => c === folder || (c === 'alta_both' && (folder === 'buyer_alta' || folder === 'seller_alta'));
  return docs.filter((d) => want(d.cat)).flatMap((d) => d.pages);
}

/** Pages where something is missing or the AI could not tell. decisions: {"<page>": {decision}}. */
export function flagsFor(pages, decisions = {}) {
  return [...pages].sort((a, b) => a.page - b.page).map((p) => {
    const items = CHECKS.filter(([k]) => p[k] === 'missing' || p[k] === 'unclear').map(([k, name]) => ({ what: name, state: p[k] }));
    return items.length ? { page: p.page, doc: p.doc, items, note: p.note || '', decision: decisions[String(p.page)] || null } : null;
  }).filter(Boolean);
}

export const safeName = (s) => String(s || '').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim();
