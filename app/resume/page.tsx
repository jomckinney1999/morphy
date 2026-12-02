import type { Metadata } from "next";
import "@fontsource-variable/source-serif-4";
import "./resume.css";
import { Backdrop, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { ResumeStudio } from "@/components/resume/studio";
import { CoffeeLink } from "@/components/coffee";

export const metadata: Metadata = {
  title: "Free resume builder: PDF and Word, no watermark, no sign-up · Morphy",
  description:
    "Build a resume and cover letter, check it against a job description, and download it as PDF or Word. Free, no account, no watermark. Your resume stays on your device.",
};

const COMPARE: [string, string, string][] = [
  ["Download your PDF", "Often only after you pay, once the resume is already written", "Free, every time"],
  ["Watermark", "Common on free downloads", "Never"],
  ["Word (.docx) download", "Usually a paid feature", "Free"],
  ["Templates", "A few free, the rest paid", "All of them, free"],
  ["Resume check & job match", "Paid add-on", "Free, built in"],
  ["Cover letter", "Paid add-on", "Free, matches your resume"],
  ["Your resume lives", "On their servers, tied to an account", "In your browser only"],
  ["Price", "A cheap trial that renews at ~$20–$30 a month", "$0"],
];

const FAQ = [
  {
    q: "Is it really free? What's the catch?",
    a: "No catch. There's no paid plan and never will be. Your own browser builds the PDF and the Word file, so it costs us next to nothing to run. If it helps you land something, there's a coffee link, which unlocks nothing.",
  },
  {
    q: "Where is my resume saved?",
    a: "In this browser, on this device, and nowhere else. It isn't sent to a server, so we never see it. Clear it any time with “Delete my draft” in the ••• menu. To move it to another computer, use “Save resume file” and open it there.",
  },
  {
    q: "Will applicant tracking systems (ATS) read it?",
    a: "The templates are built for it: one column, real selectable text, standard section names, no tables, columns or text inside images. The PDF is text, not a picture, and the Word download is a real .docx. No builder can promise a particular company's system ranks you well. That comes down to what you write.",
  },
  {
    q: "How do I get the PDF?",
    a: "Press Download PDF. Your browser's print window opens with your resume ready: choose “Save as PDF” as the destination. Turn off “Headers and footers” if your browser shows that option, so the page has no URL printed on it.",
  },
  {
    q: "Does the job match use AI?",
    a: "No. It compares the words in the job description with the words in your resume, on your device. That's roughly what an ATS keyword search does. There's no AI writing either: that would mean sending your resume to someone else's servers.",
  },
];

export default function ResumePage() {
  return (
    <>
      <Backdrop />
      <SiteHeader active="resume" anchors={[{ href: "#compare", label: "Why free" }, { href: "#resume-faq", label: "FAQ" }]} />
      <main className="resume-main">
        <section className="resume-hero">
          <p className="eyebrow">
            <span className="pill">100% free</span> No watermark · No sign-up · Stays on your device
          </p>
          <h1>
            A resume that gets read.
            <br />
            <span className="grad">No paywall at the download button.</span>
          </h1>
          <p className="lede">
            Write it, check it against the job post, and download a clean PDF or Word file. Every template and every feature is free, and your resume never leaves your device.
          </p>
        </section>

        <ResumeStudio />

        <section id="compare" className="section" aria-labelledby="compare-h">
          <div className="section-head">
            <p className="eyebrow">Why free</p>
            <h2 id="compare-h">Job hunting is hard enough without a subscription</h2>
            <p className="lede">
              Many resume sites let you build for free, then charge when you try to download. Morphy doesn&apos;t.
            </p>
          </div>
          <div className="compare card">
            <table>
              <caption className="sr-only">Morphy compared with a typical paid resume builder</caption>
              <thead>
                <tr><th scope="col" /><th scope="col">Typical resume builder</th><th scope="col">Morphy</th></tr>
              </thead>
              <tbody>
                {COMPARE.map(([k, them, us]) => (
                  <tr key={k}><th scope="row">{k}</th><td>{them}</td><td>{us}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="resume-faq" className="section" aria-labelledby="rfaq-h">
          <div className="section-head">
            <p className="eyebrow">Questions</p>
            <h2 id="rfaq-h">Fair questions</h2>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q} className="card faq-item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
          <p className="resume-coffee">
            <CoffeeLink className="coffee-footer">Landed the interview? Buy Morphy a coffee</CoffeeLink>
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
