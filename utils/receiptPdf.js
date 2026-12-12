"use client";

function escapePdfText(str) {
  return String(str ?? "")
    .replace(/[^\x20-\x7E]/g, (ch) => (ch === "₹" ? "Rs." : " "))
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapPdfLines(str, maxChars = 48) {
  const clean = String(str ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return ["—"];
  const words = clean.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
      if (word.length > maxChars) {
        let rest = word.slice(maxChars);
        while (rest.length > maxChars) {
          lines.push(current);
          current = rest.slice(0, maxChars);
          rest = rest.slice(maxChars);
        }
        if (rest) {
          lines.push(current);
          current = rest;
        }
      }
    } else if ((current + " " + word).length <= maxChars) {
      current += " " + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a valid, standalone PDF 1.4 receipt Blob in pure JavaScript.
 */
export function buildPaymentReceiptPdfBlob({
  title = "ULAVAN SANTHAI - PAYMENT RECEIPT",
  subtitle = "Official Seller Subscription & Billing Receipt",
  rows = [],
  footerNote = "Thank you for partnering with Ulavan Santhai.",
}) {
  const ops = [];

  // Green header banner (#11472C)
  ops.push("0.067 0.278 0.173 rg");
  ops.push("40 728 515 72 re f");

  // Header title in white
  ops.push("1 1 1 rg");
  ops.push("BT /F2 16 Tf 58 770 Td (" + escapePdfText(title) + ") Tj ET");
  ops.push("0.831 0.961 0.290 rg");
  ops.push("BT /F1 10 Tf 58 748 Td (" + escapePdfText(subtitle) + ") Tj ET");

  // Pre-calculate wrapped rows so the card border dynamically fits all content
  const wrappedRows = rows.map(([label, value]) => ({
    label,
    lines: wrapPdfLines(value, 42),
  }));

  const rowOps = [];
  let y = 644;
  for (const row of wrappedRows) {
    rowOps.push("0.345 0.420 0.369 rg");
    rowOps.push(`BT /F1 10 Tf 58 ${y} Td (${escapePdfText(row.label)}) Tj ET`);
    rowOps.push("0.043 0.235 0.149 rg");

    row.lines.forEach((line, idx) => {
      const lineY = y - idx * 14;
      rowOps.push(`BT /F2 10 Tf 205 ${lineY} Td (${escapePdfText(line)}) Tj ET`);
    });

    const bottomLineY = y - (row.lines.length - 1) * 14 - 11;
    rowOps.push(`0.92 0.95 0.90 RG 0.5 w 58 ${bottomLineY} m 537 ${bottomLineY} l S`);
    y = bottomLineY - 20;
  }

  const footerY = Math.min(y - 6, 262);
  const cardBottomY = Math.max(120, footerY - 24);
  const cardHeight = 710 - cardBottomY;

  // Outer card border
  ops.push("0.839 0.910 0.792 RG 1 w");
  ops.push(`40 ${cardBottomY} 515 ${cardHeight} re S`);

  // Section heading
  ops.push("0.043 0.235 0.149 rg");
  ops.push("BT /F2 12 Tf 58 682 Td (Receipt Summary) Tj ET");
  ops.push("0.88 0.92 0.85 RG 0.8 w 58 672 m 537 672 l S");

  ops.push(...rowOps);

  // Footer note
  ops.push("0.345 0.420 0.369 rg");
  ops.push(`BT /F1 9.5 Tf 58 ${footerY} Td (${escapePdfText(footerNote)}) Tj ET`);

  const streamContent = ops.join("\n");
  const encoder = new TextEncoder();
  const streamByteLength = encoder.encode(streamContent).length;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${streamByteLength} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
  ];

  const header = "%PDF-1.4\n";
  let offset = encoder.encode(header).length;
  const offsets = [0];
  let body = "";

  for (const obj of objects) {
    offsets.push(offset);
    body += obj;
    offset += encoder.encode(obj).length;
  }

  const xrefOffset = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const pdfString = header + body + xref + trailer;

  return new Blob([encoder.encode(pdfString)], { type: "application/pdf" });
}
