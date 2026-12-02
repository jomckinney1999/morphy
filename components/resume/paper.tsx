import type { CoverLetter, Entry, Resume } from "@/lib/resume/model";
import { hasContent } from "@/lib/resume/coach";

/**
 * The page itself, used for both the live preview and the PDF (the browser's
 * print-to-PDF), so what you see is exactly what you download. Everything is
 * real text in one column, in reading order: that's what applicant tracking
 * systems parse reliably. No tables for layout, no text in images, no sidebars.
 */

const lines = (s: string) => s.split("\n").map((x) => x.trim().replace(/^[-•*·]\s*/, "")).filter(Boolean);

function Contact({ r }: { r: Resume }) {
  const b = r.basics;
  const items = [b.email, b.phone, b.location, ...lines(b.links)].filter(Boolean);
  if (!items.length) return null;
  return (
    <p className="rp-contact">
      {items.map((x, i) => (
        <span key={i}>{x}</span>
      ))}
    </p>
  );
}

function EntryBlock({ e }: { e: Entry }) {
  const dates = [e.start, e.end].filter(Boolean).join(" – ");
  const sub = [e.title ? e.org : "", e.location].filter(Boolean).join(" · ");
  const bl = lines(e.bullets);
  return (
    <div className="rp-entry">
      <div className="rp-entry-head">
        <h3>{e.title || e.org}</h3>
        {dates && <span className="rp-dates">{dates}</span>}
      </div>
      {sub && <p className="rp-sub">{sub}</p>}
      {bl.length > 0 && (
        <ul>
          {bl.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ResumePaper({ r }: { r: Resume }) {
  const b = r.basics;
  const sections = r.order.map((key) => {
    switch (key) {
      case "summary":
        return r.summary.trim() ? (
          <section key={key}>
            <h2>Summary</h2>
            <p className="rp-summary">{r.summary.trim()}</p>
          </section>
        ) : null;
      case "experience":
      case "projects":
      case "education": {
        const list = r[key].filter(hasContent);
        return list.length ? (
          <section key={key}>
            <h2>{key === "experience" ? "Experience" : key === "projects" ? "Projects" : "Education"}</h2>
            {list.map((e) => (
              <EntryBlock key={e.id} e={e} />
            ))}
          </section>
        ) : null;
      }
      case "skills": {
        const list = r.skills.filter((s) => s.items.trim());
        return list.length ? (
          <section key={key}>
            <h2>Skills</h2>
            <dl className="rp-skills">
              {list.map((s) => (
                <div key={s.id}>
                  {s.label && <dt>{s.label}</dt>}
                  <dd>{s.items}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null;
      }
      case "extras":
        return r.extras
          .filter((s) => s.items.trim())
          .map((x) => (
            <section key={x.id}>
              <h2>{x.label || "More"}</h2>
              <p className="rp-summary">{x.items}</p>
            </section>
          ));
    }
  });
  return (
    <article className={`paper rp t-${r.settings.template}`} style={{ ["--rp-accent" as string]: r.settings.accent }} data-paper={r.settings.paper}>
      <header className="rp-head">
        <h1>{b.name || "Your Name"}</h1>
        {b.headline && <p className="rp-headline">{b.headline}</p>}
        <Contact r={r} />
      </header>
      {sections}
    </article>
  );
}

export function LetterPaper({ r, l }: { r: Resume; l: CoverLetter }) {
  const b = r.basics;
  const paras = l.body.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const to = [l.recipient, l.company, ...l.companyAddress.split("\n")].map((s) => s.trim()).filter(Boolean);
  return (
    <article className={`paper rp rl t-${r.settings.template}`} style={{ ["--rp-accent" as string]: r.settings.accent }} data-paper={r.settings.paper}>
      <header className="rp-head">
        <h1>{b.name || "Your Name"}</h1>
        {b.headline && <p className="rp-headline">{b.headline}</p>}
        <Contact r={r} />
      </header>
      <div className="rl-body">
        {l.date && <p className="rl-date">{l.date}</p>}
        {to.length > 0 && (
          <p className="rl-to">
            {to.map((x, i) => (
              <span key={i}>{x}</span>
            ))}
          </p>
        )}
        <p>Dear {l.recipient.trim() || "Hiring team"},</p>
        {paras.length ? paras.map((x, i) => <p key={i}>{x}</p>) : <p className="rl-empty">Your letter will appear here.</p>}
        <p className="rl-sign">
          <span>{l.signoff || "Sincerely,"}</span>
          <span>{b.name}</span>
        </p>
      </div>
    </article>
  );
}
