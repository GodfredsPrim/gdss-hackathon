export default function ConfidenceBadge({ score }) {
  const s = Number(score) || 0;
  if (s >= 90) return <span className="badge-green">{s}%</span>;
  if (s >= 70) return <span className="badge-yellow">{s}%</span>;
  return <span className="badge-red">{s}%</span>;
}
