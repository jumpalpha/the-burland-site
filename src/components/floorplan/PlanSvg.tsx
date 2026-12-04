"use client";
import type { ReactNode, PointerEvent as RPointerEvent, Ref } from "react";
import { ITEM_SPECS, RESIZABLE, areaSqFt, bounds, itemSize, labelPoint, suiteWalls, toPath, type Item, type Level, type Room } from "@/lib/floorplan";

const FILL: Record<Room["kind"], string> = { room: "#f4ecdd", bath: "#e4ecea", service: "#ece7dc", stairs: "#e2d9c8", open: "url(#fp-hatch)" };

/** Draws one level in feet. Shared by the public map and the owner editor. */
export function PlanSvg({
  level, width, depth, selected, onSelect, showFlags = false, grid = false, svgRef, onBackgroundPointerDown, onRoomPointerDown, selectedItem, onItemPointerDown, children,
}: {
  selectedItem?: string | null;
  grid?: boolean;
  onItemPointerDown?: (e: RPointerEvent<SVGGElement>, item: Item) => void;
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
        const rb = bounds(r.points);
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
            {r.kind === "stairs" && <StairMark points={r.points} />}
            {showFlags && !r.confirmed && <circle cx={rb.x1 - 1.6} cy={rb.y0 + 1.6} r={0.9} className="fp-flag"><title>Not confirmed yet</title></circle>}
            {showFlags && !r.public && <text x={rb.x0 + 1} y={rb.y0 + 2.4} className="fp-hidden">hidden</text>}
          </g>
        );
      })}
      {grid && <GridLines x0={Math.floor(Math.min(0, b.x0)) - 2} y0={Math.floor(Math.min(0, b.y0)) - 2} x1={Math.ceil(Math.max(width, b.x1)) + 2} y1={Math.ceil(b.y1) + 2} />}
      <g className="fp-suite-walls" pointerEvents="none">
        {suiteWalls(level.rooms).map(([a, b], i) => <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)}
      </g>
      <g className={"fp-items" + (onItemPointerDown ? " is-editable" : "")}>
        {(level.items ?? []).map((it) => (
          <ItemMark key={it.id} item={it} selected={selectedItem === it.id} onPointerDown={onItemPointerDown ? (e) => { e.stopPropagation(); onItemPointerDown(e, it); } : undefined} />
        ))}
      </g>
      <g className="fp-labels" pointerEvents="none">
        {level.rooms.map((r) => {
          if (r.kind === "stairs") return null;
          const [lx, ly] = labelPoint(r.points);
          const rb = bounds(r.points);
          const w = rb.x1 - rb.x0, h = rb.y1 - rb.y0;
          const fit = Math.min(1, (w - 1.2) / (r.name.length * 0.95));
          if (fit < 0.6 || h < 5) return null;
          return (
            <g key={r.id} className={"fp-" + r.kind}>
              <text x={lx} y={ly - 0.4} textAnchor="middle" className="fp-label" style={{ fontSize: `${1.7 * fit}px` }}>{r.name}</text>
              {r.kind === "room" && h >= 7 && <text x={lx} y={ly + 2.4 * Math.max(fit, 0.8)} textAnchor="middle" className="fp-sub" style={{ fontSize: `${1.25 * Math.max(fit, 0.8)}px` }}>~{areaSqFt(r.points).toLocaleString()} sq ft</text>}
            </g>
          );
        })}
      </g>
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

/** Furniture symbol, drawn upright around (0,0) and then rotated into place. */
function ItemMark({ item, selected, onPointerDown }: { item: Item; selected: boolean; onPointerDown?: (e: RPointerEvent<SVGGElement>) => void }) {
  const spec = ITEM_SPECS[item.type];
  const base = RESIZABLE.includes(item.type) ? { w: item.w ?? spec.w, h: item.h ?? spec.h } : { w: spec.w, h: spec.h };
  const { w, h } = base;
  const x = -w / 2, y = -h / 2;
  let body;
  switch (item.type) {
    case "queen":
      body = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={0.3} className="fp-bed" />
          <rect x={x + 0.35} y={y + 0.35} width={w / 2 - 0.55} height={1.1} rx={0.3} className="fp-pillow" />
          <rect x={0.2} y={y + 0.35} width={w / 2 - 0.55} height={1.1} rx={0.3} className="fp-pillow" />
          <line x1={x} x2={x + w} y1={y + 2} y2={y + 2} className="fp-fold" />
        </>
      );
      break;
    case "single":
      body = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={0.25} className="fp-bed" />
          <rect x={x + 0.35} y={y + 0.3} width={w - 0.7} height={1} rx={0.3} className="fp-pillow" />
          <line x1={x} x2={x + w} y1={y + 1.8} y2={y + 1.8} className="fp-fold" />
        </>
      );
      break;
    case "trundle":
      body = (
        <>
          <rect x={x + 0.35} y={y + 0.6} width={w} height={h - 0.6} rx={0.25} className="fp-bed fp-under" />
          <rect x={x} y={y} width={w} height={h} rx={0.25} className="fp-bed" />
          <rect x={x + 0.35} y={y + 0.3} width={w - 0.7} height={1} rx={0.3} className="fp-pillow" />
          <line x1={x} x2={x + w} y1={y + h - 1.1} y2={y + h - 1.1} className="fp-fold" strokeDasharray="0.4 0.3" />
        </>
      );
      break;
    case "bunk":
      body = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={0.25} className="fp-bed" />
          <rect x={x + 0.35} y={y + 0.3} width={w - 0.7} height={1} rx={0.3} className="fp-pillow" />
          <line x1={x} x2={x + w} y1={y} y2={y + h} className="fp-fold" />
          <line x1={x + w} x2={x} y1={y} y2={y + h} className="fp-fold" />
          <rect x={x + w - 0.5} y={y + 1.6} width={0.5} height={2.4} className="fp-ladder" />
        </>
      );
      break;
    case "lounge-chair":
      body = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={0.5} className="fp-sofa" />
          <rect x={x + 0.45} y={y} width={w - 0.9} height={0.7} className="fp-sofa-back" />
          <line x1={x + 0.45} x2={x + 0.45} y1={y} y2={y + h} className="fp-fold" />
          <line x1={x + w - 0.45} x2={x + w - 0.45} y1={y} y2={y + h} className="fp-fold" />
        </>
      );
      break;
    case "sofabed":
      body = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={0.4} className="fp-sofa" />
          <rect x={x + 0.7} y={y} width={w - 1.4} height={0.8} className="fp-sofa-back" />
          <line x1={x + 0.7} x2={x + 0.7} y1={y} y2={y + h} className="fp-fold" />
          <line x1={x + w - 0.7} x2={x + w - 0.7} y1={y} y2={y + h} className="fp-fold" />
          <line x1={0} x2={0} y1={y + 0.8} y2={y + h} className="fp-fold" />
        </>
      );
      break;
    case "table-round":
      body = (
        <>
          {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <circle key={i} cx={Math.cos(a) * 3.2} cy={Math.sin(a) * 3.2} r={0.55} className="fp-chair" />; })}
          <circle r={2.5} className="fp-table" />
        </>
      );
      break;
    case "table-6":
    case "table-8": {
      const per = spec.seats / 2;
      body = (
        <>
          {Array.from({ length: per }, (_, i) => { const cx = x + (w / per) * (i + 0.5); return <g key={i}><circle cx={cx} cy={y - 0.75} r={0.55} className="fp-chair" /><circle cx={cx} cy={y + h + 0.75} r={0.55} className="fp-chair" /></g>; })}
          <rect x={x} y={y} width={w} height={h} rx={0.15} className="fp-table" />
        </>
      );
      break;
    }
    case "entrance":
    case "entrance-accessible":
      body = (
        <>
          <path d={`M${x} ${-h / 2} L0 ${h / 2} L${x + w} ${-h / 2} Z`} className="fp-entry" />
          <text x={0} y={h / 2 + 1.5} textAnchor="middle" className="fp-entry-label" transform={`rotate(${-item.rot} 0 ${h / 2 + 1})`}>{item.type === "entrance" ? (item.label || "Entrance") : (item.label || "♿ Entrance")}</text>
        </>
      );
      break;
    case "kitchen": {
      // Counter with a sink near one end; label reads upright whatever way it's turned.
      const sink = Math.min(2, w * 0.3), sd = Math.min(h - 0.5, 1.4);
      body = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={0.15} className="fp-counter" />
          {w >= 3 && <rect x={x + 0.6} y={-sd / 2} width={sink} height={sd} rx={0.3} className="fp-sink" />}
          {(w >= 6 || h >= 6) && <text x={0} y={0.45} textAnchor="middle" className="fp-area-label" transform={`rotate(${-item.rot})`}>{item.label || "Kitchen"}</text>}
        </>
      );
      break;
    }
    case "table-area":
      body = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={0.6} className="fp-area" />
          <text x={0} y={item.seats ? -0.2 : 0.5} textAnchor="middle" className="fp-area-label" transform={`rotate(${-item.rot})`}>{item.label || "Table area"}</text>
          {!!item.seats && <text x={0} y={1.9} textAnchor="middle" className="fp-area-sub" transform={`rotate(${-item.rot})`}>Seats {item.seats}</text>}
        </>
      );
      break;
  }
  const { w: bw, h: bh } = itemSize(item);
  return (
    <g transform={`translate(${item.x} ${item.y})`} className={"fp-item" + (selected ? " is-selected" : "")} onPointerDown={onPointerDown} pointerEvents={onPointerDown ? undefined : "none"}>
      <title>{item.label || spec.label}</title>
      <g transform={`rotate(${item.rot})`}>{body}</g>
      {selected && <rect x={-bw / 2 - 0.5} y={-bh / 2 - 0.5} width={bw + 1} height={bh + 1} className="fp-item-sel" />}
    </g>
  );
}

function GridLines({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }) {
  const lines = [];
  for (let x = x0; x <= x1; x++) lines.push(<line key={"x" + x} x1={x} x2={x} y1={y0} y2={y1} className={x % 5 === 0 ? "fp-grid-5" : "fp-grid-1"} />);
  for (let y = y0; y <= y1; y++) lines.push(<line key={"y" + y} y1={y} y2={y} x1={x0} x2={x1} className={y % 5 === 0 ? "fp-grid-5" : "fp-grid-1"} />);
  return <g pointerEvents="none">{lines}</g>;
}
