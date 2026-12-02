/**
 * Tips, never a paywall: the owner's Buy Me a Coffee page.
 * NEXT_PUBLIC_COFFEE_URL overrides it; set that to an empty string to hide
 * every coffee link.
 *
 * It's a plain link on purpose: Buy Me a Coffee's embeddable widget loads
 * their script on every visit, which would break the "no tracking" promise.
 */
export const COFFEE_URL: string = process.env.NEXT_PUBLIC_COFFEE_URL ?? "https://buymeacoffee.com/jojodoesdata";
