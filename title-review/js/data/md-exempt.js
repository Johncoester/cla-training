/* Maryland deed tax exemption rules (recordation, state transfer, county transfer).
 * Requested by Caroline Kim (Dec 18 2026). Every rule is PENDING ATTORNEY REVIEW.
 * Rules are fixed code written from the statute text, not AI answers. Three-state facts: 'yes' | 'no' | 'unknown'.
 * An unknown fact never satisfies a requirement: the result becomes "Verification required".
 * Sources read Dec 18 2026:
 *   TP 12-108 and 13-207: Maryland General Assembly statute text (2026RS).
 *   ET 14.5-1001: Ch. 315 of 2018 (as enacted). ET 9-105(c): Ch. 449 of 2011 (as enacted). Confirm both against the current code.
 *   TP 13-403 (county transfer tax, spouses): current text NOT read; county transfer results say so.
 * Rates are never stored here. They are read (read-only) from the fee calculator's live sheet by the page.
 */
(function (root) {
  const SRC = {
    tp12108: 'https://mgaleg.maryland.gov/2026RS/Statute_Web/gtp/12-108.pdf',
    tp13207: 'https://mgaleg.maryland.gov/2026RS/Statute_Web/gtp/13-207.pdf',
    et1451001: 'https://mgaleg.maryland.gov/2018RS/Chapters_noln/CH_315_sb0372t.pdf',
    et9105: 'https://mgaleg.maryland.gov/2011rs/chapters_noln/Ch_449_sb0328T.pdf'
  };
  const VERIFIED = '2026-12-18';

  const RELATIVES = {
    spouse: null, // handled by 12-108(d)
    child: ['(c)(1)(ii)', 'son, daughter, stepson or stepdaughter'],
    parent: ['(c)(1)(iii)', 'parent or stepparent'],
    childinlaw: ['(c)(1)(iv)', 'son-in-law, daughter-in-law, stepson-in-law or stepdaughter-in-law'],
    parentinlaw: ['(c)(1)(v)', 'parent-in-law or stepparent-in-law'],
    sibling: ['(c)(1)(vi)', 'brother, sister, stepbrother or stepsister'],
    grandchild: ['(c)(1)(vii)', 'grandchild or stepgrandchild'],
    grandparent: ['(c)(1)(viii)', 'grandparent or stepgrandparent']
  };

  const TYPES = [
    ['spouse', 'Between spouses or former spouses'],
    ['partner', 'Between domestic partners or former domestic partners'],
    ['relative', 'To a close relative (child, parent, sibling, grandchild, grandparent, in-law)'],
    ['other', 'To anyone else for little or no money (friend, aunt, uncle, cousin, niece, nephew)'],
    ['toTrust', 'Into a trust'],
    ['fromTrust', 'Out of a trust to a beneficiary'],
    ['estate', 'Estate (personal representative) to an heir or devisee'],
    ['toLLC', 'Owner into their own LLC'],
    ['fromEntity', 'LLC, corporation or partnership to its owner'],
    ['corrective', 'Corrective or confirmatory deed'],
    ['rerecord', 'Re-recording a deed already recorded'],
    ['sale', 'Sale for a price (including estate sale to a buyer)'],
    ['review', 'Something else (transfer-on-death, related companies, merger, government, foreclosure…)']
  ];

  // Questions shown per type. kind: tri = yes/no/unknown.
  const QUESTIONS = {
    partner: [
      ['residential', 'Is the property residential?'],
      ['dpEvidence', 'Do we have evidence of the domestic partnership (or of its dissolution, for former partners)?']
    ],
    relative: [['relation', 'The person receiving title is the grantor\'s…', 'relation']],
    toTrust: [['ordinaryTrust', 'Is it an ordinary trust (not a REIT and not a statutory/business trust)?']],
    fromTrust: [
      ['ordinaryTrust', 'Is it an ordinary trust (not a REIT and not a statutory/business trust)?'],
      ['trustBasis', 'Which of these is true?', 'trustBasis']
    ],
    estate: [['prDeed', 'Is the deed signed by the personal representative as a distribution (not a sale)?']],
    toLLC: [
      ['sameOwners', 'Are the LLC\'s members exactly the same people who own the property now?'],
      ['sameShares', 'Does each member share profits and losses in the same proportion as they own the property now?'],
      ['conversion', 'Is the deed converting the owner\'s holding into the LLC (the owner stops holding it personally)?']
    ],
    fromEntity: [
      ['dissolving', 'Is the company liquidating, dissolving or terminating as part of this deed?'],
      ['originalOwner', 'Is the person receiving title an original owner of the company, a direct descendant or relative within 2 degrees of one, or someone who got their interest by gift or bequest from one?']
    ],
    corrective: [['noChange', 'Does the deed only correct or confirm the earlier recorded deed, with no change in who owns what?']]
  };

  const toCents = v => { const n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? Math.round(n * 100) : 0; };
  const tri = v => (v === 'yes' || v === 'no') ? v : 'unknown';
  const all = (...v) => v.includes('no') ? 'no' : v.includes('unknown') ? 'unknown' : 'yes';

  function tax(status, o) { return Object.assign({ status, cite: '', link: '', why: '', taxable: null, missing: [] }, o || {}); }

  /** Evaluate a deed. Returns {rec, state, county, checklist, flags, review}. Amounts in cents. */
  function evaluate(f) {
    const cash = toCents(f.cash), debt = toCents(f.debt), total = cash + debt;
    const r = { rec: null, state: null, county: null, checklist: [], flags: [], cash, debt };
    const chk = (...items) => r.checklist.push(...items);
    chk('Review the current recorded deed (vesting and legal description).', 'Confirm the consideration: cash, anything else of value, and any mortgage the property stays subject to.');
    const countyVerify = (why, taxable) => tax('verify', { cite: 'County code', why, taxable, missing: ['County transfer tax exemption authority'] });
    const sameAs = (rec, n, label) => tax(rec.status, { cite: `Tax-Property § 13-207(a)(${n}) (${label})`, link: SRC.tp13207, why: 'State transfer tax follows the recordation tax exemption to the same extent.', taxable: rec.taxable, missing: rec.missing.slice() });
    const zero = () => tax('zero', { why: 'No money is paid and the property is not subject to a mortgage, so there is nothing to tax. This is not a statutory exemption.', taxable: 0 });
    const taxableOn = (amt, why) => tax('taxable', { why, taxable: amt });
    const general = (why) => { // no exemption: tax on cash + debt
      const t = total === 0 ? zero() : taxableOn(total, why + ' Tax applies to the consideration' + (debt ? ', including the mortgage balance the property stays subject to.' : '.'));
      r.rec = t; r.state = Object.assign({}, t); r.county = Object.assign({}, t);
    };
    const legal = (why, cite, link) => { const t = tax('legal', { why, cite: cite || '', link: link || '' }); r.rec = t; r.state = Object.assign({}, t); r.county = Object.assign({}, t); };

    switch (f.type) {
      case 'spouse':
      case 'partner': {
        const isP = f.type === 'partner';
        const ok = isP ? all(tri(f.residential), tri(f.dpEvidence)) : 'yes';
        if (ok === 'no') { general('The domestic partner exemption needs residential property and evidence of the partnership. Without those, no exemption applies.'); r.flags.push('Domestic partner requirements not met: 12-108(d)(2) and (d)(3).'); break; }
        const miss = isP && ok === 'unknown' ? ['Residential property', 'Evidence of domestic partnership or its dissolution'].filter((_, i) => tri([f.residential, f.dpEvidence][i]) === 'unknown') : [];
        r.rec = tax(ok === 'yes' ? 'exempt' : 'verify', { cite: 'Tax-Property § 12-108(d)(1)' + (isP ? '(ii)' : '(i)'), link: SRC.tp12108, taxable: 0, missing: miss,
          why: isP ? 'A deed between domestic partners or former domestic partners is not subject to recordation tax, for residential property, with evidence of the partnership.' : 'A deed between spouses or former spouses is not subject to recordation tax. The whole deed is covered, including any mortgage balance.' });
        r.state = sameAs(r.rec, 3, 'transfer between spouses and domestic partners');
        r.county = countyVerify('Tax-Property § 13-403 exempts certain transfers between spouses, former spouses and domestic partners from county transfer tax (for example under a property settlement or divorce decree). We have not confirmed its current wording, so confirm with the county before relying on it.', null);
        chk(isP ? 'Get evidence of the domestic partnership (or its dissolution).' : 'Confirm the marriage (or divorce decree / property settlement for former spouses).');
        if (isP) chk('Confirm the property is residential.');
        break;
      }
      case 'relative': {
        const rel = RELATIVES[f.relation];
        if (!rel) {
          if (!f.relation) { const t = tax('verify', { why: 'Tell us how the parties are related.', missing: ['Relationship'] }); r.rec = t; r.state = Object.assign({}, t); r.county = Object.assign({}, t); }
          else general('This relationship is not on the list in § 12-108(c).');
          break;
        }
        const cite = 'Tax-Property § 12-108' + rel[0], base = { cite, link: SRC.tp12108 };
        if (total === 0) { r.rec = zero(); r.state = zero(); r.county = zero(); r.flags.push('A gift between relatives with no mortgage is untaxed because the consideration is zero. § 12-108(c) only covers assumed mortgage debt.'); }
        else {
          const whyDebt = `The grantee is the grantor's ${rel[1]}, so recordation tax does not apply to the mortgage balance the grantee takes over.`;
          if (debt && !cash) r.rec = tax('exempt', Object.assign({ why: whyDebt, taxable: 0 }, base));
          else if (debt && cash) r.rec = tax('partial', Object.assign({ why: whyDebt + ' The money actually paid is still taxable.', taxable: cash }, base));
          else r.rec = taxableOn(cash, '§ 12-108(c) only exempts assumed mortgage debt. Money paid between relatives is taxable.');
          r.state = r.rec.status === 'taxable' ? Object.assign({}, r.rec) : sameAs(r.rec, 2, 'transfer between relatives');
          r.county = countyVerify('§ 12-108(c) is a recordation tax rule, and § 13-207 carries it to the State transfer tax only. County transfer tax depends on the county code.', total);
        }
        chk('Verify the family relationship and state it on the deed.');
        if (debt) chk('Get a current mortgage statement showing the unpaid principal.', 'Confirm the lender allows the transfer (due-on-sale).');
        break;
      }
      case 'other':
        general('No family, spouse, trust, estate or entity exemption applies to this deed.');
        if (total === 0) r.flags.push('Writing "gift" or "no consideration" does not by itself exempt a deed. It is untaxed here only because nothing is paid and there is no mortgage.');
        if (debt) chk('Get a current mortgage statement showing the unpaid principal.');
        break;
      case 'toTrust':
      case 'fromTrust': {
        const to = f.type === 'toTrust';
        if (cash > 0) { legal('The trust exemption only covers transfers without consideration. Money is being paid, so an attorney must review.', 'Estates & Trusts § 14.5-1001(b)', SRC.et1451001); break; }
        let ok = tri(f.ordinaryTrust), sub = '(b)(1)', why = 'A transfer of real property to a trust without consideration may not be charged recordation tax, transfer tax or any other State or local excise tax. A mortgage on the property does not count as consideration.';
        if (!to) {
          const b = { direct: ['(b)(2)(i)', 'the beneficiary would have been exempt if the grantor had deeded to them directly'], lifetime: ['(b)(2)(ii)', 'the transfer is made during the grantor\'s life and the trustee originally acquired the property for adequate consideration'], death: ['(b)(2)(iii)', 'the transfer is to a beneficiary of a revocable trust as a result of the settlor\'s death'] }[f.trustBasis];
          if (f.trustBasis === 'none') { legal('None of the three situations in § 14.5-1001(b)(2) applies, so the trust exemption is not established.', 'Estates & Trusts § 14.5-1001(b)(2)', SRC.et1451001); break; }
          if (!b) ok = all(ok, 'unknown'); else { sub = b[0]; why = `A transfer from a trust to a beneficiary without consideration is not taxed when ${b[1]}.`; }
        }
        if (ok === 'no') { legal('REITs and statutory trusts are not "trusts" under § 14.5-1001.', 'Estates & Trusts § 14.5-1001(a)(3)', SRC.et1451001); break; }
        const miss = ok === 'unknown' ? ['Type of trust' + (to ? '' : ' and which § 14.5-1001(b)(2) situation applies')] : [];
        const st = ok === 'yes' ? 'exempt' : 'verify';
        r.rec = tax(st, { cite: `Tax-Property § 12-108(ee); Estates & Trusts § 14.5-1001${sub}`, link: SRC.et1451001, why, taxable: 0, missing: miss });
        r.state = tax(st, { cite: `Tax-Property § 13-207(a)(23); Estates & Trusts § 14.5-1001${sub}`, link: SRC.tp13207, why: 'State transfer tax follows § 12-108(ee).', taxable: 0, missing: miss });
        r.county = tax(st, { cite: `Estates & Trusts § 14.5-1001${sub}`, link: SRC.et1451001, why: 'The statute bars "any other State or local excise tax" on the transfer, which covers county transfer tax.', taxable: 0, missing: miss });
        chk('Get the trust agreement or a certification of trust.', 'Confirm the trustee\'s name and authority, and name the trustee in the deed.');
        if (!to) chk('Confirm the grantee is a beneficiary and which § 14.5-1001(b)(2) situation applies.', f.trustBasis === 'death' ? 'Get the settlor\'s death certificate.' : 'Confirm the grantor is living, if relying on (b)(2)(ii).');
        if (debt) chk('Confirm the lender allows the transfer (due-on-sale).');
        break;
      }
      case 'estate': {
        const ok = tri(f.prDeed);
        if (ok === 'no' || cash > 0) { general('A sale of estate property, or a transfer for money, is not a distribution without consideration.'); r.flags.push('Estate sale to a buyer: taxed like any sale. Use the fee calculator.'); break; }
        const st = ok === 'yes' ? 'exempt' : 'verify', miss = ok === 'yes' ? [] : ['Personal representative\'s deed of distribution'];
        const why = 'A transfer by a personal representative without consideration may not be charged recordation tax, transfer tax or any other State or local excise tax. A mortgage on the property does not count as consideration.';
        r.rec = tax(st, { cite: 'Tax-Property § 12-108(dd); Estates & Trusts § 9-105(c)', link: SRC.et9105, why, taxable: 0, missing: miss });
        r.state = tax(st, { cite: 'Tax-Property § 13-207(a)(22); Estates & Trusts § 9-105(c)', link: SRC.tp13207, why: 'State transfer tax follows § 12-108(dd).', taxable: 0, missing: miss });
        r.county = tax(st, { cite: 'Estates & Trusts § 9-105(c)', link: SRC.et9105, why: 'The statute bars "other State or local excise tax", which covers county transfer tax.', taxable: 0, missing: miss });
        chk('Get the Letters of Administration.', 'Confirm the grantee is an heir or devisee (will or intestacy).', 'Index the deed under the decedent\'s name.');
        break;
      }
      case 'toLLC': {
        const ok = all(tri(f.sameOwners), tri(f.sameShares), tri(f.conversion));
        const cite = 'Tax-Property § 12-108(y)';
        if (ok === 'no') { legal('Owning the LLC is not enough. § 12-108(y) needs the same owners, the same profit and loss shares, and a deed that converts the owner\'s holding into the LLC. One of those is not met.', cite, SRC.tp12108); break; }
        const names = ['Members are the same as the current owners', 'Profit and loss shares match current ownership', 'Deed converts the owner\'s holding into the LLC'];
        const miss = [f.sameOwners, f.sameShares, f.conversion].map((v, i) => tri(v) === 'unknown' ? names[i] : null).filter(Boolean);
        const st = ok === 'yes' ? 'exempt' : 'verify';
        r.rec = tax(st, { cite, link: SRC.tp12108, taxable: 0, missing: miss, why: 'A deed from a predecessor (including an individual who owns real property in their own name) to an LLC is not subject to recordation tax when the members and their shares are identical and the deed is the conversion to the LLC.' });
        r.state = sameAs(r.rec, 18, 'transfer from a predecessor entity to a limited liability company');
        r.county = countyVerify('§ 13-207 carries this exemption to the State transfer tax only. County transfer tax depends on the county code.', null);
        chk('Get the articles of organization and a certificate of good standing.', 'Get the operating agreement showing every member and their percentage.', 'Prepare the affidavit the clerk requires for the § 12-108(y) exemption.');
        if (debt) chk('Confirm the lender allows the transfer (due-on-sale).');
        r.flags.push('Entity exemptions are fact-heavy. Have the attorney confirm before recording.');
        break;
      }
      case 'fromEntity': {
        const ok = all(tri(f.dissolving), tri(f.originalOwner));
        const cite = 'Tax-Property § 12-108(q)';
        if (ok === 'no') { legal('§ 12-108(q) only covers a deed made on the company\'s liquidation, dissolution or termination, to an original owner (or a qualifying relative or donee of one). That is not met here.', cite, SRC.tp12108); break; }
        const names = ['Company is liquidating, dissolving or terminating', 'Grantee is an original owner or qualifies through one'];
        const miss = [f.dissolving, f.originalOwner].map((v, i) => tri(v) === 'unknown' ? names[i] : null).filter(Boolean);
        r.rec = tax(ok === 'yes' ? 'exempt' : 'verify', { cite, link: SRC.tp12108, taxable: 0, missing: miss, why: 'A deed from a corporation, LLC or partnership on its liquidation, dissolution or termination is not subject to recordation tax when the grantee is an original owner, a direct descendant or relative within 2 degrees of one, or took their interest by gift or bequest from one.' });
        r.state = sameAs(r.rec, 10, 'corporate or partnership conveyance');
        r.county = countyVerify('§ 13-207 carries this exemption to the State transfer tax only. County transfer tax depends on the county code.', null);
        chk('Get the company\'s formation documents and ownership records back to formation.', 'Get the articles of dissolution or other proof of liquidation or termination.', 'Check the company\'s status with SDAT (active, forfeited or dissolved). Forfeiture affects who can sign.');
        r.flags.push('Entity exemptions are fact-heavy. Have the attorney confirm before recording.');
        break;
      }
      case 'corrective': {
        const ok = tri(f.noChange), cite = 'Tax-Property § 12-108(e); § 12-101 (supplemental instrument)';
        if (ok === 'no') { legal('A deed that changes ownership is not just a correction. An attorney must decide how it is taxed.', cite, SRC.tp12108); break; }
        const st = ok === 'unknown' ? 'verify' : cash ? 'partial' : 'exempt';
        r.rec = tax(st, { cite, link: SRC.tp12108, taxable: cash, missing: ok === 'unknown' ? ['Deed only corrects or confirms the earlier deed'] : [], why: 'A deed that confirms or corrects a previously recorded deed is not subject to recordation tax, except on any new consideration actually paid.' });
        r.state = sameAs(r.rec, 4, 'supplemental instrument');
        r.county = countyVerify('County transfer tax depends on the county code.', cash);
        chk('Get the recorded deed being corrected (liber/folio).', 'State in the new deed what is being corrected and that no consideration is paid.', 'Everyone who signed the original deed signs the correction.');
        break;
      }
      case 'rerecord':
        r.rec = tax('exempt', { cite: 'Tax-Property § 12-108(f)', link: SRC.tp12108, taxable: 0, why: 'An instrument already recorded is not subject to recordation tax when it or a counterpart is recorded again, in the same or another county.' });
        r.state = sameAs(r.rec, 5, 'previously recorded instrument');
        r.county = countyVerify('County transfer tax depends on the county code.', null);
        chk('Get the recording reference of the original (liber/folio) and proof tax was paid.');
        break;
      case 'sale':
        r.rec = taxableOn(total, 'A sale for a price is taxable. First-time buyer and owner-occupant rules are in the fee calculator.'); r.state = Object.assign({}, r.rec); r.county = Object.assign({}, r.rec);
        r.flags.push('Use the fee calculator for the full quote, including first-time Maryland homebuyer rules.');
        break;
      default:
        legal('This kind of deed is not built into the tool yet. Send it to the attorney.');
    }
    return r;
  }

  /* ---------- tax estimates from the calculator sheet rows (read-only) ---------- */
  const num = v => { const t = String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''); if (t === '') return null; const n = Number(t); return isFinite(n) ? n : null; };
  /** rows: objects keyed by the Transfer_Taxes header. Returns cents, or null when the rate is not available. */
  function estimate(rows, county, which, taxableCents) {
    if (taxableCents == null) return null; if (taxableCents === 0) return 0;
    const dollars = taxableCents / 100;
    const want = which === 'state' ? 'state transfer tax' : which === 'rec' ? 'county recordation tax' : 'county transfer tax';
    const mine = (rows || []).filter(x => x.State === 'MD' && String(x.Transaction).toLowerCase() === 'purchase' && String(x['Tax Name']).toLowerCase() === want &&
      (which === 'state' ? x['County/City'] === 'All' : x['County/City'] === county) && String(x.Active || 'Y').toUpperCase() !== 'N');
    if (!mine.length) return which === 'county' && rows && rows.length ? 'none' : null;
    let cents = 0;
    for (const x of mine) {
      const from = num(x['Bracket From ($)']) || 0, to = num(x['Bracket To ($)']), rate = num(x.Rate), marginal = /marginal/i.test(x['Bracket Method'] || '');
      if (rate == null) return null;
      let base;
      if (marginal) { base = Math.min(dollars, to == null ? Infinity : to) - from; if (base <= 0) continue; }
      else { if (dollars < from || (to != null && dollars > to)) continue; base = dollars; }
      if (/per \$?500/i.test(x['Rate Unit'])) cents += Math.round(rate * 100) * Math.ceil(Math.round(base * 100) / 50000);
      else cents += Math.round(Math.round(base * 100) * Math.round(rate * 1000) / 100000);
    }
    return cents;
  }

  /* ---------- draft deed language ---------- */
  function language(f, r, county) {
    const out = {}, place = /city$/i.test(county || '') ? county : (county || '________') + ' County';
    const line = (t, name) => {
      if (!t) return '';
      if (t.status === 'exempt' || t.status === 'partial') return `This conveyance is ${t.status === 'partial' ? 'partially ' : ''}exempt from ${name} pursuant to Maryland Annotated Code, ${t.cite}${t.status === 'partial' ? '; tax is paid on the actual consideration of $' + (t.taxable / 100).toLocaleString('en-US', { minimumFractionDigits: 2 }) : ''}.`;
      if (t.status === 'zero') return `No ${name} is due: this conveyance is made for no consideration and the property is not subject to a mortgage or deed of trust.`;
      if (t.status === 'verify') return `[NOT READY: ${name} exemption not yet verified. Missing: ${(t.missing.join('; ') || 'see results')}.]`;
      return '';
    };
    out.rec = line(r.rec, 'Maryland recordation tax');
    out.state = line(r.state, 'Maryland State transfer tax');
    out.county = line(r.county, place + ' transfer tax');
    out.all = [out.rec, out.state, out.county].filter(Boolean).join('\n');
    return out;
  }

  const api = { TYPES, QUESTIONS, RELATIVES, SRC, VERIFIED, evaluate, estimate, language, toCents };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MDExempt = api;
})(typeof window !== 'undefined' ? window : globalThis);
