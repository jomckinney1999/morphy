"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Morphy, type Mood } from "./morphy";
import { CoffeeLink } from "./coffee";
import { KIND_TONE, planFor, type Plan, type Target } from "@/lib/formats";
import { FriendlyError, type Output } from "@/lib/convert/types";
import { fetchLink, parseLink } from "@/lib/fetch-link";

type Status = "ready" | "working" | "done" | "error";
type Result = { name: string; url: string; size: number };
type Item = {
  id: string;
  file: File;
  plan: Plan;
  status: Status;
  target?: string;
  stage?: string;
  progress: number | null;
  results: Result[];
  error?: string;
  zipUrl?: string;
};

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

let nextId = 0;

export function Workbench() {
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [flash, setFlash] = useState<"happy" | "confused" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const aborts = useRef(new Map<string, AbortController>());
  const dragDepth = useRef(0);
  const [link, setLink] = useState("");
  const [fetching, setFetching] = useState<{ host: string; received: number; total: number | null } | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const linkAbort = useRef<AbortController | null>(null);

  const update = (id: string, patch: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const add = useCallback((files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.size > 0 || f.name);
    if (!list.length) return;
    setItems((cur) => [
      ...list.map((file) => ({ id: `f${++nextId}`, file, plan: planFor(file), status: "ready" as Status, progress: null, results: [] })),
      ...cur,
    ]);
    if (list.some((f) => !planFor(f).known)) setFlash("confused");
  }, []);

  /** A link to a file: fetched straight from that site into this tab, then queued like a dropped file. */
  const grabLink = useCallback(
    async (text: string) => {
      const url = parseLink(text);
      if (!url) {
        setLinkError("That doesn't look like a web link. It should start with https://");
        return;
      }
      linkAbort.current?.abort();
      const ac = new AbortController();
      linkAbort.current = ac;
      setLinkError(null);
      setFetching({ host: url.hostname, received: 0, total: null });
      try {
        const file = await fetchLink(url, {
          signal: ac.signal,
          onProgress: (received, total) => setFetching({ host: url.hostname, received, total }),
        });
        add([file]);
        setLink("");
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setLinkError(e instanceof FriendlyError ? e.message : "Couldn't fetch that link.");
          setFlash("confused");
        }
      } finally {
        if (linkAbort.current === ac) {
          linkAbort.current = null;
          setFetching(null);
        }
      }
    },
    [add],
  );

  // Drop anywhere on the page (files, or a link dragged from another tab), and paste files or links.
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      !!e.dataTransfer && (e.dataTransfer.types.includes("Files") || e.dataTransfer.types.includes("text/uri-list"));
    const enter = (e: DragEvent) => { if (!hasFiles(e)) return; dragDepth.current++; setDragging(true); };
    const leave = () => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); };
    const over = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      if (e.dataTransfer?.files.length) {
        add(e.dataTransfer.files);
      } else {
        const uri = e.dataTransfer?.getData("text/uri-list").split("\n").find((l) => l && !l.startsWith("#"));
        if (uri) grabLink(uri.trim());
        else return;
      }
      document.getElementById("workbench")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const paste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.clipboardData?.files.length) { e.preventDefault(); add(e.clipboardData.files); return; }
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (parseLink(text)) { e.preventDefault(); setLink(text.trim()); grabLink(text); }
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, [add, grabLink]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(t);
  }, [flash]);

  const release = (it: Item) => {
    it.results.forEach((r) => URL.revokeObjectURL(r.url));
    if (it.zipUrl) URL.revokeObjectURL(it.zipUrl);
  };

  const run = async (item: Item, target: Target) => {
    release(item);
    const ac = new AbortController();
    aborts.current.set(item.id, ac);
    update(item.id, { status: "working", target: target.ext, stage: "Warming up", progress: null, results: [], error: undefined, zipUrl: undefined });
    try {
      const convert = await target.load();
      const outputs: Output[] = await convert(item.file, {
        signal: ac.signal,
        onProgress: (p) => update(item.id, { progress: p }),
        onStage: (s) => update(item.id, { stage: s }),
      });
      const results = outputs.map((o) => ({ name: o.name, url: URL.createObjectURL(o.blob), size: o.blob.size }));
      let zipUrl: string | undefined;
      if (outputs.length > 1) {
        const { bundle } = await import("@/lib/convert/archive");
        zipUrl = URL.createObjectURL(await bundle(outputs));
      }
      update(item.id, { status: "done", results, zipUrl, progress: 1 });
      setFlash("happy");
    } catch (e) {
      if ((e as Error).name === "AbortError" || ac.signal.aborted) {
        update(item.id, { status: "ready", target: undefined, progress: null });
      } else {
        console.error(e);
        const msg = e instanceof FriendlyError ? e.message : "Something went wrong converting this file. It may be damaged or unusual inside.";
        update(item.id, { status: "error", error: msg });
        setFlash("confused");
      }
    } finally {
      aborts.current.delete(item.id);
    }
  };

  const remove = (it: Item) => {
    aborts.current.get(it.id)?.abort();
    release(it);
    setItems((l) => l.filter((x) => x.id !== it.id));
  };

  const working = items.find((i) => i.status === "working");
  // One gentle thank-you link, on the newest finished file only.
  const newestDone = items.find((i) => i.status === "done")?.id;
  const mood: Mood = dragging ? "hungry" : working || fetching ? "chewing" : flash ?? "idle";
  const tone = working ? KIND_TONE[working.plan.kind] : items[0] ? KIND_TONE[items[0].plan.kind] : "violet";

  return (
    <section id="workbench" className="workbench" data-tone={tone} aria-label="Convert files">
      <div
        className={`dropzone ${dragging ? "is-dragging" : ""} ${items.length ? "is-compact" : ""}`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); } }}
        role="button"
        tabIndex={0}
        aria-label="Choose files to convert, or drop them here"
      >
        <div className="dropzone-ring" aria-hidden />
        <Morphy mood={mood} size={items.length ? 120 : 190} />
        <div className="dropzone-copy">
          <p className="dropzone-title">
            {dragging ? "Let go. He's hungry." : fetching ? "Fetching…" : working ? "Morphing…" : items.length ? "Feed him another" : "Drop a file on Morphy"}
          </p>
          <p className="dropzone-sub">
            or <span className="linkish">choose files</span><span className="paste-hint"> · or paste with <kbd>⌘V</kbd></span>
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }}
        />
      </div>

      <form
        className="link-row"
        onSubmit={(e) => { e.preventDefault(); if (link.trim() && !fetching) grabLink(link); }}
        aria-label="Convert a file from a link"
      >
        <span className="link-icon" aria-hidden>
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" /></svg>
        </span>
        <label htmlFor="link-input" className="sr-only">Link to a file</label>
        <input
          id="link-input"
          type="text"
          inputMode="url"
          enterKeyHint="go"
          autoComplete="off"
          spellCheck={false}
          placeholder="…or paste a link to a file"
          value={link}
          onChange={(e) => { setLink(e.target.value); setLinkError(null); }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text/plain");
            if (parseLink(text)) { e.preventDefault(); setLink(text.trim()); grabLink(text); }
          }}
          disabled={!!fetching}
        />
        {fetching ? (
          <button type="button" className="link-btn is-busy" onClick={() => linkAbort.current?.abort()}>
            <span className="mono">
              {fetching.total ? `${Math.round((fetching.received / fetching.total) * 100)}%` : formatBytes(fetching.received)}
            </span>
            Cancel
          </button>
        ) : (
          <button type="submit" className="link-btn" disabled={!link.trim()}>Fetch</button>
        )}
      </form>
      {fetching && (
        <p className="link-status" aria-live="polite">Fetching from {fetching.host}, straight into this tab. Nothing goes through Morphy&apos;s side.</p>
      )}
      {linkError && <p className="file-error link-error" role="alert">{linkError}</p>}

      {items.length > 0 && (
        <ul className="queue" aria-live="polite">
          {items.map((it) => (
            <li key={it.id} className={`card file-card is-${it.status}`} data-tone={KIND_TONE[it.plan.kind]}>
              <div className="file-head">
                <span className="file-badge" aria-hidden>{(it.plan.ext || "?").slice(0, 4)}</span>
                <div className="file-meta">
                  <p className="file-name" title={it.file.name}>{it.file.name}</p>
                  <p className="file-sub">{it.plan.name} · {formatBytes(it.file.size)}</p>
                </div>
                <button className="icon-btn" onClick={() => remove(it)} aria-label={`Remove ${it.file.name}`} title="Remove">
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>

              {it.status === "working" ? (
                <div className="progress-wrap">
                  <div className="progress-line">
                    <span>{it.stage}</span>
                    <span className="mono">{it.progress !== null ? `${Math.round(it.progress * 100)}%` : ""}</span>
                  </div>
                  <div className={`progress ${it.progress === null ? "is-unknown" : ""}`}>
                    <div className="progress-fill" style={{ width: `${Math.round((it.progress ?? 0.35) * 100)}%` }} />
                  </div>
                  <button className="text-btn" onClick={() => aborts.current.get(it.id)?.abort()}>Cancel</button>
                </div>
              ) : it.status === "done" ? (
                <div className="results">
                  {it.zipUrl ? (
                    <>
                      <a className="btn btn-primary" href={it.zipUrl} download={`${it.file.name.replace(/\.[^.]+$/, "")} (${it.results.length} files).zip`}>
                        Download all {it.results.length} files · zip
                      </a>
                      <details className="result-list">
                        <summary>Or one at a time</summary>
                        <ul>
                          {it.results.map((r) => (
                            <li key={r.url}><a href={r.url} download={r.name}>{r.name}</a> <span className="mono muted">{formatBytes(r.size)}</span></li>
                          ))}
                        </ul>
                      </details>
                    </>
                  ) : (
                    <a className="btn btn-primary" href={it.results[0].url} download={it.results[0].name}>
                      Download {it.results[0].name.split(".").pop()?.toUpperCase()} · {formatBytes(it.results[0].size)}
                    </a>
                  )}
                  <button className="text-btn" onClick={() => update(it.id, { status: "ready" })}>Make it something else</button>
                  {it.id === newestDone && (
                    <CoffeeLink className="coffee-inline">Saved you a subscription? Buy Morphy a coffee</CoffeeLink>
                  )}
                </div>
              ) : (
                <>
                  {it.status === "error" && <p className="file-error" role="alert">{it.error}</p>}
                  {!it.plan.known && (
                    <p className="file-note">
                      Morphy doesn&apos;t know how to reshape <b>.{it.plan.ext || "this"}</b> files yet. He can still pack it up small for sending.
                    </p>
                  )}
                  <p className="shape-label">Turn it into</p>
                  <div className="chips" role="group" aria-label={`Convert ${it.file.name} to`}>
                    {it.plan.targets.map((t) => (
                      <button
                        key={t.ext + (t.label ?? "")}
                        className="chip"
                        onClick={() => run(it, t)}
                        disabled={!!working && !!t.heavy && working.id !== it.id}
                        title={t.heavy && working ? "Video and audio take turns: one at a time" : undefined}
                      >
                        {t.label ?? t.ext.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="trust-row" aria-label="What Morphy promises">
        <span><i className="dot" />Nothing uploaded</span>
        <span><i className="dot" />Nothing stored</span>
        <span><i className="dot" />No account</span>
        <span><i className="dot" />No paid plan</span>
      </div>
    </section>
  );
}
