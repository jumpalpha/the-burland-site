"use client";
import type { ReactNode, PointerEvent as RPointerEvent, Ref } from "react";
import { areaSqFt, bounds, labelPoint, toPath, type Level, type Room } from "@/lib/floorplan";

const FILL: Record<Room["kind"], string> = { room: "#f4ecdd", service: "#ece7dc", stairs: "#e2d9c8", open: "url(#fp-hatch)" };

/** Draws one level in feet. Shared by the public map and the owner editor. */
export function PlanSvg({
  level, width, depth, selected, onSelect, showFlags = false, svgRef, onBackgroundPointerDown, onRoomPointerDown, children,
}: {
  level: Level;
  width: number;
  depth: number;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  showFlags?: boolean;
  svgRef?: Ref<SVGSVGElement>;
  onBackgroundPointerDown?: (e: RPointerEvent<SVGSVGElement>) => void;
  onRoomPointerDown?: (e: RPointerEvent<SVGGElement>, room: Room) => void;
  children?: ReactNode;
}) {
  const pad = 3;
  // Fit the drawing to what this level actually uses, so short levels aren't mostly empty space.
  const b = bounds([...level.outline, ...level.rooms.flatMap((r) => r.points)]);
  const vb = `${Math.min(0, b.x0) - pad} ${Math.min(0, b.y0) - pad - 4} ${Math.max(width, b.x1) - Math.min(0, b.x0) + pad * 2} ${b.y1 - Math.min(0, b.y0) + pad * 2 + 4}`;

  return (
    <svg
      ref={svgRef}
      viewBox={vb}
      className="fp-svg"
      role="img"
      aria-label={`${level.name} floor plan`}
      onPointerDown={(e) => { if (e.target === e.currentTarget) { onSelect?.(null); onBackgroundPointerDown?.(e); } }}
    >
      <defs>
        <pattern id="fp-hatch" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="2" height="2" fill="#fbf8f2" />
          <line x1="0" y1="0" x2="0" y2="2" stroke="#d8ccb4" strokeWidth="0.5" />
        </pattern>
      </defs>
      <text x={width / 2} y={-3} textAnchor="middle" className="fp-street">Front · N. Bridge St.</text>
      <path d={toPath(level.outline)} className="fp-outline" pointerEvents="none" />
      {level.rooms.map((r) => {
        const [lx, ly] = labelPoint(r.points);
        const rb = bounds(r.points);
        // Shrink long names to fit narrow rooms; hide the label if it would be unreadable.
        const w = rb.x1 - rb.x0, h = rb.y1 - rb.y0;
        const fit = Math.min(1, (w - 1.2) / (r.name.length * 0.95));
        const small = fit < 0.6 || h < 5;
        const isSel = selected === r.id;
        return (
          <g
            key={r.id}
            className={"fp-room fp-" + r.kind + (isSel ? " is-selected" : "") + (onSelect ? " is-clickable" : "")}
            onPointerDown={(e) => { e.stopPropagation(); onSelect?.(r.id); onRoomPointerDown?.(e, r); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect?.(r.id); } }}
            tabIndex={onSelect && r.kind !== "open" ? 0 : -1}
            role={onSelect ? "button" : undefined}
            aria-label={onSelect ? `${r.name}, about ${areaSqFt(r.points)} square feet` : undefined}
            aria-pressed={onSelect ? isSel : undefined}
          >
            <path d={toPath(r.points)} fill={FILL[r.kind]} />
            {!small && r.kind !== "stairs" && (
              <>
                <text x={lx} y={ly - 0.4} textAnchor="middle" className="fp-label" style={{ fontSize: `${1.7 * fit}px` }}>{r.name}</text>
                {r.kind === "room" && h >= 7 && <text x={lx} y={ly + 2.4 * Math.max(fit, 0.8)} textAnchor="middle" className="fp-sub" style={{ fontSize: `${1.25 * Math.max(fit, 0.8)}px` }}>~{areaSqFt(r.points).toLocaleString()} sq ft</text>}
              </>
            )}
            {r.kind === "stairs" && <StairMark points={r.points} />}
            {showFlags && !r.confirmed && <circle cx={rb.x1 - 1.6} cy={rb.y0 + 1.6} r={0.9} className="fp-flag"><title>Not confirmed yet</title></circle>}
            {showFlags && !r.public && <text x={rb.x0 + 1} y={rb.y0 + 2.4} className="fp-hidden">hidden</text>}
          </g>
        );
      })}
      {children}
    </svg>
  );
}

function StairMark({ points }: { points: [number, number][] }) {
  const b = bounds(points);
  const vertical = b.y1 - b.y0 >= b.x1 - b.x0;
  const lines = [];
  const n = 6;
  for (let i = 1; i < n; i++) {
    if (vertical) { const y = b.y0 + ((b.y1 - b.y0) * i) / n; lines.push(<line key={i} x1={b.x0} x2={b.x1} y1={y} y2={y} />); }
    else { const x = b.x0 + ((b.x1 - b.x0) * i) / n; lines.push(<line key={i} y1={b.y0} y2={b.y1} x1={x} x2={x} />); }
  }
  return <g className="fp-stair-lines" pointerEvents="none">{lines}</g>;
}
