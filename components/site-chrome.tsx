import Link from "next/link";
import { Morphy } from "./morphy";
import { ThemeToggle } from "./theme-toggle";
import { CoffeeLink } from "./coffee";

export type Tab = "convert" | "resume";

const TABS: { id: Tab; href: string; label: string }[] = [
  { id: "convert", href: "/", label: "Convert" },
  { id: "resume", href: "/resume", label: "Resume" },
];

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden>
      <span className="goo goo-a" />
      <span className="goo goo-b" />
      <span className="goo goo-c" />
    </div>
  );
}

/** One header on every page: the brand, the tools as tabs, this page's own anchors, the theme. */
export function SiteHeader({ active, anchors = [] }: { active: Tab; anchors?: { href: string; label: string }[] }) {
  return (
    <header className="nav">
      <Link href="/" className="brand" aria-label="Morphy home">
        <Morphy size={34} />
        <span>morphy</span>
      </Link>
      <nav className="tabs" aria-label="Tools">
        {TABS.map((t) => (
          <Link key={t.id} href={t.href} className={`tab ${t.id === active ? "is-active" : ""}`} aria-current={t.id === active ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
      {anchors.length > 0 && (
        <nav className="nav-links" aria-label="On this page">
          {anchors.map((a) => (
            <a key={a.href} href={a.href}>{a.label}</a>
          ))}
        </nav>
      )}
      <ThemeToggle />
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer">
      <p>
        Morphy runs on open-source engines: ffmpeg.wasm, pdf.js, pdf-lib, mammoth, ExcelJS, docx, fflate and heic2any. Thanks to everyone who builds them.
      </p>
      <p className="muted">Nothing uploaded. Nothing on our servers. No accounts, no cookies, no paid plans.</p>
      <CoffeeLink className="coffee-footer">Like Morphy? Buy him a coffee</CoffeeLink>
    </footer>
  );
}
