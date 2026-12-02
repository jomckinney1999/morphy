import type { CoverLetter, Entry, Resume } from "./model";
import { hasContent } from "./coach";

/**
 * Word export. Many applicant tracking systems still read .docx best, so this
 * is real Word structure (headings, bullet lists, tab stops), never an
 * image. One template look for Word: clean and single-column; the visual
 * templates are for the PDF.
 */

const FONT = "Calibri";

export async function resumeDocx(r: Resume): Promise<Blob> {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, TabStopType, LevelFormat } = d;
  const accent = r.settings.accent.replace("#", "");
  const pageWidth = r.settings.paper === "a4" ? 11906 : 12240; // twips
  const margin = 1000;
  const right = pageWidth - margin * 2;

  const p = (children: InstanceType<typeof TextRun>[], opts: Record<string, unknown> = {}) => new Paragraph({ children, ...opts });
  const run = (text: string, o: Record<string, unknown> = {}) => new TextRun({ text, font: FONT, size: 21, ...o });

  const heading = (text: string) =>
    p([run(text.toUpperCase(), { bold: true, size: 22, color: accent, characterSpacing: 20 })], {
      spacing: { before: 240, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent, space: 2 } },
    });

  const entry = (e: Entry) => {
    const dates = [e.start, e.end].filter(Boolean).join(" – ");
    const out = [
      p([run(e.title || e.org, { bold: true }), ...(dates ? [run(`\t${dates}`)] : [])], {
        tabStops: [{ type: TabStopType.RIGHT, position: right }],
        spacing: { before: 120 },
      }),
    ];
    const sub = [e.title ? e.org : "", e.location].filter(Boolean).join(" · ");
    if (sub) out.push(p([run(sub, { italics: true, color: "555555" })]));
    for (const b of e.bullets.split("\n").map((x) => x.trim().replace(/^[-•*·]\s*/, "")).filter(Boolean)) {
      out.push(new Paragraph({ children: [run(b)], numbering: { reference: "bullets", level: 0 }, spacing: { after: 20 } }));
    }
    return out;
  };

  const b = r.basics;
  const contact = [b.email, b.phone, b.location, ...b.links.split("\n")].map((s) => s.trim()).filter(Boolean).join("  |  ");
  const children: InstanceType<typeof Paragraph>[] = [];
  if (b.name) children.push(p([run(b.name, { bold: true, size: 40, color: accent })], { alignment: AlignmentType.LEFT }));
  if (b.headline) children.push(p([run(b.headline, { size: 24, color: "444444" })]));
  if (contact) children.push(p([run(contact, { size: 19, color: "444444" })], { spacing: { after: 120 } }));

  for (const key of r.order) {
    if (key === "summary" && r.summary.trim()) children.push(heading("Summary"), p([run(r.summary.trim())]));
    if (key === "experience" && r.experience.some(hasContent)) children.push(heading("Experience"), ...r.experience.filter(hasContent).flatMap(entry));
    if (key === "projects" && r.projects.some(hasContent)) children.push(heading("Projects"), ...r.projects.filter(hasContent).flatMap(entry));
    if (key === "education" && r.education.some(hasContent)) children.push(heading("Education"), ...r.education.filter(hasContent).flatMap(entry));
    if (key === "skills" && r.skills.some((s) => s.items.trim())) {
      children.push(heading("Skills"));
      for (const s of r.skills.filter((x) => x.items.trim()))
        children.push(p([...(s.label ? [run(`${s.label}: `, { bold: true })] : []), run(s.items)], { spacing: { after: 40 } }));
    }
    if (key === "extras")
      for (const x of r.extras.filter((s) => s.items.trim())) children.push(heading(x.label || "More"), p([run(x.items)]));
  }

  const doc = new Document({
    creator: b.name || "Morphy",
    title: b.name ? `${b.name} resume` : "Resume",
    numbering: {
      config: [
        {
          reference: "bullets",
          levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: r.settings.paper === "a4" ? { width: 11906, height: 16838 } : { width: 12240, height: 15840 },
            margin: { top: 900, bottom: 900, left: margin, right: margin },
          },
        },
        children,
      },
    ],
  });
  return Packer.toBlob(doc);
}

export async function letterDocx(r: Resume, l: CoverLetter): Promise<Blob> {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun } = d;
  const accent = r.settings.accent.replace("#", "");
  const run = (text: string, o: Record<string, unknown> = {}) => new TextRun({ text, font: FONT, size: 22, ...o });
  const para = (text: string, o: Record<string, unknown> = {}, after = 200) => new Paragraph({ children: [run(text, o)], spacing: { after } });
  const b = r.basics;
  const contact = [b.email, b.phone, b.location].map((s) => s.trim()).filter(Boolean).join("  |  ");
  const children = [
    ...(b.name ? [para(b.name, { bold: true, size: 36, color: accent }, 40)] : []),
    ...(contact ? [para(contact, { size: 19, color: "444444" }, 360)] : []),
    ...(l.date ? [para(l.date)] : []),
    ...[l.recipient, l.company, ...l.companyAddress.split("\n")].map((s) => s.trim()).filter(Boolean).map((s, i, a) => para(s, {}, i === a.length - 1 ? 240 : 0)),
    para(`Dear ${l.recipient.trim() || "Hiring team"},`),
    ...l.body.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x) => para(x.replace(/\n/g, " "))),
    para(l.signoff || "Sincerely,", {}, 480),
    para(b.name || ""),
  ];
  const doc = new Document({
    creator: b.name || "Morphy",
    title: "Cover letter",
    sections: [{ properties: { page: { margin: { top: 1200, bottom: 1200, left: 1200, right: 1200 }, size: r.settings.paper === "a4" ? { width: 11906, height: 16838 } : { width: 12240, height: 15840 } } }, children }],
  });
  return Packer.toBlob(doc);
}
