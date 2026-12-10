"use client";

import type { BalanceEdge, DetectedCycle } from "@/lib/types";

interface SpoolIconProps {
  colorHex: string;
  percent: number;
  isPrinting?: boolean;
}

export function SpoolReelSvg({ colorHex, percent, isPrinting }: SpoolIconProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 64 64"
        className={`h-16 w-16 ${isPrinting ? "animate-[spin_6s_linear_infinite]" : ""}`}
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r="29"
          fill="#171717"
          stroke="#2E2E2E"
          strokeWidth="2"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#262626"
          strokeWidth="10"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={colorHex}
          strokeWidth="10"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="butt"
          transform="rotate(-90 32 32)"
        />
        <circle
          cx="32"
          cy="32"
          r="12"
          fill="#0A0A0A"
          stroke="#404040"
          strokeWidth="2"
        />
        <circle cx="32" cy="32" r="4" fill="#262626" />
        <line x1="32" y1="20" x2="32" y2="25" stroke="#525252" strokeWidth="1.5" />
        <line x1="32" y1="39" x2="32" y2="44" stroke="#525252" strokeWidth="1.5" />
        <line x1="20" y1="32" x2="25" y2="32" stroke="#525252" strokeWidth="1.5" />
        <line x1="39" y1="32" x2="44" y2="32" stroke="#525252" strokeWidth="1.5" />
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
  const height = 280;
  const cx = width / 2;
  const cy = height / 2;
  const rx = 152;
  const ry = 92;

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
      </defs>

      <circle
        cx={cx}
        cy={cy}
        r="118"
        fill="none"
        stroke="#262626"
        strokeDasharray="4 6"
        strokeWidth="1"
      />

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

        const padStart = 38;
        const padEnd = 42;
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
              stroke={isCycle ? "#3ECF8E" : "#525252"}
              strokeWidth={isCycle ? 2.5 : 1.5}
              markerEnd={isCycle ? "url(#arrow-emerald)" : "url(#arrow-muted)"}
            />
            <rect
              x={mx - 22}
              y={my - 10}
              width="44"
              height="20"
              rx="6"
              fill={isCycle ? "#052E1C" : "#171717"}
              stroke={isCycle ? "#3ECF8E" : "#404040"}
              strokeWidth="1"
            />
            <text
              x={mx}
              y={my + 4}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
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

        return (
          <g key={maker}>
            <rect
              x={pos.x - 52}
              y={pos.y - 24}
              width="104"
              height="48"
              rx="10"
              fill={inCycle ? "#0B291D" : "#141414"}
              stroke={inCycle ? "#3ECF8E" : "#333333"}
              strokeWidth={inCycle ? 2 : 1.2}
            />
            <text
              x={pos.x}
              y={pos.y - 3}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={inCycle ? "#ECFDF5" : "#F5F5F5"}
            >
              {shortLabel(maker)}
            </text>
            <text
              x={pos.x}
              y={pos.y + 13}
              textAnchor="middle"
              fontSize="9.5"
              fill={inCycle ? "#6EE7B7" : "#A3A3A3"}
            >
              {studioLabel(maker)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
