import { COFFEE_URL } from "@/lib/site";

function Cup() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden className="coffee-cup">
      <path className="steam" d="M9 2.5c-.8 1 .8 2-.1 3M13 2.5c-.8 1 .8 2-.1 3" />
      <path d="M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z" />
      <path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17" />
      <path d="M3 21.5h15" />
    </svg>
  );
}

/** A plain outbound link: no widget, no script, nothing loaded until someone clicks. */
export function CoffeeLink({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  if (!COFFEE_URL) return null;
  return (
    <a href={COFFEE_URL} target="_blank" rel="noopener noreferrer" className={`coffee-link ${className}`}>
      <Cup />
      {children}
    </a>
  );
}

export function CoffeeCard() {
  if (!COFFEE_URL) return null;
  return (
    <section className="section" aria-labelledby="coffee-h">
      <div className="card coffee-card">
        <div className="coffee-art" aria-hidden>
          <span className="coffee-mug">
            <Cup />
          </span>
        </div>
        <div className="coffee-copy">
          <h2 id="coffee-h">Saved you a subscription?</h2>
          <p>
            Morphy is free and stays free: every format, every size, no paid plan. If he saved you a few dollars, you can buy the person who keeps him running a coffee. It&apos;s a thank-you, not a toll. Nothing changes whether you do or not.
          </p>
        </div>
        <CoffeeLink className="btn btn-coffee">Buy Morphy a coffee</CoffeeLink>
      </div>
    </section>
  );
}
