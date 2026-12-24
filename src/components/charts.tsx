// Small server-rendered bar charts for the sales dashboard. One measure each, one colour,
// a tooltip on every bar (via <title>), and recessive axes. Values are passed in already computed.

const PAD = { top: 16, right: 12, bottom: 28, left: 64 };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / p / (v / p > 5 ? 2 : 1)) * p * (v / p > 5 ? 2 : 1);
}

export interface Bar {
  key: string;
  /** axis label, may be empty to skip */
  label: string;
  value: number;
  tooltip: string;
  highlight?: boolean;
}

/** `width` should be close to the chart's real width on screen so 12px text stays about 12px. */
export function BarChart({ bars, width: W = 720, height = 220, format, title }: { bars: Bar[]; width?: number; height?: number; format: (v: number) => string; title: string }) {
  const max = niceMax(Math.max(0, ...bars.map((b) => b.value)));
  const innerW = W - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const slot = innerW / Math.max(1, bars.length);
  const barW = Math.max(2, Math.min(36, slot - 2)); // 2px gap between bars
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const labelEvery = Math.ceil(bars.length / 12);

  return (
    <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={title} className="h-auto w-full">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#E4E0D6" strokeWidth={1} />
          <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize={12} fill="#56607A">
            {format(t)}
          </text>
        </g>
      ))}
      {bars.map((b, i) => {
        const x = PAD.left + i * slot + (slot - barW) / 2;
        const top = y(b.value);
        const h = Math.max(0, PAD.top + innerH - top);
        return (
          <g key={b.key}>
            {/* wide invisible hit area so thin bars are easy to hover */}
            <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={innerH} fill="transparent">
              <title>{b.tooltip}</title>
            </rect>
            {h > 0 && (
              <path
                d={`M${x},${top + h} V${top + Math.min(4, h)} Q${x},${top} ${x + Math.min(4, barW / 2)},${top} H${x + barW - Math.min(4, barW / 2)} Q${x + barW},${top} ${x + barW},${top + Math.min(4, h)} V${top + h} Z`}
                fill={b.highlight ? "#E6A800" : "#15305C"}
                pointerEvents="none"
              />
            )}
            {i % labelEvery === 0 && b.label && (
              <text x={PAD.left + i * slot + slot / 2} y={height - 8} textAnchor="middle" fontSize={11} fill="#56607A">
                {b.label}
              </text>
            )}
          </g>
        );
      })}
      <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} stroke="#56607A" strokeWidth={1} />
    </svg>
  );
}
