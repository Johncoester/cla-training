// Course: Deeds (draft). Built mostly from the Maryland Title Producer Pre-Licensing course (MLTA),
// plus CLA's deed rules from the Title Review AI and the Dec 1 training (signature lines).
(function(){
const SECTIONS = { BA: "How Deeds Work", TY: "Types of Deeds & Transfers", PR: "Preparing the Deed", SG: "Vesting & Who Signs" };
const NOTE = '<p class="note">Maryland rules unless a lesson says otherwise. DC, Virginia and Florida have their own requirements; when in doubt, ask the title team.</p>';
const DO = items => '<div class="ex"><b>How we do it at CLA</b><ul style="margin:6px 0 0">' + items.map(i => '<li>' + i + '</li>').join('') + '</ul></div>';
const EX = h => '<div class="ex"><b>Example:</b> ' + h + '</div>';

const LESSONS = [
{id:"D01",s:"BA",t:"What a deed does",m:6,
 body: NOTE + `
<p>A <b>deed</b> is the document that transfers ownership (title) from the <b>grantor</b> (seller) to the <b>grantee</b> (buyer). Don't confuse it with a <b>deed of trust</b>, which makes the house collateral for a loan.</p>
<h4>Equitable title vs. legal title</h4>
<ul>
<li><b>Equitable title</b> passes to the buyer when the contract is fully signed.</li>
<li><b>Legal title</b> passes when the deed is <b>executed, delivered and accepted</b>, with the full price paid.</li>
</ul>
<h4>Recording and priority</h4>
<p>Maryland is a <b>race-notice</b> state: the first instrument recorded in the right county wins priority. That's why we record without delay. A property that sits across a county line gets its deed recorded in <b>both</b> counties.</p>
<h4>The effective date</h4>
<p>A deed is effective on the date on its first page or the date of the acknowledgment, <b>whichever is later</b>. The recording date sets priority and notice; it isn't the effective date.</p>` +
EX(`A deed is dated May 3, the seller's acknowledgment is May 10, and it records May 12. The effective date is <b>May 10</b>.`),
 keys:[["Deed","Transfers ownership, grantor to grantee"],["Equitable title","Passes when the contract is fully signed"],["Legal title","Deed executed, delivered and accepted"],["Maryland","Race-notice: first to record wins"],["Effective date","Later of the deed date or acknowledgment date"]],
 traps:["Recording date is not the effective date.","A deed of trust secures a loan; it doesn't transfer ownership."],
 qs:["DQ01","DQ02","DQ03","DQ04"]},

{id:"D02",s:"TY",t:"Types of deeds",m:7,
 body: NOTE + `
<table class="lt"><tr><th>Deed</th><th>What the grantor promises</th><th>When it's used</th></tr>
<tr><td><b>General warranty</b></td><td>Warrants title against everyone's claims, back through the whole chain.</td><td>Rare in Maryland.</td></tr>
<tr><td><b>Special warranty</b></td><td>Warrants only against claims that arose while the grantor owned it.</td><td>The <b>most common</b> Maryland deed.</td></tr>
<tr><td><b>Quitclaim</b></td><td>Nothing. Conveys whatever interest the grantor may have.</td><td>When the grantor's interest is in doubt. Ask why one is being used.</td></tr>
<tr><td><b>Trustee's or personal representative's deed</b></td><td>No warranties, because the fiduciary has no personal knowledge of the title's history.</td><td>Sales by a trust or an estate.</td></tr>
<tr><td><b>Confirmatory / corrective deed</b></td><td>Fixes an error in a recorded deed (a missing unit number, a wrong name).</td><td>Use a confirmatory deed with special warranty, <b>not</b> a quitclaim. Everyone who signed the original deed signs the correction.</td></tr>
<tr><td><b>Ladybird (enhanced life estate) deed</b></td><td>Florida. The owner keeps control for life and the property passes at death without probate.</td><td>Vet for family disputes; coordinate drafting with David.</td></tr></table>`,
 keys:[["Most common MD deed","Special warranty"],["Quitclaim","No warranties; interest in doubt"],["Fixing an error","Confirmatory deed, signed by all original signers"],["Fiduciary deeds","No warranties"]],
 traps:["Using a quitclaim to fix an error.","Assuming a general warranty deed is standard in Maryland."],
 qs:["DQ05","DQ06","DQ07","DQ08","DQ09"]},

{id:"D03",s:"TY",t:"Other ways title moves",m:6,
 body: NOTE + `
<table class="lt"><tr><th>How</th><th>What to know</th></tr>
<tr><td><b>Foreclosure / tax sale</b></td><td>Due process and notice to everyone with an interest are essential. A defective notice can void the sale.</td></tr>
<tr><td><b>Deed in lieu of foreclosure</b></td><td>The borrower deeds the property to the lender in exchange for forgiving the debt.</td></tr>
<tr><td><b>Short sale</b></td><td>The lender releases its lien for less than the payoff. Reject an approval letter that lets the lender refuse to release after it's paid.</td></tr>
<tr><td><b>Adverse possession</b></td><td>20 continuous years of open, notorious and hostile use.</td></tr>
<tr><td><b>Eminent domain</b></td><td>A government taking, with fair compensation.</td></tr>
<tr><td><b>Ground rent (Maryland)</b></td><td>The leasehold is transferred by a recorded <b>Assignment of Leasehold</b>, not a deed. The fee owner's interest goes by deed. Redemption produces a <b>Deed of Redemption / Merger Deed</b>.</td></tr></table>`,
 keys:[["Adverse possession","20 continuous years"],["Leasehold transfer","Assignment of Leasehold, not a deed"],["Ground rent redemption","Deed of Redemption / Merger Deed"]],
 traps:["Treating a leasehold transfer as an ordinary deed."],
 qs:["DQ10","DQ11","DQ12"]},

{id:"D04",s:"PR",t:"What a Maryland deed must have",m:8,
 body: NOTE + `
<ul>
<li><b>Names</b> of the grantor and grantee, matching the vesting deed and the contract exactly.</li>
<li>A sufficient <b>legal description</b> (next lesson).</li>
<li>The <b>estate granted</b> (fee simple or leasehold) and the consideration.</li>
<li><b>Signatures</b> of every grantor, with a notary's <b>acknowledgment</b>.</li>
<li>A <b>certificate of preparation</b>: prepared by or under the supervision of a <b>Maryland attorney</b>, or by a party to the deed.</li>
<li>A <b>Land Instrument Intake Sheet</b>.</li>
<li>The seller's <b>residency affidavit</b> (or Maryland withholding for a nonresident seller). Without it, the clerk won't record the deed.</li>
<li>For a first-time Maryland homebuyer, the buyer's <b>first-time buyer affidavit</b>, recorded with the deed.</li>
<li>Recording in the right county, with the transfer and recordation taxes and the recording fee.</li>
</ul>` + DO([
"Use CLA's deed templates and check every <b>merge field</b>: names, titles, vesting and the legal description.",
"The Title Review AI has a <b>Deed Prep</b> tool that drafts a deed from the contract or a deed request form. A person still checks it before signing.",
"Recorded doesn't mean valid. Check each deed you rely on for proper signing, acknowledgment and authority."]),
 keys:[["Certificate of preparation","MD attorney or a party to the deed"],["Every deed","Intake sheet + acknowledgment"],["Seller residency","Affidavit, or withholding; else won't record"],["First-time buyer","Affidavit recorded with the deed"]],
 traps:["A deed missing the residency affidavit won't record.","Trusting a template without checking merge fields."],
 qs:["DQ13","DQ14","DQ15","DQ16"]},

{id:"D05",s:"PR",t:"The legal description",m:6,
 body: NOTE + `
<ul>
<li>A <b>street address alone is not insurable</b>. The deed needs a real legal description.</li>
<li><b>Lot and block</b> descriptions cite the subdivision <b>plat book and page</b>.</li>
<li><b>Metes and bounds</b> descriptions must close (the boundary returns to its starting point).</li>
<li>Compare it with the <b>prior deed</b> and the plat. No missing parcels or continuation pages.</li>
<li>If the deed of trust uses a short legal and the deed the full one, the short form says <b>"more fully described as"</b>.</li>
<li>Condo deeds include the unit and any <b>parking or storage</b> spaces that convey.</li>
</ul>`,
 keys:[["Street address only","Not insurable"],["Lot/block","Cites plat book and page"],["Metes and bounds","Must close"],["Check against","Prior deed and plat"]],
 traps:["Copying the address instead of the legal description.","Dropping a condo parking space that conveys."],
 qs:["DQ17","DQ18","DQ19"]},

{id:"D06",s:"SG",t:"How the buyer takes title (vesting)",m:7,
 body: NOTE + `
<table class="lt"><tr><th>Vesting</th><th>How it's created</th><th>What happens at death</th></tr>
<tr><td><b>Tenants by the entirety</b></td><td>Married couples only: "tenants by the entirety," "husband and wife."</td><td>The survivor takes automatically. Divorce turns it into tenants in common.</td></tr>
<tr><td><b>Joint tenants</b></td><td>The deed must <b>expressly say</b> "joint tenants," with equal shares from the same deed at the same moment (the four unities).</td><td>Survivors take it all.</td></tr>
<tr><td><b>Tenants in common</b></td><td>The Maryland <b>default</b> when no tenancy is stated. Shares can be unequal.</td><td>A deceased owner's share goes to their estate.</td></tr>
<tr><td><b>Trust</b></td><td>Name the trustee: "Jane Smith, Trustee of the Jane Smith Trust dated …"</td><td>Per the trust.</td></tr></table>
<h4>Life estates</h4>
<p>A <b>bare</b> life estate ("reserving a life estate") means the life tenant and the remainderman must <b>both</b> sign any sale or mortgage. A life estate <b>with powers</b> lets the life tenant sell or mortgage alone. Either way, the remainderman takes at the life tenant's death.</p>` +
EX(`A deed to two buyers "as joint tenants," 60% and 40%. Unequal shares mean it was never a joint tenancy; they're <b>tenants in common</b>.`),
 keys:[["MD default","Tenants in common"],["Joint tenancy","Must say so; equal shares"],["TBE","Married couples only"],["Bare life estate","Life tenant and remainderman both sign"]],
 traps:["\"Joint tenants\" with unequal shares is a TIC.","Vesting to a trust without naming the trustee."],
 qs:["DQ20","DQ21","DQ22","DQ23"]},

{id:"D07",s:"SG",t:"Who signs the deed",m:7,
 body: NOTE + `
<table class="lt"><tr><th>Seller</th><th>Who signs</th></tr>
<tr><td>Two or more owners</td><td><b>Every vested owner.</b></td></tr>
<tr><td>Estate (death on or after 1/1/1970)</td><td>The <b>personal representative</b>, once Letters of Administration issue.</td></tr>
<tr><td>Estate (death before 1/1/1970)</td><td>Title vested automatically in the devisees (will) or heirs (no will). No PR deed is needed; they convey.</td></tr>
<tr><td>Bankruptcy</td><td>Only with a <b>court order</b>. Chapter 7: the <b>trustee</b> signs. Chapter 13: the <b>debtor</b> signs.</td></tr>
<tr><td>Trust</td><td>The trustee named in the trust agreement. Always get and read it.</td></tr>
<tr><td>LLC or corporation</td><td>An authorized signer, confirmed from the operating agreement or resolutions, with the entity in good standing.</td></tr>
<tr><td>Florida homestead</td><td>The seller's spouse signs, even if not on title.</td></tr></table>`,
 keys:[["Estate after 1/1/1970","Personal representative signs"],["Estate before 1/1/1970","Heirs/devisees convey"],["Chapter 7","Trustee, after court order"],["Chapter 13","Debtor, after court order"]],
 traps:["Letting an heir sign when a PR should.","Closing a bankruptcy sale without the court order."],
 qs:["DQ24","DQ25","DQ26","DQ27"]},

{id:"D08",s:"SG",t:"Signature lines and powers of attorney",m:7,
 body: NOTE + `
<table class="lt"><tr><th>Signer</th><th>How the signature line reads</th></tr>
<tr><td>LLC</td><td>"ABC Holdings, LLC, by Jane Smith, Member."</td></tr>
<tr><td>Trust</td><td>"Jane Smith, individually and as Trustee of the Jane Smith Revocable Trust." (Florida format being confirmed.)</td></tr>
<tr><td>Surviving trustee</td><td>Signs as surviving trustee.</td></tr>
<tr><td>Power of attorney</td><td>"John Smith, by Mary Smith, his attorney-in-fact."</td></tr></table>
<h4>Maryland POA rules for deeds</h4>
<ul>
<li>Signed on or after 10/1/2010: in writing, notarized, and witnessed by <b>two adults</b> (the notary can be one). Before that date, notarized only.</li>
<li>POAs signed on or after 1/1/2000 are presumed <b>durable</b>. A POA ends at the principal's death.</li>
<li>The agent can't convey to themselves or self-deal unless the POA expressly allows it. Reject a POA with blanks.</li>
<li>The POA is normally <b>recorded first</b>, then the deed.</li>
<li>CLA rule: any POA drafted outside CLA goes to the <b>title team</b> for approval, and the lender must approve it on a loan.</li>
</ul>`,
 keys:[["LLC line","Entity, by signer, title"],["POA line","Principal, by agent, attorney-in-fact"],["POA witnesses (post-10/1/2010)","Two adults; notary can be one"],["Recording order","POA first, then deed"]],
 traps:["Agent signing only their own name.","Using a POA after the principal has died."],
 qs:["DQ28","DQ29","DQ30","DQ31"]}
];

const Q = [
["DQ01","BA","What does a deed do?",["Transfers ownership", "Insures the buyer against hidden title problems", "Makes the house collateral for the buyer's new mortgage loan", "Records the final sale price with the county assessor"],0,"A deed transfers title; a deed of trust secures a loan."],
["DQ02","BA","When does legal title pass to the buyer?",["When the buyer's lender issues final loan approval", "When the deed is recorded, whether or not it was delivered", "As soon as both sides fully sign the sales contract", "When the deed is delivered and accepted"],3,"The contract gives equitable title; delivery and acceptance of the deed give legal title."],
["DQ03","BA","A deed is dated May 3, acknowledged May 10 and recorded May 12. What's its effective date?",["May 12", "May 3", "May 10", "The settlement date"],2,"The later of the deed date or the acknowledgment date."],
["DQ04","BA","Maryland is a race-notice state. What does that mean for recording?",["Recording is optional and has no effect on priority", "Priority goes to whichever buyer paid the higher price", "The oldest deed always wins, whenever it's recorded", "The first one recorded in the right county wins"],3,"Record promptly; first to record wins."],
["DQ05","TY","What's the most common deed in Maryland?",["Quitclaim", "General warranty", "Bargain and sale", "Special warranty"],3,"The special warranty deed is the Maryland standard."],
["DQ06","TY","What does a quitclaim deed promise?",["Title good only against problems the grantor created", "Nothing; it conveys whatever interest the grantor has", "Title good against everyone, back through the whole chain", "Title that the underwriter backs in place of the grantor"],1,"A quitclaim carries no warranties."],
["DQ07","TY","A recorded deed left out the unit number. What's the right fix?",["A quitclaim deed signed by the buyer alone", "A confirmatory deed signed by all original signers", "A new survey showing the correct unit number", "A correction letter from the title company to the county"],1,"Use a confirmatory deed, not a quitclaim; all original signers sign."],
["DQ08","TY","Why does a personal representative's deed carry no warranties?",["The heirs give the warranties in a separate document", "Maryland law bans warranties on estate sales", "Estates aren't allowed to own real estate in Maryland", "The fiduciary never knew the title's history"],3,"Fiduciaries don't warrant title they never owned personally."],
["DQ09","TY","When is a general warranty deed used in Maryland?",["Only by banks", "Only on refinances", "Rarely; it's uncommon in Maryland", "On every residential sale"],2,"General warranty deeds are rare in Maryland."],
["DQ10","TY","How is a Maryland ground-rent leasehold transferred?",["By an ordinary special warranty deed", "By sending a letter to the ground-rent owner", "By a recorded Assignment of Leasehold", "By a quitclaim deed from the ground-rent holder"],2,"The leasehold goes by assignment; the fee interest goes by deed."],
["DQ11","TY","How long must use continue for adverse possession in Maryland?",["5 years", "40 years", "20 continuous years", "10 years"],2,"Twenty years of open, notorious and hostile use."],
["DQ12","TY","A short-sale approval says the lender can refuse to release after it's paid. What do you do?",["Close anyway, since it's standard lender language", "Have the buyer sign a waiver of the condition", "Don't close until it's removed", "Pay the lender a little extra so it releases"],2,"An approval that allows refusal after payment is unacceptable."],
["DQ13","PR","Who may prepare a Maryland deed?",["The listing agent, using the brokerage's form", "Anyone who holds a Maryland notary commission", "Only the clerk of the circuit court for the county", "A Maryland attorney, or a party to the deed"],3,"The certificate of preparation states this."],
["DQ14","PR","Besides the deed itself, what must go with every deed for recording?",["A Land Instrument Intake Sheet for the clerk", "The HOA resale documents and bylaws", "The buyer's signed loan application", "A copy of the lender's appraisal report"],0,"Every deed, deed of trust and leasehold assignment needs an intake sheet."],
["DQ15","PR","The seller's residency affidavit is missing and no withholding was taken. What happens?",["The circuit court clerk won't record the deed", "The buyer pays a late penalty after recording", "The title company signs the affidavit for the seller", "Nothing; the deed records anyway and it's fixed later"],0,"Without residency certification or withholding, the deed won't record."],
["DQ16","PR","On a first-time Maryland homebuyer sale, what's recorded with the deed?",["The buyer's most recent federal tax return", "The buyer's home inspection report", "The lender's loan estimate and disclosures", "The buyer's first-time homebuyer affidavit"],3,"The affidavit supports the reduced state transfer tax."],
["DQ17","PR","Can a deed describe the property only by its street address?",["Yes, for condo units in a recorded regime", "No; a street address alone isn't insurable", "Yes, as long as it includes the full ZIP code", "Yes, if the buyer agrees to it in writing"],1,"The deed needs a real legal description."],
["DQ18","PR","A lot and block description should cite what?",["The MLS listing number for the sale", "The recorded subdivision plat book and page", "The buyer's loan number from the lender", "The county tax bill and account number"],1,"Lot and block descriptions refer to the recorded plat."],
["DQ19","PR","What must be true of a metes and bounds description?",["It must close back to its starting point", "It must fit on a single page of the deed", "It must describe the lot by its street names", "It must match the county tax map exactly"],0,"A description that doesn't close leaves a gap."],
["DQ20","SG","Two buyers take title and the deed names no tenancy. How do they hold title in Maryland?",["Joint tenants", "Tenants by the entirety", "Tenants in common", "As a partnership"],2,"Tenants in common is the Maryland default."],
["DQ21","SG","A deed says \"as joint tenants\" with 60% and 40% shares. What do they really hold?",["Tenants in common", "A life estate", "Joint tenants", "Tenants by the entirety"],0,"Joint tenancy needs equal shares; unequal shares make it a TIC."],
["DQ22","SG","Who can hold title as tenants by the entirety?",["Any two co-owners", "Only married couples", "Business partners", "Parents and children"],1,"TBE is limited to married couples."],
["DQ23","SG","A seller reserved a bare life estate when she deeded the house to her son. Who signs a sale?",["Only the son, as the remainderman", "Neither of them, without a court order", "Only the mother, as the life tenant", "Both the life tenant and the remainderman"],3,"A bare life estate needs both to join."],
["DQ24","SG","The owner died in 2019. Who signs the deed?",["Any adult child who agrees to sign", "The listing agent, for the family", "Nobody until the estate is fully closed", "The personal representative, once appointed"],3,"For deaths on or after 1/1/1970, title vests in the PR."],
["DQ25","SG","The owner died testate in 1966 and the will was never probated. Who holds title?",["The devisees under the will", "The State of Maryland", "The county", "A personal representative appointed today"],0,"Before 1/1/1970, title vested automatically in the devisees."],
["DQ26","SG","A seller is in Chapter 7 bankruptcy and the court approved the sale. Who signs?",["The seller alone, as the owner of record", "The creditors, jointly", "The seller's bankruptcy attorney", "The bankruptcy trustee"],3,"Chapter 7: the trustee signs, after the court order."],
["DQ27","SG","A seller is in Chapter 13 bankruptcy and the court approved the sale. Who signs?",["The debtor", "The bankruptcy trustee", "The judge", "The lender"],0,"Chapter 13: the debtor (debtor-in-possession) signs."],
["DQ28","SG","How does an LLC's signature line read?",["\"ABC Holdings, LLC\" stamped, with no person signing", "\"Jane Smith\" alone, with no mention of the LLC", "\"ABC Holdings, LLC, by Jane Smith, Member\"", "\"Jane Smith, owner\" with no LLC name"],2,"Entity name, then the authorized signer and title."],
["DQ29","SG","How does a POA signature line read?",["\"Mary Smith\" alone, signing her own name", "\"John Smith\" signed by Mary", "\"John Smith, by Mary Smith, his attorney-in-fact\"", "\"Mary Smith, POA\" with no principal named"],2,"Principal first, then the agent."],
["DQ30","SG","A Maryland POA signed in 2015 needs what to be valid?",["A notary and two adult witnesses", "Two adult witnesses, with no notary needed", "A court order approving the agent", "Notarized only, with no witnesses needed"],0,"POAs signed on or after 10/1/2010 need a notary plus two witnesses."],
["DQ31","SG","In what order are the POA and the deed usually recorded?",["Only the POA is recorded, not the deed", "The POA isn't recorded at all", "The POA first, then the deed right after it", "The deed first, then the POA after it"],2,"The POA is normally recorded first (RP §4-107)."]
];
const QUESTIONS = Q.map(([id,s,q,o,a,e]) => ({id,s,q,o,a,e}));

window.COURSES = window.COURSES || [];
window.COURSES.push({
  id: "deeds",
  draft: false,
  title: "Deeds",
  subtitle: "Deed types · Maryland deed requirements · Vesting · Who signs",
  description: "What a deed does and when title passes, the types of deeds, what a Maryland deed must include, legal descriptions, how buyers take title, who signs for estates, trusts, companies and bankruptcies, and how signature lines and POAs work.",
  source: "Maryland Title Producer Pre-Licensing (MLTA) and CLA practice",
  exam: { counts: {BA:4, TY:6, PR:6, SG:9}, minutes: 30, pass: 80 },
  rateCharts: false,
  sections: SECTIONS,
  lessons: LESSONS,
  questions: QUESTIONS
});
})();
