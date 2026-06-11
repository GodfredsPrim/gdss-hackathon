export default function ConfidenceGauge({ score }) {
  const s = Number(score) || 0;
  const color = s >= 90 ? "#16a34a" : s >= 70 ? "#ca8a04" : "#dc2626";
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dash = (s / 100) * circ;

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={r} fill="none" stroke="#e5e7eb" strokeWidth="8" />
        <circle
          cx="48" cy="48" r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeDashoffset={circ / 4}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.6s ease" }}
        />
        <text x="48" y="53" textAnchor="middle" fontSize="18" fontWeight="700" fill={color}>
          {s}%
        </text>
      </svg>
      <span className="text-xs text-gray-500 font-medium">Overall Confidence</span>
    </div>
  );
}
