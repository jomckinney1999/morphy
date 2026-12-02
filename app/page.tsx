import { Morphy } from "@/components/morphy";
import { ThemeToggle } from "@/components/theme-toggle";
import { Workbench } from "@/components/workbench";
import { CoffeeCard, CoffeeLink } from "@/components/coffee";
import { COFFEE_URL } from "@/lib/site";
import { catalogueByKind, KIND_TONE, NOT_YET } from "@/lib/formats";

/** The promises. Each one is true of the code as it stands; keep it that way. */
const DEAL = [
  { icon: "upload", title: "Nothing is uploaded", body: "Your file goes from your disk into this browser tab and back out as the new file. It never travels to us or anyone else." },
  { icon: "trash", title: "Nothing is stored", body: "We have no servers holding files, no history, no copies. Close the tab and every trace of the conversion is gone." },
  { icon: "user", title: "No account, no email", body: "There's nothing to sign up for. We don't know who you are, and we don't need to." },
  { icon: "tag", title: "No paid plan. Ever.", body: "No Pro tier, no credits, no \"upgrade to convert files over 100 MB\". Every feature here is the whole product, for everyone." },
  { icon: "drop", title: "No watermarks, no catch", body: "What you download is your file in its new shape. No logo stamped on it, no lower quality to push you somewhere." },
  { icon: "eye", title: "No tracking", body: "No cookies, no analytics, no trackers following you around. The only thing this page remembers is light or dark mode." },
];

const DEAL_ICONS: Record<string, React.ReactNode> = {
  upload: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 20h16" /><path d="M3 3l18 18" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></>,
  tag: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  drop: <><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" /></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /><path d="M3 3l18 18" /></>,
};

const LIMITS = [
  {
    title: "Big files depend on your device",
    body: "There's no size limit we charge to lift. But your browser does the work, so a phone runs out of memory sooner than a laptop. Video is capped at about 2 GB of output per file, which is how much memory a browser tab gives the video engine.",
  },
  {
    title: "Video is slower than on a server",
    body: "Swapping a container (MP4 → MOV, MKV) takes seconds, because nothing is re-encoded. A full re-encode runs at your computer's speed, often slower than playback. GIF and audio-only are quick.",
  },
  {
    title: "The first video downloads an engine",
    body: "Converting your first video or song downloads ffmpeg, about 31 MB, from this site. Your browser keeps it after that. Images, data and documents need nothing extra.",
  },
  {
    title: "Some links won't fetch",
    body: "Morphy fetches a link straight from that site into your browser, with nothing in between. Browsers only allow that when the site permits it. GitHub, Wikipedia and most file hosts do; many other sites don't, and links behind a sign-in never will. When one says no, Morphy tells you, and downloading the file and dropping it in works the same.",
  },
  {
    title: "Not every format, yet",
    body: "Some conversions need software that doesn't run in a browser yet. They're listed below, so you know before you try.",
  },
];

const STEPS = [
  { n: "1", title: "Drop", body: "Drag a file onto Morphy, pick it from your device, paste it, or paste a link to it." },
  { n: "2", title: "Pick a shape", body: "He only offers what he can actually make from that file." },
  { n: "3", title: "Keep it", body: "Download the result. The original never left your device." },
];

const FAQ = [
  {
    q: "How is this free?",
    a: "Paid converters pay to upload, process and store your files on their servers. Morphy has no servers to pay for: this page is plain files, and your own device does the converting. That costs us nothing, so it costs you nothing." +
      (COFFEE_URL ? " If you'd like to say thanks, there's a coffee link, which is entirely optional and unlocks nothing." : ""),
  },
  {
    q: "Will there be a paid version later?",
    a: "No. There's no premium tier waiting behind this. It costs almost nothing to run, because your device does the work, so there's nothing to charge for.",
  },
  {
    q: "Do my files really stay on my device?",
    a: "Yes. Open your browser's network panel while you convert and you'll see no upload. The only downloads are the page itself, the video engine the first time you convert a video or song, and any link you paste, which comes straight from that site to you.",
  },
  {
    q: "Is there a file size limit?",
    a: "Not one we set. The limits are your device's: how much memory it has, and roughly 2 GB of output for a video. Most photos, songs, documents and phone videos are far under that.",
  },
  {
    q: "Can I convert a file from a link?",
    a: "Yes: paste a link to a file (a .pdf, .jpg, .mp4, .csv…) into the box under Morphy, or drag the link in from another tab. Your browser fetches it directly from that site; it never passes through us. It works when the site allows it, which GitHub, Wikipedia and most file hosts do. Links to videos on YouTube, TikTok and the like aren't files, so they won't work, and Morphy won't try to get around that.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes, in any up-to-date browser. Big videos are where a phone struggles first; everything else is quick.",
  },
  {
    q: "Is the quality any good?",
    a: "Morphy runs the same open-source engines the paid sites run, such as ffmpeg for video, and picks sensible settings: near-lossless JPEG and WebP, H.264 at CRF 23, and MP3 at V2 (about 190 kbps).",
  },
];

export default function Home() {
  const catalogue = catalogueByKind();
  return (
    <>
      <div className="backdrop" aria-hidden>
        <span className="goo goo-a" />
        <span className="goo goo-b" />
        <span className="goo goo-c" />
      </div>

      <header className="nav">
        <a href="#" className="brand" aria-label="Morphy home">
          <Morphy size={34} />
          <span>morphy</span>
        </a>
        <nav className="nav-links" aria-label="Sections">
          <a href="#deal">The deal</a>
          <a href="#formats">Formats</a>
          <a href="#limits">Limits</a>
          <a href="#faq">FAQ</a>
        </nav>
        <ThemeToggle />
      </header>

      <main>
        <section className="hero">
          <p className="eyebrow">
            <span className="pill">100% free</span> Nothing uploaded · Nothing stored · No sign-up
          </p>
          <h1>
            Any file, <span className="morph-word" aria-hidden><span>reshaped</span><span>converted</span><span>shrunk</span><span>unpacked</span></span>
            <span className="sr-only">reshaped</span>
            <br />
            right on your device.
          </h1>
          <p className="lede">
            Morphy turns your photos, videos, songs, PDFs and spreadsheets into whatever you need. It works inside your browser, so your files are never uploaded or stored anywhere. No account, no paid plan, no limit on how many.
          </p>
          <Workbench />
        </section>

        <section id="deal" className="section" aria-labelledby="deal-h">
          <div className="section-head">
            <p className="eyebrow">The deal</p>
            <h2 id="deal-h">Free means free. Private means private.</h2>
            <p className="lede">
              Most converters are free until your file is too big, then they want a subscription. And they all keep your file on their servers for a while. Morphy does neither.
            </p>
          </div>
          <div className="deal-grid">
            {DEAL.map((d) => (
              <article key={d.title} className="card deal-card">
                <span className="deal-icon" aria-hidden>
                  <svg viewBox="0 0 24 24" width="26" height="26">{DEAL_ICONS[d.icon]}</svg>
                </span>
                <h3>{d.title}</h3>
                <p>{d.body}</p>
              </article>
            ))}
          </div>
          <div className="compare card">
            <table>
              <caption className="sr-only">Morphy compared with a typical paid converter</caption>
              <thead>
                <tr><th scope="col" /><th scope="col">Typical converter</th><th scope="col">Morphy</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">Where your file goes</th><td>Uploaded to their servers</td><td>Stays on your device</td></tr>
                <tr><th scope="row">Kept afterwards</th><td>Hours to days</td><td>Never kept</td></tr>
                <tr><th scope="row">Size limit</th><td>Paywalled past ~100 MB–1 GB</td><td>Only your device&apos;s memory</td></tr>
                <tr><th scope="row">Daily limit</th><td>A few files, then pay</td><td>None</td></tr>
                <tr><th scope="row">Account</th><td>Needed for the good stuff</td><td>Doesn&apos;t exist</td></tr>
                <tr><th scope="row">Price</th><td>$9–$20 a month</td><td>$0, every feature</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="section how" aria-labelledby="how-h">
          <h2 id="how-h" className="sr-only">How it works</h2>
          <ol className="steps">
            {STEPS.map((s) => (
              <li key={s.n} className="card step">
                <span className="step-n">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="formats" className="section" aria-labelledby="formats-h">
          <div className="section-head">
            <p className="eyebrow">What he eats</p>
            <h2 id="formats-h">{catalogue.reduce((n, k) => n + k.inputs.length, 0)} formats in, and anything zips</h2>
            <p className="lede">
              Every file gets the shapes that make sense for it. A file Morphy doesn&apos;t know can still be packed into a ZIP or GZ.
            </p>
          </div>
          <div className="format-grid">
            {catalogue.map((k) => (
              <article key={k.kind} className="card format-card" data-tone={KIND_TONE[k.kind]}>
                <h3>{k.label}</h3>
                <p className="format-dir">From</p>
                <p className="format-list">
                  {k.inputs.map((e) => <span key={e} className="tag">{e}</span>)}
                </p>
                <p className="format-dir">To</p>
                <p className="format-list">
                  {k.outputs.length ? k.outputs.map((e) => <span key={e} className="tag tag-out">{e}</span>) : <span className="tag tag-out">its files</span>}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section id="limits" className="section" aria-labelledby="limits-h">
          <div className="section-head">
            <p className="eyebrow">Straight talk</p>
            <h2 id="limits-h">The limits, before you hit them</h2>
            <p className="lede">Free and private comes with a few trade-offs. Here they all are.</p>
          </div>
          <div className="limit-grid">
            {LIMITS.map((l) => (
              <article key={l.title} className="card limit-card">
                <h3>{l.title}</h3>
                <p>{l.body}</p>
              </article>
            ))}
          </div>
          <div className="card not-yet">
            <div className="not-yet-head">
              <Morphy mood="confused" size={72} />
              <h3>Can&apos;t do yet</h3>
            </div>
            <ul>
              {NOT_YET.map((n) => (
                <li key={n.ext}>
                  <span className="mono">{n.ext}</span>
                  <span>{n.why}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="faq" className="section" aria-labelledby="faq-h">
          <div className="section-head">
            <p className="eyebrow">Questions</p>
            <h2 id="faq-h">Fair questions</h2>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q} className="card faq-item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <CoffeeCard />

        <section className="section final">
          <div className="card final-card">
            <Morphy mood="happy" size={120} />
            <div>
              <h2>Got a file in the wrong shape?</h2>
              <p>Morphy&apos;s hungry.</p>
            </div>
            <a href="#workbench" className="btn btn-primary">Feed him a file</a>
          </div>
        </section>
      </main>

      <footer className="footer">
        <p>
          Morphy runs on open-source engines: ffmpeg.wasm, pdf.js, pdf-lib, mammoth, ExcelJS, fflate and heic2any. Thanks to everyone who builds them.
        </p>
        <p className="muted">Nothing uploaded. Nothing stored. No accounts, no cookies, no paid plans.</p>
        <CoffeeLink className="coffee-footer">Like Morphy? Buy him a coffee</CoffeeLink>
      </footer>
    </>
  );
}
