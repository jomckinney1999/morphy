/**
 * Job-description match: which of the posting's key terms the resume
 * already uses. It's keyword overlap, roughly what an applicant tracking
 * system's search sees, and the page says so; it isn't any company's
 * real filter, and stuffing keywords to raise it would be a mistake.
 */

const STOP = new Set(
  `a about above across after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their theirs them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours
  able ability across advantage apply applicants applicant benefits best bonus candidate candidates career closely company competitive culture day days degree desired employee employees employer environment equal etc excellent experience experienced familiarity fast-paced full get good great help high highly ideal including include includes job join knowledge level like looking make must new nice offer opportunity opportunities paced part per plus position preferred proven related required requirements requires responsibilities role salary seeking skills skill strong success successful team teams time understanding us using use well work working world year years within across ensure including other others based provide providing support supporting various own etc. e.g. i.e. will
  build building built complex design designing partner partnering senior junior lead present presenting own owning looking join drive driving deliver delivering create creating develop developing manage managing managers manager collaborate collaborating collaborative cross-functional fast growing growth impact impactful key large small world-class passion passionate motivated self years' hands-on hands deep solid exceptional clear effective effectively independently day-to-day ensure ensuring maintain maintaining identify identifying across multiple preferred bonus minimum qualifications qualification nice-to-have must-have responsibilities duties perform performing write writing written plan planning run running paid report reports`.split(/\s+/),
);

/** Skills that are two or three words: matched as one term even if the post says them once. */
const PHRASES = [
  "power bi", "a/b testing", "machine learning", "deep learning", "data modeling", "data visualization", "data analysis",
  "data engineering", "data science", "data pipelines", "data warehouse", "data warehousing", "data governance", "data quality",
  "project management", "product management", "program management", "stakeholder management", "account management",
  "change management", "risk management", "supply chain", "customer service", "customer success", "customer experience",
  "user research", "user experience", "ux design", "ui design", "visual design", "graphic design", "content marketing",
  "digital marketing", "email marketing", "social media", "google analytics", "google ads", "search engine optimization",
  "financial modeling", "financial analysis", "financial reporting", "accounts payable", "accounts receivable",
  "business intelligence", "business analysis", "business development", "sales operations", "revenue operations",
  "unit testing", "test automation", "ci/cd", "version control", "object-oriented programming", "rest api", "rest apis",
  "react native", "node.js", "next.js", "vue.js", "ruby on rails", "spring boot", "sql server", "google cloud",
  "microsoft excel", "excel", "vlookup", "pivot tables", "natural language processing", "computer vision",
  "statistical analysis", "statistical modeling", "time series", "regression analysis", "experiment design",
  "public speaking", "problem solving", "critical thinking", "attention to detail", "time management", "team leadership",
  "people management", "agile", "scrum", "kanban", "jira", "salesforce", "hubspot", "tableau", "looker", "snowflake",
];

// Short terms that matter and would otherwise be dropped for being short.
const SHORT_KEEP = new Set(["r", "c", "go", "ai", "ml", "bi", "qa", "ux", "ui", "ci", "cd", "hr", "pm", "seo", "sql", "aws", "gcp", "etl", "api", "kpi", "crm", "erp", "sap", "c#", "c++", ".net", "dbt", "nlp", "ios"]);

function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9+#./-]*[a-z0-9+#]|[a-z0-9]/g) ?? []).map((t) => t.replace(/\.$/, ""));
}

const useful = (t: string) => (t.length > 2 || SHORT_KEEP.has(t)) && !STOP.has(t) && !/^\d+$/.test(t);

export type MatchResult = { score: number; matched: string[]; missing: string[]; total: number };

/** Up to 30 terms: single words and two-word phrases ("project management", "power bi") the posting leans on. */
export function keyTerms(jd: string): string[] {
  const lower = ` ${jd.toLowerCase().replace(/\s+/g, " ")} `;
  const known = PHRASES.filter((ph) => ph.includes(" ") && contains(lower, ph));
  const toks = tokens(jd);
  const counts = new Map<string, number>();
  const bump = (k: string, n: number) => counts.set(k, (counts.get(k) ?? 0) + n);
  for (let i = 0; i < toks.length; i++) {
    const a = toks[i];
    if (useful(a)) bump(a, 1);
    const b = toks[i + 1];
    if (b && useful(a) && useful(b)) bump(`${a} ${b}`, 1.6); // phrases are more specific, weight them up
  }
  // A phrase that appears only once and whose words are common elsewhere is noise.
  const ranked = [...counts.entries()]
    .filter(([k, n]) => (k.includes(" ") ? n >= 3.2 : true))
    .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
  const picked: string[] = known.slice(0, 12);
  for (const [k] of ranked) {
    if (picked.length >= 30) break;
    // Skip a word already covered by a picked phrase, and vice versa.
    if (picked.some((p) => p.split(" ").includes(k) || k.split(" ").includes(p))) continue;
    // "campaign" and "campaigns" are one term.
    if (picked.some((p) => p === `${k}s` || `${p}s` === k || p === `${k}es` || `${p}es` === k)) continue;
    picked.push(k);
  }
  return picked;
}

function contains(haystack: string, term: string): boolean {
  const esc = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[\\s-]+");
  // Allow simple plurals and -ing/-ed on the last word: "dashboard" finds "dashboards".
  return new RegExp(`(^|[^a-z0-9+#])${esc}(s|es|ed|ing)?($|[^a-z0-9+#])`, "i").test(haystack);
}

export function matchResume(resumeText: string, jd: string): MatchResult {
  const terms = keyTerms(jd);
  const text = resumeText.toLowerCase();
  const matched = terms.filter((t) => contains(text, t));
  const missing = terms.filter((t) => !contains(text, t));
  return { score: terms.length ? Math.round((matched.length / terms.length) * 100) : 0, matched, missing, total: terms.length };
}
