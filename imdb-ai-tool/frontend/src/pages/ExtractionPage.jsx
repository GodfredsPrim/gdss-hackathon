import { useState } from "react";
import { ArrowRight, RefreshCw, ChevronDown, ChevronUp, CheckCircle, AlertTriangle, Eye } from "lucide-react";
import ConfidenceBadge from "../components/ConfidenceBadge";
import ConfidenceGauge from "../components/ConfidenceGauge";
import ValidationPanel from "../components/ValidationPanel";
import DuplicateAlert from "../components/DuplicateAlert";

const FIELDS = [
  { key: "ITEM_NAME", label: "Item Name" },
  { key: "BARCODE", label: "Barcode" },
  { key: "MANUFACTURER", label: "Manufacturer" },
  { key: "BRAND", label: "Brand" },
  { key: "WEIGHT", label: "Weight & Unit" },
  { key: "PACKAGING TYPE", label: "Packaging Type" },
  { key: "COUNTRY", label: "Country" },
  { key: "VARIANT", label: "Variant" },
  { key: "TYPE", label: "Type" },
  { key: "FRAGRANCE_FLAVOR", label: "Fragrance / Flavor" },
  { key: "PROMOTION", label: "Promotion" },
  { key: "ADDONS", label: "Add-ons" },
  { key: "TAGLINE", label: "Tagline" },
];

export default function ExtractionPage({ result, files, onNext, onReset }) {
  const { extraction, validation, duplicate_report } = result;
  const fieldConf = extraction?.field_confidence || {};
  const [showAll, setShowAll] = useState(false);
  const visibleFields = showAll ? FIELDS : FIELDS.slice(0, 7);

  return (
    <div style={{ maxWidth: 900, margin: "0 auto" }}>
      {/* Title row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "#f1f5f9" }}>Extraction Results</h2>
        <button onClick={onReset} className="btn-secondary" style={{ gap: 6, fontSize: "0.82rem" }}>
          <RefreshCw size={13} /> New Upload
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "1.25rem" }}>
        {/* Left: images + gauge */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {files?.map((f, i) => (
            <img
              key={i}
              src={URL.createObjectURL(f)}
              alt={`Product view ${i + 1}`}
              style={{
                width: "100%", borderRadius: 12, objectFit: "cover",
                maxHeight: 180, border: "1px solid rgba(255,255,255,0.08)",
              }}
            />
          ))}
          <div className="card" style={{ display: "flex", justifyContent: "center", padding: "1rem" }}>
            <ConfidenceGauge score={extraction?.confidence_score} />
          </div>
          {extraction?.multi_image && (
            <span className="badge-blue" style={{ justifyContent: "center", padding: "6px" }}>
              Multi-image aggregation ({result.image_count || files?.length} views)
            </span>
          )}
        </div>

        {/* Right: extracted fields */}
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          <p
            style={{
              fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.08em",
              color: "#475569", textTransform: "uppercase", marginBottom: 12,
              paddingBottom: 10, borderBottom: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            Extracted Fields
          </p>

          <div>
            {visibleFields.map(({ key, label }) => {
              const value = extraction?.[key] || "";
              const conf = fieldConf[key] ?? 50;
              return (
                <div
                  key={key}
                  style={{
                    display: "flex", alignItems: "flex-start", gap: 10,
                    padding: "9px 0", borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <div style={{ width: 120, flexShrink: 0 }}>
                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      {label}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {value ? (
                      <span style={{ fontSize: "0.83rem", color: "#e2e8f0", fontWeight: 500, wordBreak: "break-word" }}>{value}</span>
                    ) : (
                      <span style={{ fontSize: "0.83rem", color: "#334155", fontStyle: "italic" }}>Not detected</span>
                    )}
                  </div>
                  <ConfidenceBadge score={conf} />
                </div>
              );
            })}
          </div>

          {FIELDS.length > 7 && (
            <button
              onClick={() => setShowAll((s) => !s)}
              style={{
                marginTop: 10, display: "flex", alignItems: "center", justifyContent: "center",
                gap: 5, fontSize: "0.78rem", color: "#6366f1", background: "transparent",
                border: "none", cursor: "pointer", padding: "6px 0",
              }}
            >
              {showAll ? <><ChevronUp size={14} /> Show less</> : <><ChevronDown size={14} /> Show all {FIELDS.length} fields</>}
            </button>
          )}
        </div>
      </div>

      {/* AI Verification */}
      <AIVerificationPanel
        corrections={extraction?.corrections || []}
        ocrText={extraction?.ocr_text || ""}
      />

      {/* Validation */}
      <div style={{ marginTop: "1.25rem" }}>
        <p style={{ fontSize: "0.78rem", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
          Validation
        </p>
        <ValidationPanel validation={validation} />
      </div>

      {/* Duplicate check */}
      <div style={{ marginTop: "1.25rem" }}>
        <p style={{ fontSize: "0.78rem", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
          Duplicate Check
        </p>
        <DuplicateAlert report={duplicate_report} />
      </div>

      <button
        onClick={() => onNext(extraction)}
        className="btn-primary"
        style={{ width: "100%", justifyContent: "center", gap: 8, marginTop: "1.5rem", padding: "14px", fontSize: "0.95rem" }}
      >
        Review & Edit <ArrowRight size={18} />
      </button>
    </div>
  );
}

/* ── AI Verification panel ── */
function AIVerificationPanel({ corrections, ocrText }) {
  const [showOcr, setShowOcr] = useState(false);
  const hasCorrections = corrections && corrections.length > 0;

  return (
    <div style={{ marginTop: "1.25rem" }}>
      <p
        style={{
          fontSize: "0.78rem", fontWeight: 700, color: "#475569",
          textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8,
        }}
      >
        AI Self-Verification
      </p>

      <div className="card" style={{ padding: "1rem" }}>
        {/* Corrections or all-clear */}
        {!hasCorrections ? (
          <div
            style={{
              display: "flex", alignItems: "center", gap: 9,
              background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)",
              borderRadius: 10, padding: "10px 14px", color: "#34d399", fontSize: "0.83rem",
            }}
          >
            <CheckCircle size={15} style={{ flexShrink: 0 }} />
            AI verified all fields against on-pack text — no corrections needed.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            <div
              style={{
                display: "flex", alignItems: "center", gap: 7,
                fontSize: "0.8rem", fontWeight: 700, color: "#fbbf24", marginBottom: 4,
              }}
            >
              <AlertTriangle size={14} />
              {corrections.length} correction{corrections.length > 1 ? "s" : ""} made by AI during self-check
            </div>
            {corrections.map((c, i) => (
              <div
                key={i}
                style={{
                  background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)",
                  borderRadius: 9, padding: "10px 13px", fontSize: "0.8rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span
                    style={{
                      fontSize: "0.66rem", fontWeight: 700, letterSpacing: "0.05em",
                      color: "#f59e0b", textTransform: "uppercase",
                      background: "rgba(245,158,11,0.15)", padding: "2px 7px",
                      borderRadius: 5, flexShrink: 0,
                    }}
                  >
                    {c.field}
                  </span>
                  <span style={{ color: "#94a3b8", textDecoration: "line-through", wordBreak: "break-all" }}>
                    {c.from || "(empty)"}
                  </span>
                  <span style={{ color: "#475569", fontSize: "0.72rem" }}>→</span>
                  <span style={{ color: "#34d399", fontWeight: 600, wordBreak: "break-all" }}>
                    {c.to || "(empty)"}
                  </span>
                </div>
                {c.reason && (
                  <p style={{ margin: "5px 0 0", color: "#64748b", fontSize: "0.75rem" }}>
                    {c.reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Raw OCR text (collapsible) */}
        {ocrText && (
          <div style={{ marginTop: 12 }}>
            <button
              onClick={() => setShowOcr((s) => !s)}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                fontSize: "0.75rem", color: "#6366f1", background: "transparent",
                border: "none", cursor: "pointer", padding: 0, fontWeight: 600,
              }}
            >
              <Eye size={13} />
              {showOcr ? "Hide" : "Show"} raw OCR text the AI read
              {showOcr ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
            {showOcr && (
              <div
                style={{
                  marginTop: 8, padding: "10px 13px", borderRadius: 9,
                  background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
                  fontSize: "0.75rem", color: "#64748b", lineHeight: 1.7,
                  fontFamily: "monospace", whiteSpace: "pre-wrap", wordBreak: "break-word",
                  maxHeight: 160, overflowY: "auto",
                }}
              >
                {ocrText}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
