/**
 * Tips, never a paywall. Put the full Buy Me a Coffee page here
 * (e.g. "https://buymeacoffee.com/yourname"). While it's empty, no coffee
 * link appears anywhere, so the site never points at someone else's page.
 *
 * It's a plain link on purpose: Buy Me a Coffee's embeddable widget loads
 * their script on every visit, which would break the "no tracking" promise.
 */
export const COFFEE_URL: string = process.env.NEXT_PUBLIC_COFFEE_URL ?? "";
