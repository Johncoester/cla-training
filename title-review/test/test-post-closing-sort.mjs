// Run: node title-review/test/test-post-closing-sort.mjs
import assert from 'node:assert';
import { groupDocuments, folderPages, flagsFor, safeName, FOLDERS } from '../js/data/post-closing-sort.js';
const pg = (page, doc, cat, isNew, o = {}) => ({ page, doc, cat, isNew, sig: 'na', ini: 'na', date: 'na', notary: 'na', note: '', ...o });
const pages = [
  pg(1, 'ALTA Settlement Statement', 'alta_both', true, { sig: 'ok' }), pg(2, 'ALTA Settlement Statement', 'alta_both', false),
  pg(3, 'Deed', 'deed', true, { sig: 'ok', notary: 'missing', note: 'No notary seal.' }), pg(4, 'Deed', 'deed', false),
  pg(5, 'Deed of Trust', 'dot', true, { ini: 'unclear' }), pg(6, 'Deed of Trust', 'dot', false, { ini: 'ok' }),
  pg(7, 'Promissory Note', 'loan', true, { sig: 'ok' }), pg(8, 'Closing Disclosure', 'loan', true, { sig: 'missing' }),
  pg(9, "Owner's Affidavit", 'seller_docs', true, { sig: 'ok', notary: 'ok' }), pg(10, 'Driver license', 'buyer_id', true), pg(11, 'Privacy notice', 'other', true)];
let docs = groupDocuments([...pages].reverse());   // order must not matter
assert.equal(docs.length, 8); assert.deepEqual(docs[0].pages, [1, 2]); assert.equal(docs[3].title, 'Promissory Note');
// every page is in exactly one document: nothing dropped, nothing doubled
assert.deepEqual(docs.flatMap((d) => d.pages), pages.map((p) => p.page));
// a combined ALTA goes into both ALTA folders
assert.deepEqual(folderPages(docs, 'buyer_alta'), [1, 2]); assert.deepEqual(folderPages(docs, 'seller_alta'), [1, 2]);
assert.deepEqual(folderPages(docs, 'loan'), [7, 8]); assert.deepEqual(folderPages(docs, 'seller_id'), []);
// "other" pages are in no folder but still in the package
assert.ok(!FOLDERS.some(([k]) => folderPages(docs, k).includes(11)));
// a person moves the privacy notice into the loan package
docs = groupDocuments(pages, { 11: 'loan' }); assert.deepEqual(folderPages(docs, 'loan'), [7, 8, 11]); assert.ok(docs.at(-1).changed);
// flags: missing and unclear only, with decisions attached
const flags = flagsFor(pages, { 8: { decision: 'fix' } });
assert.deepEqual(flags.map((f) => f.page), [3, 5, 8]); assert.equal(flags[0].items[0].what, 'Notary stamp'); assert.equal(flags[2].decision.decision, 'fix'); assert.equal(flags[1].decision, null);
// a gap in page numbers never merges two documents
assert.equal(groupDocuments([pg(1, 'A', 'loan', true), pg(3, 'A', 'loan', false)]).length, 2);
assert.equal(safeName('MD-26-1 - Smith & Jones / Buyer ALTA'), 'MD-26-1 - Smith Jones Buyer ALTA');
console.log('post-closing sort tests passed');
