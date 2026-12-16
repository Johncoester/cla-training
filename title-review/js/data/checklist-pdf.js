/* checklist-pdf.js : builds the Curative Checklist as a real PDF (John, Dec 16 2026), so it can be attached to an
   email for anyone who is not using the Title Review site. Pure: give it the jsPDF class and plain data, get a document back.
   Only core jsPDF calls are used (text, lines, rectangles), so it does not depend on any table plug-in. */

// The built-in PDF fonts only know basic Western characters; swap the few fancy ones the reviews use.
export function plain(s) {
  return String(s ?? "")
    .replace(/[‘’′]/g, "'").replace(/[“”″]/g, '"')
    .replace(/[–—−]/g, "-").replace(/…/g, "...").replace(/[·•]/g, "-")
    .replace(/ /g, " ").replace(/[^\x09\x0A\x20-\x7E¡-ÿ]/g, "");
}

export function checklistFileName(fileNo) {
  const safe = plain(fileNo || "").replace(/[^A-Za-z0-9 _-]+/g, " ").replace(/\s+/g, " ").trim();
  return "Curative Checklist" + (safe ? " " + safe : "") + ".pdf";
}

/* data: { company, fileNo, subtitle, reviewedOn, printedOn, overall, headline,
           facts: [[label, value]], signingRule, signers: [{name, capacity, authority, signs_as, status}],
           items: [{title, ref, who, payoff, release, when, action, done, followUp, notes: [string]}] } */
export function buildChecklistPdf(JsPDF, data) {
  const doc = new JsPDF({ orientation: "landscape", unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 36, LH = 11;
  let y = M;
  const font = (style, size) => { doc.setFont("helvetica", style); doc.setFontSize(size); };
  const wrap = (text, width) => doc.splitTextToSize(plain(text), width);
  const room = (h, onBreak) => { if (y + h > H - M - 14) { doc.addPage(); y = M; if (onBreak) onBreak(); } };

  // heading
  font("bold", 15); doc.setTextColor(20); doc.text(plain(data.company || "C.L.A. Title & Escrow"), M, y + 12);
  font("bold", 12); doc.text("Curative Checklist", W - M, y + 12, { align: "right" });
  y += 22;
  font("normal", 10); doc.setTextColor(60);
  doc.text(plain([data.fileNo ? "File " + data.fileNo : "", data.subtitle, data.reviewedOn ? "Reviewed " + data.reviewedOn : ""].filter(Boolean).join("   |   ")), M, y + 8);
  y += 16; doc.setDrawColor(150); doc.setLineWidth(0.8); doc.line(M, y, W - M, y); y += 12;

  // verdict and headline
  if (data.overall || data.headline) {
    font("bold", 10.5); doc.setTextColor(20);
    const lines = wrap((data.overall ? data.overall.toUpperCase() + ": " : "") + (data.headline || ""), W - 2 * M);
    doc.text(lines, M, y + 8); y += lines.length * 13 + 6;
  }
  // facts (property, vesting, ...)
  for (const [k, v] of data.facts || []) {
    if (!v) continue;
    font("bold", 9); doc.setTextColor(60); doc.text(plain(k), M, y + 8);
    font("normal", 9); doc.setTextColor(20);
    const lines = wrap(v, W - 2 * M - 96);
    room(lines.length * LH + 4);
    doc.text(lines, M + 96, y + 8); y += lines.length * LH + 3;
  }
  y += 6;

  // a simple table: header row repeats on each new page
  function table(cols, rows, emptyText) {
    const total = cols.reduce((n, c) => n + c.w, 0), scale = (W - 2 * M) / total;
    const xs = []; let x = M;
    cols.forEach(c => { c.pw = c.w * scale; xs.push(x); x += c.pw; });
    const head = () => {
      doc.setFillColor(232); doc.rect(M, y, W - 2 * M, 16, "F");
      font("bold", 8.5); doc.setTextColor(40);
      cols.forEach((c, i) => doc.text(plain(c.label), xs[i] + 4, y + 11));
      y += 16;
    };
    room(40); head();
    if (!rows.length) { font("italic", 9); doc.setTextColor(80); doc.text(plain(emptyText || "Nothing to list."), M + 4, y + 12); y += 20; return; }
    rows.forEach((r) => {
      const cells = cols.map((c, i) => { font(c.bold ? "bold" : "normal", 8.5); return wrap(r[i] ?? "", c.pw - 8); });
      const h = Math.max(...cells.map(l => l.length)) * LH + 8;
      room(h, head);
      cols.forEach((c, i) => { font(c.bold ? "bold" : "normal", 8.5); doc.setTextColor(20); doc.text(cells[i], xs[i] + 4, y + 10); });
      y += h; doc.setDrawColor(205); doc.setLineWidth(0.5); doc.line(M, y, W - M, y);
    });
    y += 10;
  }
  const title = (t, sub) => {
    room(34); font("bold", 11); doc.setTextColor(20); doc.text(plain(t), M, y + 9); y += 14;
    if (sub) { font("normal", 9); doc.setTextColor(60); const l = wrap(sub, W - 2 * M); room(l.length * LH + 4); doc.text(l, M, y + 8); y += l.length * LH + 4; }
    y += 2;
  };

  if ((data.signers || []).length || data.signingRule) {
    title("Who needs to sign", data.signingRule);
    table([{ label: "Name", w: 110, bold: true }, { label: "Signs as", w: 110 }, { label: "Authority", w: 200 }, { label: "Signature block", w: 220 }, { label: "Status", w: 60 }],
      (data.signers || []).map(s => [s.name, s.capacity, s.authority, s.signs_as, s.status === "CONFIRMED" ? "Confirmed" : "Verify"]),
      "The documents do not establish who can sign yet.");
  }

  title("Items to clear");
  table([{ label: "", w: 36 }, { label: "Item", w: 146, bold: true }, { label: "Who", w: 48 }, { label: "Payoff", w: 38 }, { label: "Release", w: 42 }, { label: "When", w: 62 },
         { label: "What to do", w: 190 }, { label: "Follow-up", w: 164 }],
    (data.items || []).map((it, i) => [
      (it.done ? "[x] " : "[ ] ") + (i + 1),
      it.title + (it.ref ? "\n" + it.ref : ""), it.who, it.payoff, it.release, it.when, it.action,
      [it.followUp, ...(it.notes || [])].filter(Boolean).join("\n")]),
    "Nothing to clear. No findings on this file.");

  // footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p); font("normal", 8); doc.setTextColor(110);
    doc.text(plain("Prepared with CLA's Title Review AI" + (data.printedOn ? " on " + data.printedOn : "") + ". The AI recommends; a CLA reviewer clears every item and gives clear to close."), M, H - 20);
    doc.text("Page " + p + " of " + pages, W - M, H - 20, { align: "right" });
  }
  return doc;
}
