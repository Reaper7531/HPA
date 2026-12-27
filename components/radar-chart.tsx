import { PILLARS, type PillarKey } from "@/lib/pillars";
import { grade } from "@/lib/scoring";

type Props = { scores: Record<PillarKey, number>; targets?: Record<PillarKey, number> };
const polar = (cx: number, cy: number, radius: number, index: number, total: number) => {
  const angle = (-Math.PI / 2) + (index * Math.PI * 2) / total;
  return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as const;
};

export function RadarChart({ scores, targets }: Props) {
  const center = 160; const radius = 105;
  const polygon = (values: Record<PillarKey, number>) => PILLARS.map((pillar, index) => polar(center, center, radius * values[pillar.key] / 100, index, PILLARS.length).join(",")).join(" ");
  return <figure className="radar" aria-label="Potential across six pillars">
    <svg viewBox="0 0 320 320" role="img" aria-labelledby="radar-title">
      <title id="radar-title">Your potential across six pillars</title>
      <circle cx="160" cy="160" r="123" fill="none" stroke="var(--line)" strokeDasharray="2 7" />
      {[20, 40, 60, 80, 100].map((mark) => <polygon key={mark} points={PILLARS.map((_, index) => polar(center, center, radius * mark / 100, index, 6).join(",")).join(" ")} fill="none" stroke="var(--line)" strokeWidth=".7" />)}
      {PILLARS.map((pillar, index) => { const [x, y] = polar(center, center, 135, index, 6); const [ax, ay] = polar(center, center, radius, index, 6); return <g key={pillar.key}><line x1="160" y1="160" x2={ax} y2={ay} stroke="var(--line)" strokeWidth=".7"/><text x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="radar-label">{pillar.short.toUpperCase()}</text></g>; })}
      {targets && <polygon points={polygon(targets)} fill="none" stroke="var(--muted)" strokeWidth="1.2" strokeDasharray="4 4" />}
      <polygon points={polygon(scores)} fill="var(--accent)" fillOpacity=".16" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" className="score-shape" />
      {PILLARS.map((pillar, index) => { const [x, y] = polar(center, center, radius * scores[pillar.key] / 100, index, 6); return <circle key={pillar.key} cx={x} cy={y} r="3" fill="var(--accent)" />; })}
      <circle cx="160" cy="160" r="2" fill="var(--text)" />
    </svg>
    <figcaption className="radar-grades">{PILLARS.map((pillar) => <span key={pillar.key}><i style={{ backgroundColor: pillar.color }} />{grade(scores[pillar.key])}</span>)}</figcaption>
  </figure>;
}
