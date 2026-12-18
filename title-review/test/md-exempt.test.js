// Run: node title-review/test/md-exempt.test.js
const assert = require('assert');
const X = require('../js/data/md-exempt.js');
const ev = f => X.evaluate(f);
const s = r => [r.rec.status, r.state.status, r.county.status].join('/');
let n = 0; const t = (name, fn) => { fn(); n++; };

t('spouse with mortgage: whole deed exempt, county verify', () => { const r = ev({ type: 'spouse', debt: '250000' }); assert.equal(s(r), 'exempt/exempt/verify'); assert.match(r.rec.cite, /12-108\(d\)\(1\)\(i\)/); assert.match(r.state.cite, /13-207\(a\)\(3\)/); });
t('parent to child gift, no mortgage: zero consideration, not an exemption', () => { const r = ev({ type: 'relative', relation: 'child' }); assert.equal(s(r), 'zero/zero/zero'); assert.equal(r.rec.cite, ''); });
t('parent to child with mortgage: debt exempt', () => { const r = ev({ type: 'relative', relation: 'child', debt: '180,000' }); assert.equal(s(r), 'exempt/exempt/verify'); assert.match(r.rec.cite, /12-108\(c\)\(1\)\(ii\)/); assert.equal(r.county.taxable, 18000000); });
t('parent to child cash + debt: partial, cash taxable', () => { const r = ev({ type: 'relative', relation: 'child', debt: '180000', cash: '50000' }); assert.equal(r.rec.status, 'partial'); assert.equal(r.rec.taxable, 5000000); assert.equal(r.state.taxable, 5000000); });
t('relative cash only: taxable', () => { const r = ev({ type: 'relative', relation: 'sibling', cash: '10000' }); assert.equal(r.rec.status, 'taxable'); assert.equal(r.rec.taxable, 1000000); });
t('unrelated, nominal, with mortgage: taxable on debt', () => { const r = ev({ type: 'other', debt: '100000' }); assert.equal(s(r), 'taxable/taxable/taxable'); assert.equal(r.rec.taxable, 10000000); });
t('unrelated, nothing paid, no mortgage: zero', () => assert.equal(s(ev({ type: 'other' })), 'zero/zero/zero'));
t('domestic partner unknown evidence: verify, never exempt', () => { const r = ev({ type: 'partner', residential: 'yes' }); assert.equal(r.rec.status, 'verify'); assert.ok(r.rec.missing.length); });
t('domestic partner commercial: no exemption', () => assert.equal(ev({ type: 'partner', residential: 'no', dpEvidence: 'yes', debt: '1000' }).rec.status, 'taxable'));
t('into living trust: all three exempt', () => { const r = ev({ type: 'toTrust', ordinaryTrust: 'yes', debt: '300000' }); assert.equal(s(r), 'exempt/exempt/exempt'); assert.match(r.state.cite, /13-207\(a\)\(23\)/); });
t('into trust, trust type unknown: verify', () => assert.equal(s(ev({ type: 'toTrust' })), 'verify/verify/verify'));
t('into trust for money: legal review', () => assert.equal(ev({ type: 'toTrust', ordinaryTrust: 'yes', cash: '5' }).rec.status, 'legal'));
t('trust to beneficiary at settlor death', () => { const r = ev({ type: 'fromTrust', ordinaryTrust: 'yes', trustBasis: 'death' }); assert.equal(s(r), 'exempt/exempt/exempt'); assert.match(r.rec.cite, /\(b\)\(2\)\(iii\)/); });
t('trust to beneficiary, no basis: legal', () => assert.equal(ev({ type: 'fromTrust', ordinaryTrust: 'yes', trustBasis: 'none' }).rec.status, 'legal'));
t('estate to heir: exempt', () => { const r = ev({ type: 'estate', prDeed: 'yes', debt: '90000' }); assert.equal(s(r), 'exempt/exempt/exempt'); assert.match(r.state.cite, /13-207\(a\)\(22\)/); });
t('estate sale: taxable', () => assert.equal(ev({ type: 'estate', prDeed: 'no', cash: '400000' }).rec.status, 'taxable'));
t('owner to own LLC, all confirmed', () => { const r = ev({ type: 'toLLC', sameOwners: 'yes', sameShares: 'yes', conversion: 'yes' }); assert.equal(s(r), 'exempt/exempt/verify'); assert.match(r.state.cite, /13-207\(a\)\(18\)/); });
t('owner to LLC, one unknown: verify', () => assert.equal(ev({ type: 'toLLC', sameOwners: 'yes', sameShares: 'yes' }).rec.status, 'verify'));
t('owner to LLC with a new member: legal review, not exempt', () => assert.equal(ev({ type: 'toLLC', sameOwners: 'no', sameShares: 'yes', conversion: 'yes' }).rec.status, 'legal'));
t('LLC to later-admitted member / no dissolution: legal', () => assert.equal(ev({ type: 'fromEntity', dissolving: 'yes', originalOwner: 'no' }).rec.status, 'legal'));
t('LLC to original member on dissolution', () => assert.equal(s(ev({ type: 'fromEntity', dissolving: 'yes', originalOwner: 'yes' })), 'exempt/exempt/verify'));
t('corrective, no change', () => assert.equal(ev({ type: 'corrective', noChange: 'yes' }).rec.status, 'exempt'));
t('corrective changing ownership: legal', () => assert.equal(ev({ type: 'corrective', noChange: 'no' }).rec.status, 'legal'));
t('transfer-on-death and others: legal review', () => assert.equal(ev({ type: 'review' }).rec.status, 'legal'));

// estimates from the calculator's saved copy of the sheet (same rows the live sheet has)
try {
  const snap = require(process.env.SNAP || '/home/claude/johncoester/cla-closing-cost-calculator/fee-snapshot.js').CLA_FEES_SNAPSHOT.Transfer_Taxes;
  const head = snap[0], rows = snap.slice(1).map(a => Object.fromEntries(head.map((h, i) => [h, a[i]])));
  t('state transfer 0.5% of $100,000 = $500', () => assert.equal(X.estimate(rows, 'Howard', 'state', 10000000), 50000));
  t('Howard recordation $2.50 per $500 on $100,250 rounds up to 201 units', () => assert.equal(X.estimate(rows, 'Howard', 'rec', 10025000), 201 * 250));
  t('Howard county transfer 1.25%', () => assert.equal(X.estimate(rows, 'Howard', 'county', 10000000), 125000));
  t('Frederick has no county transfer tax', () => assert.equal(X.estimate(rows, 'Frederick', 'county', 10000000), 'none'));
  t('same deed, different county, different tax', () => assert.notEqual(X.estimate(rows, 'Charles', 'rec', 10000000), X.estimate(rows, 'Howard', 'rec', 10000000)));
  t('Montgomery marginal: $600,000 = 1000 x 4.45 + 200 x 6.75', () => assert.equal(X.estimate(rows, 'Montgomery', 'rec', 60000000), 1000 * 445 + 200 * 675));
} catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; console.log('(rate tests skipped: no sheet snapshot)'); }
console.log(n + ' tests passed');
