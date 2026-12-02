/**
 * Morphy: a blob who reshapes files by reshaping himself.
 * His outline is a closed curve through eight points; the animation moves
 * between outlines with the same structure, so the browser can tween them
 * (SMIL <animate> on "d", which every current browser supports, Safari too).
 */
import { useId } from "react";

export type Mood = "idle" | "hungry" | "chewing" | "happy" | "confused";

const CX = 100;
const CY = 104;

function blob(radii: number[]): string {
  const n = radii.length;
  const pts = radii.map((r, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [CX + Math.cos(a) * r, CY + Math.sin(a) * r * 0.92];
  });
  const f = (v: number) => (Math.round(v * 10) / 10).toString();
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    // Catmull-Rom → cubic Bézier, tension 1/6 for a soft jelly edge
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + "Z";
}

const SHAPES: Record<Mood, number[][]> = {
  idle: [
    [70, 74, 72, 76, 70, 74, 72, 75],
    [74, 70, 76, 72, 74, 70, 75, 72],
    [71, 76, 70, 74, 73, 76, 70, 74],
  ],
  hungry: [
    [82, 84, 80, 85, 82, 84, 80, 85],
    [85, 80, 86, 81, 85, 80, 86, 81],
  ],
  chewing: [
    [64, 80, 66, 82, 64, 80, 66, 82],
    [80, 64, 82, 66, 80, 64, 82, 66],
    [70, 78, 62, 78, 70, 78, 62, 78],
  ],
  happy: [
    [76, 72, 78, 74, 76, 72, 78, 74],
    [72, 78, 74, 76, 72, 78, 74, 76],
  ],
  confused: [
    [72, 68, 76, 64, 74, 70, 78, 66],
    [68, 74, 64, 76, 70, 74, 66, 78],
  ],
};

const SPEED: Record<Mood, string> = { idle: "7s", hungry: "1.6s", chewing: "0.9s", happy: "2.4s", confused: "3.2s" };

const MOUTH: Record<Mood, string> = {
  idle: "M88 124 Q100 132 112 124",
  hungry: "M84 118 Q100 150 116 118 Q100 128 84 118Z",
  chewing: "M90 126 Q100 120 110 126",
  happy: "M82 118 Q100 144 118 118 Q100 126 82 118Z",
  confused: "M88 128 Q94 122 100 128 Q106 134 112 126",
};

export function Morphy({ mood = "idle", size = 200, className = "" }: { mood?: Mood; size?: number; className?: string }) {
  // SVG ids are page-global: each Morphy needs his own gradient, or all of them take the first one's colour.
  const gid = `morphy-body-${useId().replace(/:/g, "")}`;
  const frames = SHAPES[mood].map(blob);
  const values = [...frames, frames[0]].join(";");
  return (
    <svg
      className={`morphy morphy-${mood} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Morphy, ${mood === "chewing" ? "busy converting" : mood === "happy" ? "pleased with himself" : mood === "confused" ? "puzzled" : mood === "hungry" ? "ready to eat a file" : "waiting for a file"}`}
    >
      <defs>
        <radialGradient id={gid} cx="38%" cy="30%" r="80%">
          <stop offset="0%" stopColor="rgb(var(--m-hi))" />
          <stop offset="60%" stopColor="rgb(var(--m-mid))" />
          <stop offset="100%" stopColor="rgb(var(--m-lo))" />
        </radialGradient>
      </defs>
      <ellipse className="morphy-shadow" cx="100" cy="186" rx="56" ry="7" />
      <g className="morphy-bounce">
        <path key={mood} d={frames[0]} fill={`url(#${gid})`} className="morphy-body">
          <animate attributeName="d" dur={SPEED[mood]} repeatCount="indefinite" values={values} calcMode="spline"
            keySplines={frames.map(() => "0.45 0 0.55 1").join(";")} />
        </path>
        {/* the shine that makes him look wet */}
        <path d="M62 66 Q72 50 92 46" className="morphy-shine" />
        <circle cx="58" cy="80" r="4" className="morphy-shine-dot" />
        <g className="morphy-eyes">
          <ellipse cx="80" cy="96" rx="11" ry={mood === "happy" ? 5 : 13} className="morphy-eye" />
          <ellipse cx="120" cy="96" rx="11" ry={mood === "happy" ? 5 : 13} className="morphy-eye" />
          {mood !== "happy" && (
            <>
              <circle cx={mood === "confused" ? 78 : 82} cy={mood === "hungry" ? 92 : 98} r="5.5" className="morphy-pupil" />
              <circle cx={mood === "confused" ? 124 : 122} cy={mood === "hungry" ? 92 : 98} r="5.5" className="morphy-pupil" />
            </>
          )}
        </g>
        {mood === "confused" && <path d="M108 76 L132 70" className="morphy-brow" />}
        <path d={MOUTH[mood]} className={`morphy-mouth ${mood === "hungry" || mood === "happy" ? "is-open" : ""}`} />
        <ellipse cx="66" cy="116" rx="7" ry="4" className="morphy-cheek" />
        <ellipse cx="134" cy="116" rx="7" ry="4" className="morphy-cheek" />
      </g>
      {mood === "happy" && (
        <g className="morphy-sparkles">
          <path d="M28 52 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" />
          <path d="M168 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
          <path d="M172 132 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" />
        </g>
      )}
      {mood === "confused" && (
        <text x="160" y="60" className="morphy-q">?</text>
      )}
    </svg>
  );
}
