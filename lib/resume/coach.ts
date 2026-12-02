import type { Resume } from "./model";

/**
 * The checks people pay resume sites for, done as plain rules on this device.
 * Every tip names a pattern in the line, never rewrites it: the words stay
 * the person's own.
 */

export type Tip = { level: "fix" | "tip"; text: string };

const WEAK_OPENERS: [RegExp, string][] = [
  [/^(was |were )?responsible for\b/i, "“Responsible for” says what the job was, not what you did. Start with what you did: Led, Built, Cut…"],
  [/^(helped|assisted)( with| in| to)?\b/i, "“Helped” hides your part. Say what you did yourself."],
  [/^worked (on|with)\b/i, "“Worked on” is vague. What did you build, fix or change?"],
  [/^(duties|tasks) (included|were)\b/i, "This reads like a job description. Say what changed because you were there."],
  [/^involved in\b/i, "“Involved in” sounds like you watched. What was your part?"],
  [/^participated in\b/i, "“Participated in” undersells it. What did you contribute?"],
  [/^(i|my) /i, "Resumes skip “I”. Start with the verb."],
  [/^(handled|dealt with)\b/i, "“Handled” is flat. Managed? Resolved? Owned?"],
];

const BUZZ = /\b(synerg\w*|go-getter|team player|hard[- ]working|detail[- ]oriented|results[- ]driven|self[- ]starter|think outside the box|dynamic|passionate)\b/i;

export function bulletTips(line: string): Tip[] {
  const t = line.trim().replace(/^[-•*·]\s*/, "");
  if (!t) return [];
  const tips: Tip[] = [];
  for (const [re, msg] of WEAK_OPENERS) if (re.test(t)) { tips.push({ level: "fix", text: msg }); break; }
  if (!/\d|%|\$|£|€/.test(t)) tips.push({ level: "tip", text: "No number. How many, how much, how fast? Even a rough one helps." });
  const words = t.split(/\s+/).length;
  if (words > 32) tips.push({ level: "tip", text: `${words} words. Two lines is the most most readers take in; try to trim.` });
  if (words < 5) tips.push({ level: "tip", text: "Very short. Add what it changed." });
  const buzz = BUZZ.exec(t);
  if (buzz) tips.push({ level: "tip", text: `“${buzz[0]}” is a word everyone uses. Show it instead of saying it.` });
  if (/\b(was|were|been) \w+ed\b/i.test(t)) tips.push({ level: "tip", text: "Sounds passive. Who did it? You did." });
  return tips;
}

export type Check = { ok: boolean; text: string };

/** The whole-resume checklist shown in the coach panel. */
export function resumeChecks(r: Resume): { checks: Check[]; words: number; score: number } {
  const bullets = [...r.experience, ...r.projects].flatMap((e) => e.bullets.split("\n")).map((b) => b.trim()).filter(Boolean);
  const withNumbers = bullets.filter((b) => /\d|%|\$/.test(b)).length;
  const weak = bullets.filter((b) => bulletTips(b).some((t) => t.level === "fix")).length;
  const text = plainText(r);
  const words = text.split(/\s+/).filter(Boolean).length;
  const email = r.basics.email.trim();
  const checks: Check[] = [
    { ok: !!r.basics.name.trim(), text: "Your name is at the top" },
    { ok: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), text: email ? "Email looks valid" : "Add an email address" },
    { ok: !!r.basics.phone.trim() || !!r.basics.links.trim(), text: "A second way to reach you (phone or LinkedIn)" },
    { ok: r.experience.some((e) => e.title.trim() && e.org.trim()), text: "At least one role with a title and company" },
    { ok: bullets.length >= 3, text: bullets.length ? `${bullets.length} bullet points (aim for 3–6 per recent role)` : "Add bullet points under your roles" },
    {
      ok: bullets.length > 0 && withNumbers / bullets.length >= 0.5,
      text: bullets.length ? `${withNumbers} of ${bullets.length} bullets have a number (aim for half or more)` : "Bullets with numbers stand out",
    },
    { ok: weak === 0, text: weak ? `${weak} bullet${weak === 1 ? "" : "s"} open weakly (see the tips under each)` : "Every bullet opens with what you did" },
    { ok: words >= 150 && words <= 750, text: words < 150 ? `${words} words: thin. Most one-page resumes run 300–600.` : words > 750 ? `${words} words: long. Recruiters skim; one page wins unless you have 10+ years.` : `${words} words: a good length` },
    { ok: r.skills.some((s) => s.items.trim()), text: "A skills section (applicant tracking systems search it)" },
    { ok: !/\b(references available|curriculum vitae)\b/i.test(text), text: "No “References available on request” (it's assumed)" },
  ];
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  return { checks, words, score };
}

/** The resume as plain text: the TXT export, the word count and the job-match search all use it. */
export function plainText(r: Resume): string {
  const b = r.basics;
  const out: string[] = [];
  if (b.name) out.push(b.name.toUpperCase());
  if (b.headline) out.push(b.headline);
  const contact = [b.email, b.phone, b.location, ...b.links.split("\n")].map((s) => s.trim()).filter(Boolean);
  if (contact.length) out.push(contact.join(" | "));
  const entry = (e: Resume["experience"][number]) => {
    const head = [e.title, e.org].filter(Boolean).join(", ");
    const meta = [e.location, [e.start, e.end].filter(Boolean).join(" – ")].filter(Boolean).join(" | ");
    const lines = [head + (meta ? ` (${meta})` : "")];
    for (const l of e.bullets.split("\n").map((x) => x.trim()).filter(Boolean)) lines.push(`- ${l.replace(/^[-•*·]\s*/, "")}`);
    return lines.join("\n");
  };
  for (const key of r.order) {
    if (key === "summary" && r.summary.trim()) out.push(`\nSUMMARY\n${r.summary.trim()}`);
    if (key === "experience" && r.experience.some(hasContent)) out.push(`\nEXPERIENCE\n${r.experience.filter(hasContent).map(entry).join("\n\n")}`);
    if (key === "projects" && r.projects.some(hasContent)) out.push(`\nPROJECTS\n${r.projects.filter(hasContent).map(entry).join("\n\n")}`);
    if (key === "education" && r.education.some(hasContent)) out.push(`\nEDUCATION\n${r.education.filter(hasContent).map(entry).join("\n\n")}`);
    if (key === "skills" && r.skills.some((s) => s.items.trim()))
      out.push(`\nSKILLS\n${r.skills.filter((s) => s.items.trim()).map((s) => (s.label ? `${s.label}: ${s.items}` : s.items)).join("\n")}`);
    if (key === "extras") for (const x of r.extras.filter((s) => s.items.trim())) out.push(`\n${(x.label || "More").toUpperCase()}\n${x.items}`);
  }
  return out.join("\n").trim() + "\n";
}

export const hasContent = (e: { title: string; org: string; bullets: string }) => !!(e.title.trim() || e.org.trim() || e.bullets.trim());
