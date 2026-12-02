"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ACCENTS, SECTION_LABEL, TEMPLATES, blankEntry, draftLetter, emptyLetter, emptyResume, sampleResume, uid,
  type CoverLetter, type Entry, type ListSection, type Resume, type SectionKey,
} from "@/lib/resume/model";
import { bulletTips, plainText, resumeChecks } from "@/lib/resume/coach";
import { matchResume } from "@/lib/resume/match";
import { LetterPaper, ResumePaper } from "./paper";
import { Morphy } from "../morphy";

/**
 * The draft lives in this browser only (localStorage), never on a server.
 * The page says so, and "Delete my draft" wipes it.
 */
const STORE = "morphy.resume.v1";
type Saved = { resume: Resume; letter: CoverLetter; jd: string };
type Doc = "resume" | "letter";
type Panel = "content" | "design" | "check";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const fileBase = (r: Resume, what: string) => `${(r.basics.name.trim() || "My").replace(/[\\/:*?"<>|]+/g, "")} - ${what}`;

/* ───────────── small inputs ───────────── */

function Field({ label, value, onChange, placeholder, type = "text", wide }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; wide?: boolean;
}) {
  return (
    <label className={`rs-field ${wide ? "is-wide" : ""}`}>
      <span>{label}</span>
      <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Area({ label, value, onChange, placeholder, rows = 3, hint }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number; hint?: string;
}) {
  return (
    <label className="rs-field is-wide">
      <span>{label}{hint && <em>{hint}</em>}</span>
      <textarea value={value} rows={rows} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Bullets, one per line, with the coach's notes under any line that has one. */
function Bullets({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const notes = value
    .split("\n")
    .map((line, i) => ({ i, line: line.trim(), tips: bulletTips(line) }))
    .filter((x) => x.tips.length);
  return (
    <div className="rs-field is-wide">
      <label>
        <span>Bullet points <em>one per line</em></span>
        <textarea value={value} rows={Math.max(3, value.split("\n").length + 1)} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      </label>
      {notes.length > 0 && (
        <details className="rs-notes">
          <summary>
            <span className="rs-notes-dot" aria-hidden />
            Coach has {notes.reduce((n, x) => n + x.tips.length, 0)} note{notes.reduce((n, x) => n + x.tips.length, 0) === 1 ? "" : "s"}
          </summary>
          <ul>
            {notes.map((n) => (
              <li key={n.i}>
                <q>{n.line.length > 60 ? `${n.line.slice(0, 60)}…` : n.line}</q>
                {n.tips.map((t, j) => (
                  <span key={j} className={`rs-tip is-${t.level}`}>{t.text}</span>
                ))}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Row({ children, onUp, onDown, onRemove, label }: {
  children: React.ReactNode; onUp?: () => void; onDown?: () => void; onRemove: () => void; label: string;
}) {
  return (
    <div className="rs-item">
      <div className="rs-item-tools">
        <button type="button" onClick={onUp} disabled={!onUp} aria-label={`Move ${label} up`} title="Move up">↑</button>
        <button type="button" onClick={onDown} disabled={!onDown} aria-label={`Move ${label} down`} title="Move down">↓</button>
        <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} title="Remove">✕</button>
      </div>
      {children}
    </div>
  );
}

function move<T>(list: T[], i: number, d: -1 | 1): T[] {
  const next = list.slice();
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** Shows the page at its real size, scaled down to fit the column (and back up to 1:1 at most). */
function PaperFit({ children }: { children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const paper = i.firstElementChild as HTMLElement | null;
      if (!paper) return;
      const scale = Math.min(1, o.clientWidth / paper.offsetWidth);
      setFit({ scale, height: paper.offsetHeight * scale });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} style={{ height: fit.height || undefined }}>
      <div ref={inner} className="paper-fit" style={{ transform: `scale(${fit.scale})`, width: "max-content" }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Printing (which is how the PDF is made) copies the page into a bare sheet
 * on <body> and hides everything else, so nothing from the site prints.
 * Works for the button and for Ctrl/⌘+P alike.
 */
function usePrintSheet() {
  useEffect(() => {
    const before = () => {
      const src = document.querySelector(".studio .print-root .paper");
      if (!src) return;
      document.getElementById("print-sheet")?.remove(); // never two copies, however often this fires
      const sheet = document.createElement("div");
      sheet.id = "print-sheet";
      sheet.appendChild(src.cloneNode(true));
      document.body.appendChild(sheet);
      document.documentElement.classList.add("printing");
    };
    const after = () => {
      document.getElementById("print-sheet")?.remove();
      document.documentElement.classList.remove("printing");
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
}

/* ───────────── the studio ───────────── */

export function ResumeStudio() {
  const [resume, setResume] = useState<Resume>(sampleResume);
  const [letter, setLetter] = useState<CoverLetter>(emptyLetter);
  const [jd, setJd] = useState("");
  const [doc, setDoc] = useState<Doc>("resume");
  const [panel, setPanel] = useState<Panel>("content");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [loaded, setLoaded] = useState(false);
  const [isSample, setIsSample] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  usePrintSheet();

  // Load the draft from this browser, if there is one.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const s = JSON.parse(raw) as Saved;
        if (s.resume?.version === 1) {
          setResume({ ...emptyResume(), ...s.resume, settings: { ...emptyResume().settings, ...s.resume.settings } });
          setLetter({ ...emptyLetter(), ...s.letter });
          setJd(s.jd ?? "");
          setIsSample(false);
        }
      }
    } catch { /* private mode or damaged: start from the example */ }
    setLoaded(true);
  }, []);

  // Autosave (on this device only) once someone has started their own.
  useEffect(() => {
    if (!loaded || isSample) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(STORE, JSON.stringify({ resume, letter, jd } satisfies Saved)); } catch { /* full or blocked */ }
    }, 400);
    return () => clearTimeout(t);
  }, [resume, letter, jd, loaded, isSample]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(t);
  }, [note]);

  // Any edit to the example makes it yours (and starts saving it).
  const edit = (fn: (r: Resume) => Resume) => { setResume(fn); setIsSample(false); };
  const editLetter = (patch: Partial<CoverLetter>) => { setLetter((l) => ({ ...l, ...patch })); setIsSample(false); };
  const setBasics = (k: keyof Resume["basics"], v: string) => edit((r) => ({ ...r, basics: { ...r.basics, [k]: v } }));

  const entries = (key: "experience" | "projects" | "education") => ({
    update: (i: number, patch: Partial<Entry>) => edit((r) => ({ ...r, [key]: r[key].map((e, j) => (j === i ? { ...e, ...patch } : e)) })),
    add: () => edit((r) => ({ ...r, [key]: [...r[key], blankEntry()] })),
    remove: (i: number) => edit((r) => ({ ...r, [key]: r[key].filter((_, j) => j !== i) })),
    move: (i: number, d: -1 | 1) => edit((r) => ({ ...r, [key]: move(r[key], i, d) })),
  });
  const lists = (key: "skills" | "extras") => ({
    update: (i: number, patch: Partial<ListSection>) => edit((r) => ({ ...r, [key]: r[key].map((e, j) => (j === i ? { ...e, ...patch } : e)) })),
    add: (label = "") => edit((r) => ({ ...r, [key]: [...r[key], { id: uid(), label, items: "" }] })),
    remove: (i: number) => edit((r) => ({ ...r, [key]: r[key].filter((_, j) => j !== i) })),
    move: (i: number, d: -1 | 1) => edit((r) => ({ ...r, [key]: move(r[key], i, d) })),
  });

  const checks = useMemo(() => resumeChecks(resume), [resume]);
  const text = useMemo(() => plainText(resume), [resume]);
  const match = useMemo(() => (jd.trim().split(/\s+/).length >= 20 ? matchResume(text + "\n" + letter.body, jd) : null), [text, letter.body, jd]);

  /* ── exports ── */
  const printPdf = () => {
    const prev = document.title;
    // Browsers name the PDF after the page title.
    document.title = fileBase(resume, doc === "resume" ? "Resume" : "Cover letter");
    window.print();
    setTimeout(() => { document.title = prev; }, 500);
  };
  const exportDocx = async () => {
    setBusy("word");
    try {
      const m = await import("@/lib/resume/docx");
      const blob = doc === "resume" ? await m.resumeDocx(resume) : await m.letterDocx(resume, letter);
      download(blob, `${fileBase(resume, doc === "resume" ? "Resume" : "Cover letter")}.docx`);
    } finally { setBusy(null); }
  };
  const exportTxt = () => {
    const body = doc === "resume"
      ? text
      : [letter.date, "", `Dear ${letter.recipient || "Hiring team"},`, "", letter.body.trim(), "", letter.signoff, resume.basics.name].join("\n") + "\n";
    download(new Blob([body], { type: "text/plain" }), `${fileBase(resume, doc === "resume" ? "Resume" : "Cover letter")}.txt`);
  };
  const saveFile = () =>
    download(new Blob([JSON.stringify({ resume, letter, jd } satisfies Saved, null, 2)], { type: "application/json" }), `${fileBase(resume, "Resume")}.morphy.json`);
  const loadFile = async (f: File) => {
    try {
      const s = JSON.parse(await f.text()) as Saved;
      if (s.resume?.version !== 1) throw new Error();
      setResume({ ...emptyResume(), ...s.resume });
      setLetter({ ...emptyLetter(), ...s.letter });
      setJd(s.jd ?? "");
      setIsSample(false);
      setNote("Resume loaded.");
    } catch {
      setNote("That isn't a resume file saved from Morphy.");
    }
  };
  const wipe = () => {
    if (!confirm("Delete your resume and cover letter from this browser? This can't be undone. (Save a resume file first if you want a copy.)")) return;
    try { localStorage.removeItem(STORE); } catch { /* fine */ }
    setResume(sampleResume());
    setLetter(emptyLetter());
    setJd("");
    setIsSample(true);
    setNote("Deleted. Nothing of yours is left in this browser.");
  };
  const startBlank = () => {
    setResume(emptyResume());
    setLetter(emptyLetter());
    setIsSample(false);
    setPanel("content");
  };

  const r = resume;
  const ex = entries("experience");
  const pj = entries("projects");
  const ed = entries("education");
  const sk = lists("skills");
  const xt = lists("extras");

  return (
    <div className={`studio is-${mobileView}`}>
      <div className="studio-bar">
        <div className="seg" role="tablist" aria-label="Document">
          <button role="tab" aria-selected={doc === "resume"} className={doc === "resume" ? "is-on" : ""} onClick={() => setDoc("resume")}>Resume</button>
          <button role="tab" aria-selected={doc === "letter"} className={doc === "letter" ? "is-on" : ""} onClick={() => setDoc("letter")}>Cover letter</button>
        </div>
        <div className="seg seg-mobile" aria-label="View">
          <button className={mobileView === "edit" ? "is-on" : ""} onClick={() => setMobileView("edit")}>Edit</button>
          <button className={mobileView === "preview" ? "is-on" : ""} onClick={() => setMobileView("preview")}>Preview</button>
        </div>
        <div className="studio-actions">
          <button className="btn btn-primary btn-sm" onClick={printPdf}>Download PDF</button>
          <button className="btn btn-ghost btn-sm" onClick={exportDocx} disabled={busy === "word"}>{busy === "word" ? "Writing…" : "Word"}</button>
          <button className="btn btn-ghost btn-sm" onClick={exportTxt}>Text</button>
          <details className="more-menu">
            <summary className="btn btn-ghost btn-sm" aria-label="More actions">•••</summary>
            <div className="more-pop">
              <button onClick={saveFile}>Save resume file (.json)</button>
              <button onClick={() => fileRef.current?.click()}>Open a saved resume file</button>
              <button onClick={startBlank}>Start from a blank page</button>
              <button onClick={() => { setResume(sampleResume()); setIsSample(false); }}>Load the example</button>
              <button className="is-danger" onClick={wipe}>Delete my draft from this browser</button>
            </div>
          </details>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) loadFile(f); e.target.value = ""; }} />
        </div>
      </div>

      {note && <p className="studio-note" role="status">{note}</p>}

      {isSample && loaded && (
        <div className="studio-sample">
          <Morphy mood="happy" size={44} />
          <p>This is an example resume. Edit anything to make it yours, or</p>
          <button className="btn btn-primary btn-sm" onClick={startBlank}>Start from a blank page</button>
        </div>
      )}

      <div className="studio-grid">
        {/* ───── editor ───── */}
        <div className="studio-editor card">
          {doc === "resume" ? (
            <>
              <div className="seg seg-wide" role="tablist" aria-label="Editor">
                {(["content", "design", "check"] as Panel[]).map((p) => (
                  <button key={p} role="tab" aria-selected={panel === p} className={panel === p ? "is-on" : ""} onClick={() => setPanel(p)}>
                    {p === "content" ? "Content" : p === "design" ? "Design" : <>Check <span className="score-pill">{checks.score}</span></>}
                  </button>
                ))}
              </div>

              {panel === "content" && (
                <div className="rs-sections">
                  <details open className="rs-section">
                    <summary>About you</summary>
                    <div className="rs-fields">
                      <Field label="Full name" value={r.basics.name} onChange={(v) => setBasics("name", v)} placeholder="Jordan Rivera" />
                      <Field label="Headline" value={r.basics.headline} onChange={(v) => setBasics("headline", v)} placeholder="Data Analyst" />
                      <Field label="Email" type="email" value={r.basics.email} onChange={(v) => setBasics("email", v)} placeholder="you@email.com" />
                      <Field label="Phone" type="tel" value={r.basics.phone} onChange={(v) => setBasics("phone", v)} placeholder="(555) 555-5555" />
                      <Field label="Location" value={r.basics.location} onChange={(v) => setBasics("location", v)} placeholder="City, State" wide />
                      <Area label="Links" hint="one per line" value={r.basics.links} onChange={(v) => setBasics("links", v)} placeholder={"linkedin.com/in/you\ngithub.com/you"} rows={2} />
                    </div>
                  </details>

                  <details open className="rs-section">
                    <summary>Summary</summary>
                    <Area label="Two or three sentences" value={r.summary} onChange={(v) => edit((x) => ({ ...x, summary: v }))} rows={4}
                      placeholder="What you do, how long you've done it, and the result you're proudest of." />
                  </details>

                  {([["experience", "Experience", ex, "Job title", "Company"], ["projects", "Projects", pj, "Project name", "Link (optional)"], ["education", "Education", ed, "Degree", "School"]] as const).map(
                    ([key, label, api, t1, t2]) => (
                      <details key={key} open={key !== "projects"} className="rs-section">
                        <summary>{label} <span className="muted">· {r[key].length}</span></summary>
                        {r[key].map((e, i) => (
                          <Row key={e.id} label={e.title || label} onUp={i > 0 ? () => api.move(i, -1) : undefined}
                            onDown={i < r[key].length - 1 ? () => api.move(i, 1) : undefined} onRemove={() => api.remove(i)}>
                            <div className="rs-fields">
                              <Field label={t1} value={e.title} onChange={(v) => api.update(i, { title: v })} />
                              <Field label={t2} value={e.org} onChange={(v) => api.update(i, { org: v })} />
                              <Field label="Start" value={e.start} onChange={(v) => api.update(i, { start: v })} placeholder="Mar 2023" />
                              <Field label="End" value={e.end} onChange={(v) => api.update(i, { end: v })} placeholder="Present" />
                              {key !== "projects" && <Field label="Location" value={e.location} onChange={(v) => api.update(i, { location: v })} wide />}
                              {key === "education" ? (
                                <Area label="Details" hint="optional, one per line" value={e.bullets} onChange={(v) => api.update(i, { bullets: v })} rows={2}
                                  placeholder="GPA 3.7 · Dean's list · Thesis on…" />
                              ) : (
                                <Bullets value={e.bullets} onChange={(v) => api.update(i, { bullets: v })}
                                  placeholder={key === "experience" ? "Cut month-end reporting from 3 days to 4 hours by automating it in Python" : "What it does, and one result"} />
                              )}
                            </div>
                          </Row>
                        ))}
                        <button className="rs-add" onClick={api.add}>+ Add {key === "experience" ? "a role" : key === "projects" ? "a project" : "a school"}</button>
                      </details>
                    ),
                  )}

                  <details open className="rs-section">
                    <summary>Skills</summary>
                    {r.skills.map((s, i) => (
                      <Row key={s.id} label={s.label || "skills row"} onUp={i > 0 ? () => sk.move(i, -1) : undefined}
                        onDown={i < r.skills.length - 1 ? () => sk.move(i, 1) : undefined} onRemove={() => sk.remove(i)}>
                        <div className="rs-fields">
                          <Field label="Group" value={s.label} onChange={(v) => sk.update(i, { label: v })} placeholder="Languages" />
                          <Field label="Skills, comma separated" value={s.items} onChange={(v) => sk.update(i, { items: v })} placeholder="SQL, Python, Excel" />
                        </div>
                      </Row>
                    ))}
                    <button className="rs-add" onClick={() => sk.add()}>+ Add a skills row</button>
                  </details>

                  <details className="rs-section">
                    <summary>More <span className="muted">· certifications, awards, languages</span></summary>
                    {r.extras.map((s, i) => (
                      <Row key={s.id} label={s.label || "section"} onUp={i > 0 ? () => xt.move(i, -1) : undefined}
                        onDown={i < r.extras.length - 1 ? () => xt.move(i, 1) : undefined} onRemove={() => xt.remove(i)}>
                        <div className="rs-fields">
                          <Field label="Section title" value={s.label} onChange={(v) => xt.update(i, { label: v })} placeholder="Certifications" wide />
                          <Area label="Content" value={s.items} onChange={(v) => xt.update(i, { items: v })} rows={2} />
                        </div>
                      </Row>
                    ))}
                    <div className="rs-quick">
                      {["Certifications", "Awards", "Languages", "Volunteering", "Publications"].map((l) => (
                        <button key={l} className="chip" onClick={() => xt.add(l)}>+ {l}</button>
                      ))}
                    </div>
                  </details>
                </div>
              )}

              {panel === "design" && (
                <div className="rs-design">
                  <h3>Template</h3>
                  <div className="tpl-grid">
                    {TEMPLATES.map((t) => (
                      <button key={t.id} className={`tpl ${r.settings.template === t.id ? "is-on" : ""}`}
                        onClick={() => edit((x) => ({ ...x, settings: { ...x.settings, template: t.id } }))} aria-pressed={r.settings.template === t.id}>
                        <span className={`tpl-thumb t-${t.id}`} aria-hidden><i /><i /><i /><i /></span>
                        <b>{t.label}</b>
                        <small>{t.blurb}</small>
                      </button>
                    ))}
                  </div>
                  <p className="rs-ats">All four are single-column with real text, the layout applicant tracking systems read most reliably.</p>

                  <h3>Accent colour</h3>
                  <div className="swatches">
                    {ACCENTS.map((a) => (
                      <button key={a.id} className={`swatch ${r.settings.accent === a.value ? "is-on" : ""}`} style={{ background: a.value }}
                        aria-label={a.label} aria-pressed={r.settings.accent === a.value} title={a.label}
                        onClick={() => edit((x) => ({ ...x, settings: { ...x.settings, accent: a.value } }))} />
                    ))}
                  </div>

                  <h3>Paper</h3>
                  <div className="seg">
                    {(["letter", "a4"] as const).map((p) => (
                      <button key={p} className={r.settings.paper === p ? "is-on" : ""} onClick={() => edit((x) => ({ ...x, settings: { ...x.settings, paper: p } }))}>
                        {p === "letter" ? "US Letter" : "A4"}
                      </button>
                    ))}
                  </div>

                  <h3>Section order</h3>
                  <ol className="order-list">
                    {r.order.map((k, i) => (
                      <li key={k}>
                        <span>{SECTION_LABEL[k]}</span>
                        <button onClick={() => edit((x) => ({ ...x, order: move(x.order, i, -1) as SectionKey[] }))} disabled={i === 0} aria-label={`Move ${SECTION_LABEL[k]} up`}>↑</button>
                        <button onClick={() => edit((x) => ({ ...x, order: move(x.order, i, 1) as SectionKey[] }))} disabled={i === r.order.length - 1} aria-label={`Move ${SECTION_LABEL[k]} down`}>↓</button>
                      </li>
                    ))}
                  </ol>
                  <p className="rs-ats">Students and new grads often put Education first.</p>
                </div>
              )}

              {panel === "check" && (
                <div className="rs-check">
                  <div className="score-row">
                    <div className="score-ring" style={{ ["--p" as string]: checks.score }}><b>{checks.score}</b></div>
                    <div>
                      <h3>Resume check</h3>
                      <p className="muted">Ten things recruiters notice first. Checked here, on your device.</p>
                    </div>
                  </div>
                  <ul className="check-list">
                    {checks.checks.map((c) => (
                      <li key={c.text} className={c.ok ? "is-ok" : "is-no"}>
                        <span aria-hidden>{c.ok ? "✓" : "!"}</span>{c.text}
                      </li>
                    ))}
                  </ul>

                  <h3 className="rs-jd-h">Match a job post</h3>
                  <p className="muted">Paste the job description. Morphy finds the terms it leans on and checks which ones your resume (and cover letter) already use.</p>
                  <textarea className="rs-jd" rows={6} value={jd} onChange={(e) => { setJd(e.target.value); setIsSample(false); }} placeholder="Paste the full job description here…" />
                  {jd.trim() && !match && <p className="muted">Paste a bit more of the posting (at least a paragraph).</p>}
                  {match && (
                    <div className="match">
                      <p className="match-score"><b>{match.score}%</b> of {match.total} key terms found</p>
                      <div className="match-bar"><i style={{ width: `${match.score}%` }} /></div>
                      {match.missing.length > 0 && (
                        <>
                          <p className="match-label">Missing: work in the ones that are honestly true for you</p>
                          <p className="match-tags">{match.missing.map((t) => <span key={t} className="tag tag-miss">{t}</span>)}</p>
                        </>
                      )}
                      {match.matched.length > 0 && (
                        <>
                          <p className="match-label">Already there</p>
                          <p className="match-tags">{match.matched.map((t) => <span key={t} className="tag tag-hit">{t}</span>)}</p>
                        </>
                      )}
                      <p className="rs-ats">This counts shared words, roughly what an applicant tracking system&apos;s search sees. It isn&apos;t any company&apos;s real filter, and a resume stuffed with keywords reads badly to the human who sees it next.</p>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="rs-sections">
              <p className="muted rs-letter-intro">Your name and contact details come from the resume, and the template and colour match it.</p>
              <div className="rs-fields">
                <Field label="Job title" value={letter.role} onChange={(v) => editLetter({ role: v })} placeholder="Senior Data Analyst" />
                <Field label="Company" value={letter.company} onChange={(v) => editLetter({ company: v })} placeholder="Acme Corp" />
                <Field label="Addressed to" value={letter.recipient} onChange={(v) => editLetter({ recipient: v })} placeholder="Hiring team, or a name" />
                <Field label="Date" value={letter.date} onChange={(v) => editLetter({ date: v })} />
                <Area label="Company address" hint="optional" value={letter.companyAddress} onChange={(v) => editLetter({ companyAddress: v })} rows={2} />
                <Area label="Letter" hint="blank line between paragraphs" value={letter.body} onChange={(v) => editLetter({ body: v })} rows={14}
                  placeholder="Three or four short paragraphs: why this job, one result that proves you can do it, how you work, and a thank-you." />
                <Field label="Sign-off" value={letter.signoff} onChange={(v) => editLetter({ signoff: v })} wide />
              </div>
              <button className="btn btn-ghost btn-sm rs-draft" onClick={() => {
                if (letter.body.trim() && !confirm("Replace your letter with a fresh first draft?")) return;
                editLetter({ body: draftLetter(resume, letter) });
              }}>
                Write a first draft from my resume
              </button>
              <p className="rs-ats">The draft fills in your role, your numbers and your skills, and leaves [brackets] where only you can say it. Rewrite those: a letter that could go to any company convinces no one.</p>
            </div>
          )}
        </div>

        {/* ───── preview ───── */}
        <div className="studio-preview" aria-label="Preview">
          {/* Page size and margins for the PDF, kept in step with the Paper setting. */}
          <style>{`@page { size: ${resume.settings.paper === "a4" ? "A4" : "letter"}; margin: ${resume.settings.template === "compact" ? "0.42in 0.5in" : "0.55in 0.6in"}; }`}</style>
          <div className="paper-wrap">
            <div className="print-root">
              <PaperFit key={`${doc}-${resume.settings.paper}`}>
                {doc === "resume" ? <ResumePaper r={resume} /> : <LetterPaper r={resume} l={letter} />}
              </PaperFit>
            </div>
          </div>
          <p className="preview-foot muted">
            {doc === "resume" ? `${checks.words} words · ` : ""}Saved in this browser only{isSample ? " once you edit" : ""}. Never on a server.
          </p>
        </div>
      </div>
    </div>
  );
}
