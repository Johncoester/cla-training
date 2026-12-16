// The Curative Checklist PDF builder: page breaks, repeated header, plain characters, file name.
// Uses a small stand-in for jsPDF that records what was drawn, so the test needs nothing installed.
import { buildChecklistPdf, checklistFileName, plain } from '../js/data/checklist-pdf.js';

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('ok   ' + msg); else { fail++; console.log('FAIL ' + msg); } };

class FakePdf {
  constructor(opts) { this.opts = opts; this.pages = 1; this.page = 1; this.texts = []; this.internal = { pageSize: { getWidth: () => 792, getHeight: () => 612 } }; }
  setFont() {} setFontSize() {} setTextColor() {} setDrawColor() {} setFillColor() {} setLineWidth() {} line() {} rect() {}
  splitTextToSize(t, w) { const out = []; for (const part of String(t).split('\n')) { const per = Math.max(4, Math.floor(w / 4.5)); if (!part) out.push(''); for (let i = 0; i < part.length; i += per) out.push(part.slice(i, i + per)); } return out.length ? out : ['']; }
  text(t, x, y) { (Array.isArray(t) ? t : [t]).forEach((s, i) => this.texts.push({ page: this.page, s, x, y: y + i * 11 })); }
  addPage() { this.pages++; this.page = this.pages; }
  getNumberOfPages() { return this.pages; }
  setPage(p) { this.page = p; }
}

const item = (i, over = {}) => ({ title: 'Deed of Trust – First Example Bank #' + i, ref: 'Liber 50123 Folio 230', who: 'Seller', payoff: 'Yes', release: 'Yes', when: 'Before closing',
  action: 'Order the payoff and get the release recorded. '.repeat(3), done: i === 2, followUp: i === 1 ? 'Waiting on underwriter - Christian - follow up Dec 18' : '', notes: i === 1 ? ['12/16 Christian: Called the underwriter, left a message.'] : [], ...over });
const base = { fileNo: 'MD-26-33014-SG', subtitle: 'MD Purchase', reviewedOn: 'Dec 16, 2026', printedOn: 'Dec 16, 2026', overall: 'Curative needed', headline: 'Two open deeds of trust “and” a tax lien.',
  facts: [['Property', '4933 Lee Street'], ['Vesting', 'John Q. Sample']], items: [1, 2, 3].map(i => item(i)) };

let d = buildChecklistPdf(FakePdf, base);
const all = d.texts.map(t => t.s).join('\n'), flat = d.texts.map(t => t.s).join('');
ok(d.opts.orientation === 'landscape' && d.opts.format === 'letter', 'letter page, landscape');
ok(all.includes('Curative Checklist') && all.includes('File MD-26-33014-SG'), 'heading shows the file number');
ok(all.includes('4933 Lee Street'), 'property is shown');
ok(flat.includes('[ ] 1') && flat.includes('[x] 2'), 'each item is numbered and shows whether it is done');
ok(flat.includes('Waiting on underwriter') && flat.includes('Called the underwriter'), 'follow-up status and notes are included');
ok(!/[–“”]/.test(all), 'fancy dashes and quotes are replaced with plain ones');
ok(all.includes('Page 1 of 1'), 'page number in the footer');
ok(!all.includes('Who needs to sign'), 'no signer table on an ordinary title review');

d = buildChecklistPdf(FakePdf, { ...base, items: Array.from({ length: 40 }, (_, i) => item(i + 1)) });
ok(d.pages > 1, 'a long checklist runs onto more pages (' + d.pages + ')');
const heads = d.texts.filter(t => t.s === 'What to do');
ok(heads.length === d.pages, 'the column header repeats on every page');
ok(d.texts.every(t => t.y <= 612 - 14), 'nothing is drawn past the bottom of a page');
ok(d.texts.some(t => t.s === 'Page ' + d.pages + ' of ' + d.pages), 'last page is numbered');

d = buildChecklistPdf(FakePdf, { ...base, items: [], signingRule: 'Both managers must sign.', signers: [{ name: 'Jane A. Doe', capacity: 'Manager', authority: 'Operating Agreement 5.3', signs_as: 'ABC LLC, By: Jane A. Doe, Manager', status: 'CONFIRMED' }, { name: 'Robert T. Roe', capacity: 'Manager', authority: '5.3', signs_as: 'By: Robert T. Roe', status: 'VERIFY' }] });
const t2 = d.texts.map(t => t.s).join('\n');
ok(t2.includes('Who needs to sign') && t2.includes('Jane A. Doe') && t2.includes('Confirmed') && t2.includes('Verify'), 'entity reviews include the signer table');
ok(t2.includes('Nothing to clear'), 'an empty checklist says so');

ok(checklistFileName('MD-26-33014-SG') === 'Curative Checklist MD-26-33014-SG.pdf', 'file name uses the file number');
ok(checklistFileName('DC/26:33 & x') === 'Curative Checklist DC 26 33 x.pdf', 'unsafe characters are dropped from the file name');
ok(checklistFileName('') === 'Curative Checklist.pdf', 'file name works with no file number');
ok(plain('a—b … é 中') === 'a-b ... é ', 'plain() keeps accents and drops characters the PDF font cannot draw');

console.log(fail ? fail + ' failed' : 'all passed');
process.exit(fail ? 1 : 0);
