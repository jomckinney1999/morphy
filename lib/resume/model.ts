/**
 * A resume is plain data. The editor writes it, every template and every
 * export (PDF, Word, text) reads the same object, and "Save resume file"
 * is this object as JSON, so nothing can drift between them.
 */

export type Entry = {
  id: string;
  title: string; // role, degree or project name
  org: string; // company, school or a link for a project
  location: string;
  start: string;
  end: string;
  /** One bullet per line. */
  bullets: string;
};

export type ListSection = { id: string; label: string; items: string };

export type SectionKey = "summary" | "experience" | "projects" | "education" | "skills" | "extras";

export type TemplateId = "classic" | "modern" | "compact" | "minimal";

export type Resume = {
  version: 1;
  basics: {
    name: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    links: string; // one per line
  };
  summary: string;
  experience: Entry[];
  projects: Entry[];
  education: Entry[];
  /** "Languages: Python, SQL" style rows. */
  skills: ListSection[];
  /** Certifications, awards, languages, volunteering… */
  extras: ListSection[];
  order: SectionKey[];
  settings: {
    template: TemplateId;
    accent: string;
    paper: "letter" | "a4";
  };
};

export type CoverLetter = {
  version: 1;
  recipient: string; // "Hiring team"
  company: string;
  companyAddress: string;
  role: string;
  date: string;
  body: string; // paragraphs separated by blank lines
  signoff: string;
};

export const SECTION_LABEL: Record<SectionKey, string> = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
  extras: "More",
};

export const ACCENTS = [
  { id: "ink", value: "#1c1a24", label: "Ink" },
  { id: "violet", value: "#5b3fd9", label: "Violet" },
  { id: "navy", value: "#1f3a68", label: "Navy" },
  { id: "teal", value: "#0f6b66", label: "Teal" },
  { id: "wine", value: "#8a1f3d", label: "Wine" },
  { id: "forest", value: "#2f5d2a", label: "Forest" },
];

export const TEMPLATES: { id: TemplateId; label: string; blurb: string }[] = [
  { id: "classic", label: "Classic", blurb: "Serif, centred name. Law, finance, academia." },
  { id: "modern", label: "Modern", blurb: "Clean sans with a colour accent. Most jobs." },
  { id: "compact", label: "Compact", blurb: "Tighter spacing to fit more on one page." },
  { id: "minimal", label: "Minimal", blurb: "Quiet, lots of white space. Design and product." },
];

let seq = 0;
export const uid = () => `e${Date.now().toString(36)}${(++seq).toString(36)}`;

export const blankEntry = (): Entry => ({ id: uid(), title: "", org: "", location: "", start: "", end: "", bullets: "" });

export function emptyResume(): Resume {
  return {
    version: 1,
    basics: { name: "", headline: "", email: "", phone: "", location: "", links: "" },
    summary: "",
    experience: [blankEntry()],
    projects: [],
    education: [blankEntry()],
    skills: [{ id: uid(), label: "Skills", items: "" }],
    extras: [],
    order: ["summary", "experience", "projects", "education", "skills", "extras"],
    settings: { template: "modern", accent: ACCENTS[1].value, paper: "letter" },
  };
}

/** A believable example, so the first thing anyone sees is a finished page, not a blank form. Invented person. */
export function sampleResume(): Resume {
  return {
    version: 1,
    basics: {
      name: "Jordan Rivera",
      headline: "Data Analyst",
      email: "jordan.rivera@example.com",
      phone: "(555) 014-2290",
      location: "Austin, TX",
      links: "linkedin.com/in/jordan-rivera-example\ngithub.com/jrivera-example",
    },
    summary:
      "Data analyst with 4 years turning messy operational data into decisions. Built the dashboards a 40-person sales team runs on, and cut monthly reporting from three days to one morning. Strongest in SQL, Python and explaining numbers to people who don't love numbers.",
    experience: [
      {
        id: uid(),
        title: "Data Analyst",
        org: "Brightline Logistics",
        location: "Austin, TX",
        start: "Mar 2023",
        end: "Present",
        bullets:
          "Built a Tableau sales dashboard used daily by 40 reps, replacing 12 weekly spreadsheets\nAutomated month-end reporting with Python and SQL, cutting it from 3 days to 4 hours\nFound a routing pattern behind 18% of late deliveries; the fix saved an estimated $240K a year\nTrained 9 managers to answer their own questions in the BI tool, halving ad-hoc requests",
      },
      {
        id: uid(),
        title: "Operations Analyst",
        org: "Northwind Retail",
        location: "Dallas, TX",
        start: "Jun 2021",
        end: "Feb 2023",
        bullets:
          "Forecast weekly demand for 300 stores with a seasonal model, improving accuracy by 11 points\nCleaned and merged three inventory systems into one reporting table of 2M rows\nPresented a monthly KPI review to regional directors",
      },
    ],
    projects: [
      {
        id: uid(),
        title: "Fantasy football win model",
        org: "github.com/jrivera-example/fantasy-model",
        location: "",
        start: "2024",
        end: "",
        bullets: "Predicted weekly player scores from 4 seasons of public stats, beating a 3-game average baseline by 6%",
      },
    ],
    education: [
      {
        id: uid(),
        title: "B.S. Economics, minor in Statistics",
        org: "University of Texas at Austin",
        location: "Austin, TX",
        start: "2017",
        end: "2021",
        bullets: "",
      },
    ],
    skills: [
      { id: uid(), label: "Analysis", items: "SQL, Python (pandas), R, Excel, A/B testing, forecasting" },
      { id: uid(), label: "Tools", items: "Tableau, Power BI, dbt, Snowflake, Git" },
    ],
    extras: [{ id: uid(), label: "Certifications", items: "Tableau Desktop Specialist (2023)" }],
    order: ["summary", "experience", "projects", "education", "skills", "extras"],
    settings: { template: "modern", accent: ACCENTS[1].value, paper: "letter" },
  };
}

export function emptyLetter(): CoverLetter {
  return {
    version: 1,
    recipient: "Hiring team",
    company: "",
    companyAddress: "",
    role: "",
    date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
    body: "",
    signoff: "Sincerely,",
  };
}

/** A first draft built from the resume, for someone to rewrite, not send as-is. */
export function draftLetter(r: Resume, l: CoverLetter): string {
  const role = l.role || "this role";
  const company = l.company || "your team";
  const job = r.experience.find((e) => e.title || e.org);
  const wins = r.experience
    .flatMap((e) => e.bullets.split("\n"))
    .map((b) => b.trim())
    .filter((b) => /\d/.test(b))
    .slice(0, 2);
  const skills = r.skills.map((s) => s.items).join(", ").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  return [
    `I'm writing to apply for ${role} at ${company}.${job ? ` I'm currently ${/^[aeiou]/i.test(job.title) ? "an" : "a"} ${job.title || "member of the team"}${job.org ? ` at ${job.org}` : ""}, and ` : " "}[say in one sentence why this company, specifically, and not just any job].`,
    wins.length
      ? `A couple of things I'm proud of: I ${wins.map((w) => lower(w).replace(/\.$/, "")).join(", and I ")}. [Connect one of these to a problem this role exists to solve.]`
      : "[Describe one result you're proud of, with a number in it, and connect it to what this role needs.]",
    skills.length ? `I work mostly in ${skills.join(", ")}, [name the one the job post leans on hardest and how you've used it].` : "[Name the skill the job post leans on hardest, and where you've used it.]",
    `I'd love to talk about how I could help ${company}. Thank you for your time.`,
  ].join("\n\n");
}
