import { AlertCircle, CheckCircle, Info } from "lucide-react";

export default function ValidationPanel({ validation }) {
  if (!validation) return null;

  const { errors = [], warnings = [], validation_score = 0 } = validation;

  if (errors.length === 0 && warnings.length === 0) {
    return (
      <div
        style={{
          display: "flex", alignItems: "center", gap: 9,
          background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)",
          borderRadius: 10, padding: "10px 14px", color: "#34d399", fontSize: "0.83rem",
        }}
      >
        <CheckCircle size={15} style={{ flexShrink: 0 }} />
        <span>All fields valid — validation score {validation_score}/100</span>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      {errors.map((e, i) => (
        <div
          key={i}
          style={{
            display: "flex", alignItems: "flex-start", gap: 9,
            background: "rgba(244,63,94,0.1)", border: "1px solid rgba(244,63,94,0.22)",
            borderRadius: 10, padding: "10px 14px", color: "#fb7185", fontSize: "0.83rem",
          }}
        >
          <AlertCircle size={14} style={{ marginTop: 1, flexShrink: 0 }} />
          <span>{e}</span>
        </div>
      ))}
      {warnings.map((w, i) => (
        <div
          key={i}
          style={{
            display: "flex", alignItems: "flex-start", gap: 9,
            background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.22)",
            borderRadius: 10, padding: "10px 14px", color: "#fbbf24", fontSize: "0.83rem",
          }}
        >
          <Info size={14} style={{ marginTop: 1, flexShrink: 0 }} />
          <span>{w}</span>
        </div>
      ))}
    </div>
  );
}
