export default function ConfidenceGauge({ score }) {
  const s = Number(score) || 0;
  const color = s >= 90 ? "#10b981" : s >= 70 ? "#f59e0b" : "#f43f5e";
  const glow = s >= 90 ? "rgba(16,185,129,0.5)" : s >= 70 ? "rgba(245,158,11,0.5)" : "rgba(244,63,94,0.5)";
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dash = (s / 100) * circ;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <svg width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="8" />
        <circle
          cx="48" cy="48" r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeDashoffset={circ / 4}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.6s ease", filter: `drop-shadow(0 0 6px ${glow})` }}
        />
        <text x="48" y="53" textAnchor="middle" fontSize="18" fontWeight="800" fill={color}>
          {s}%
        </text>
      </svg>
      <span style={{ fontSize: "0.72rem", color: "#475569", fontWeight: 600 }}>Overall Confidence</span>
    </div>
  );
}
