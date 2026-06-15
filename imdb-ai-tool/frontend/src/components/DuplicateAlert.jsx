import { AlertTriangle, CheckCircle } from "lucide-react";

export default function DuplicateAlert({ report }) {
  if (!report) return null;

  if (!report.has_duplicates) {
    return (
      <div
        style={{
          display: "flex", alignItems: "center", gap: 9,
          background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)",
          borderRadius: 10, padding: "10px 14px", color: "#34d399", fontSize: "0.83rem",
        }}
      >
        <CheckCircle size={15} style={{ flexShrink: 0 }} />
        <span>{report.recommendation}</span>
      </div>
    );
  }

  const topMatch = report.matches?.[0];

  return (
    <div
      style={{
        background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.22)",
        borderRadius: 12, padding: "14px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#fbbf24", fontWeight: 700, fontSize: "0.85rem", marginBottom: 12 }}>
        <AlertTriangle size={15} style={{ flexShrink: 0 }} />
        {report.recommendation}
      </div>

      {topMatch && (
        <div
          style={{
            background: "rgba(255,255,255,0.04)", border: "1px solid rgba(245,158,11,0.15)",
            borderRadius: 9, padding: "12px",
          }}
        >
          <div style={{ fontWeight: 700, color: "#94a3b8", marginBottom: 8, fontSize: "0.78rem" }}>
            Best match ({topMatch.similarity}% similar):
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "4px 8px", fontSize: "0.78rem", marginBottom: 10 }}>
            <span style={{ color: "#334155" }}>Item:</span>
            <span style={{ color: "#e2e8f0", fontWeight: 600 }}>{topMatch.item_name || "—"}</span>
            <span style={{ color: "#334155" }}>Brand:</span>
            <span style={{ color: "#94a3b8" }}>{topMatch.brand || "—"}</span>
            <span style={{ color: "#334155" }}>Barcode:</span>
            <span style={{ color: "#94a3b8", fontFamily: "monospace" }}>{topMatch.barcode || "—"}</span>
            <span style={{ color: "#334155" }}>Weight:</span>
            <span style={{ color: "#94a3b8" }}>{topMatch.weight || "—"}</span>
          </div>

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 5 }}>
            {Object.entries(topMatch.field_scores || {}).map(([field, score]) => (
              <div key={field} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.73rem" }}>
                <span style={{ width: 88, flexShrink: 0, color: "#334155", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{field}</span>
                <div style={{ flex: 1, height: 4, background: "rgba(255,255,255,0.07)", borderRadius: 3, overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%", borderRadius: 3,
                      width: `${score}%`,
                      background: score >= 90 ? "#10b981" : score >= 70 ? "#f59e0b" : "#f43f5e",
                    }}
                  />
                </div>
                <span style={{ width: 32, textAlign: "right", fontWeight: 600, color: "#64748b" }}>{Math.round(score)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
