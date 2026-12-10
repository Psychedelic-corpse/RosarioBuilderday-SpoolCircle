"use client";

import type { BalanceEdge, DetectedCycle } from "@/lib/types";

interface SpoolIconProps {
  colorHex: string;
  percent: number;
  isPrinting?: boolean;
}

export function SpoolReelSvg({ colorHex, percent, isPrinting }: SpoolIconProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const spokes = [0, 60, 120, 180, 240, 300];

  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 64 64"
        className={`h-16 w-16 ${isPrinting ? "animate-[spin_6s_linear_infinite]" : ""}`}
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="30" fill="#0E0F10" stroke="#3A3D40" strokeWidth="1.5" />
        <circle cx="32" cy="32" r="27.5" fill="none" stroke="#1F2224" strokeWidth="1" />
        {Array.from({ length: 24 }).map((_, i) => {
          const a = (i * 15 * Math.PI) / 180;
          return (
            <line
              key={i}
              x1={32 + 28.5 * Math.cos(a)}
              y1={32 + 28.5 * Math.sin(a)}
              x2={32 + 30 * Math.cos(a)}
              y2={32 + 30 * Math.sin(a)}
              stroke="#4B5054"
              strokeWidth="0.8"
            />
          );
        })}
        <circle cx="32" cy="32" r={radius} fill="none" stroke="#1A1C1E" strokeWidth="11" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={colorHex}
          strokeWidth="11"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="butt"
          transform="rotate(-90 32 32)"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.18"
          strokeWidth="1"
          strokeDasharray="2 5"
          transform="rotate(-90 32 32)"
        />
        <circle cx="32" cy="32" r="14" fill="#0A0B0C" stroke="#4B5054" strokeWidth="1.2" />
        {spokes.map((deg) => (
          <line
            key={deg}
            x1="32"
            y1="19.5"
            x2="32"
            y2="24"
            stroke="#6B7075"
            strokeWidth="1.5"
            transform={`rotate(${deg} 32 32)`}
          />
        ))}
        <circle cx="32" cy="32" r="5" fill="#16181A" stroke="#6B7075" strokeWidth="1" />
        <circle cx="32" cy="32" r="1.6" fill="#9AA0A6" />
      </svg>
    </div>
  );
}

interface CycleGraphProps {
  makers: string[];
  edges: BalanceEdge[];
  highlightedCycle: DetectedCycle | null;
}

export function CycleGraphSvg({
  makers,
  edges,
  highlightedCycle,
}: CycleGraphProps) {
  const width = 460;
  const height = 300;
  const cx = width / 2;
  const cy = height / 2;
  const rx = 160;
  const ry = 100;

  const positions = new Map<string, { x: number; y: number }>();
  makers.forEach((maker, idx) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / makers.length;
    positions.set(maker, {
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle),
    });
  });

  const cycleEdgeKeys = new Set<string>();
  if (highlightedCycle) {
    for (const e of highlightedCycle.edges) {
      cycleEdgeKeys.add(`${e.from}::${e.to}`);
    }
  }

  const shortLabel = (full: string) => {
    const idx = full.indexOf(" (");
    return idx > 0 ? full.slice(0, idx) : full;
  };

  const studioLabel = (full: string) => {
    const match = full.match(/\(([^)]+)\)/);
    return match ? match[1] : "";
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full max-w-[460px] select-none"
      role="img"
      aria-label="Grafo de intercambios y compensacion cooperativa del circulo"
    >
      <defs>
        <marker
          id="arrow-emerald"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#3ECF8E" />
        </marker>
        <marker
          id="arrow-muted"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#737373" />
        </marker>
        <radialGradient id="radar-fade" cx="0" cy="0" r="1">
          <stop offset="0%" stopColor="#3ECF8E" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#3ECF8E" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Radar: anillos concentricos, ejes y marcas de grados */}
      {[40, 80, 120, 160].map((r, i) => (
        <circle
          key={r}
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={i === 3 ? "#3A3D40" : "#202325"}
          strokeWidth="1"
          strokeDasharray={i === 3 ? undefined : "2 5"}
        />
      ))}
      <line x1={cx - 175} y1={cy} x2={cx + 175} y2={cy} stroke="#202325" strokeWidth="1" />
      <line x1={cx} y1={cy - 140} x2={cx} y2={cy + 140} stroke="#202325" strokeWidth="1" />
      {Array.from({ length: 36 }).map((_, i) => {
        const a = (i * 10 * Math.PI) / 180;
        const long = i % 3 === 0;
        return (
          <line
            key={i}
            x1={cx + 160 * Math.cos(a)}
            y1={cy + 160 * Math.sin(a)}
            x2={cx + (long ? 168 : 164) * Math.cos(a)}
            y2={cy + (long ? 168 : 164) * Math.sin(a)}
            stroke="#4B5054"
            strokeWidth={long ? 1 : 0.6}
          />
        );
      })}
      <g className="radar-sweep">
        <path
          d={`M ${cx} ${cy} L ${cx + 160} ${cy} A 160 160 0 0 0 ${cx + 160 * Math.cos(-0.6)} ${cy + 160 * Math.sin(-0.6)} Z`}
          fill="url(#radar-fade)"
        />
        <line x1={cx} y1={cy} x2={cx + 160} y2={cy} stroke="#3ECF8E" strokeOpacity="0.6" strokeWidth="1" />
      </g>
      <circle cx={cx} cy={cy} r="2.5" fill="#3ECF8E" />

      {edges.map((edge) => {
        const from = positions.get(edge.from);
        const to = positions.get(edge.to);
        if (!from || !to) return null;

        const isCycle = cycleEdgeKeys.has(`${edge.from}::${edge.to}`);
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;

        const padStart = 40;
        const padEnd = 44;
        const x1 = from.x + ux * padStart;
        const y1 = from.y + uy * padStart;
        const x2 = to.x - ux * padEnd;
        const y2 = to.y - uy * padEnd;

        const mx = (x1 + x2) / 2 - uy * 18;
        const my = (y1 + y2) / 2 + ux * 18;

        return (
          <g key={`${edge.from}-${edge.to}`}>
            <path
              d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
              fill="none"
              stroke={isCycle ? "#3ECF8E" : "#5A5F63"}
              strokeWidth={isCycle ? 2 : 1.2}
              className={isCycle ? "edge-flow" : undefined}
              markerEnd={isCycle ? "url(#arrow-emerald)" : "url(#arrow-muted)"}
            />
            <rect
              x={mx - 22}
              y={my - 9}
              width="44"
              height="18"
              rx="2"
              fill={isCycle ? "#06281A" : "#0E0F10"}
              stroke={isCycle ? "#3ECF8E" : "#3A3D40"}
              strokeWidth="1"
            />
            <text
              x={mx}
              y={my + 3.5}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fontFamily="ui-monospace, Menlo, monospace"
              fill={isCycle ? "#6EE7B7" : "#D4D4D4"}
            >
              {edge.grams}g
            </text>
          </g>
        );
      })}

      {makers.map((maker) => {
        const pos = positions.get(maker);
        if (!pos) return null;
        const inCycle = highlightedCycle?.participants.includes(maker) ?? false;
        const accent = inCycle ? "#3ECF8E" : "#4B5054";

        return (
          <g key={maker}>
            <rect
              x={pos.x - 54}
              y={pos.y - 25}
              width="108"
              height="50"
              rx="3"
              fill={inCycle ? "#08241A" : "#0E0F10"}
              stroke={inCycle ? "#3ECF8E" : "#34383B"}
              strokeWidth={inCycle ? 1.5 : 1}
            />
            {/* Marcas de esquina tecnicas */}
            <path d={`M ${pos.x - 54} ${pos.y - 17} V ${pos.y - 25} H ${pos.x - 46}`} fill="none" stroke={accent} strokeWidth="1.5" />
            <path d={`M ${pos.x + 54} ${pos.y + 17} V ${pos.y + 25} H ${pos.x + 46}`} fill="none" stroke={accent} strokeWidth="1.5" />
            <circle cx={pos.x - 44} cy={pos.y - 15} r="2" fill={accent} />
            <text
              x={pos.x}
              y={pos.y - 2}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={inCycle ? "#ECFDF5" : "#F5F5F5"}
            >
              {shortLabel(maker)}
            </text>
            <text
              x={pos.x}
              y={pos.y + 14}
              textAnchor="middle"
              fontSize="9"
              letterSpacing="0.6"
              fontFamily="ui-monospace, Menlo, monospace"
              fill={inCycle ? "#6EE7B7" : "#8A9096"}
            >
              {studioLabel(maker).toUpperCase()}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
