import { useState } from "react";
import { Check, X, Save, Download, RefreshCw } from "lucide-react";
import { createProduct, updateProduct } from "../services/api";

const FIELDS = [
  { key: "item_name", apiKey: "ITEM_NAME", label: "Item Name", wide: true },
  { key: "barcode", apiKey: "BARCODE", label: "Barcode" },
  { key: "manufacturer", apiKey: "MANUFACTURER", label: "Manufacturer" },
  { key: "brand", apiKey: "BRAND", label: "Brand" },
  { key: "weight", apiKey: "WEIGHT", label: "Weight & Unit" },
  { key: "packaging_type", apiKey: "PACKAGING TYPE", label: "Packaging Type" },
  { key: "country", apiKey: "COUNTRY", label: "Country" },
  { key: "variant", apiKey: "VARIANT", label: "Variant" },
  { key: "type_", apiKey: "TYPE", label: "Type" },
  { key: "fragrance_flavor", apiKey: "FRAGRANCE_FLAVOR", label: "Fragrance / Flavor" },
  { key: "promotion", apiKey: "PROMOTION", label: "Promotion" },
  { key: "addons", apiKey: "ADDONS", label: "Add-ons" },
  { key: "tagline", apiKey: "TAGLINE", label: "Tagline", wide: true },
];

function mapExtractionToForm(extraction) {
  const map = {};
  FIELDS.forEach(({ key, apiKey }) => { map[key] = extraction?.[apiKey] || ""; });
  map.confidence_score = extraction?.confidence_score || 0;
  map.field_confidence = extraction?.field_confidence || {};
  return map;
}

export default function ReviewPage({ extraction, onSaved, onReset }) {
  const [form, setForm] = useState(mapExtractionToForm(extraction));
  const [status, setStatus] = useState("pending");
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const [error, setError] = useState(null);

  const handleChange = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async (newStatus = status) => {
    setSaving(true);
    setError(null);
    try {
      const payload = { ...form, status: newStatus };
      let res;
      if (savedId) res = await updateProduct(savedId, payload);
      else { res = await createProduct(payload); setSavedId(res.data.id); }
      setStatus(newStatus);
      onSaved(res.data);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const statusBadge =
    status === "approved" ? "badge-green" :
    status === "rejected" ? "badge-red" : "badge-yellow";

  const statusLabel =
    status === "approved" ? "Approved" :
    status === "rejected" ? "Rejected" : "Pending Review";

  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "#f1f5f9" }}>Review & Edit</h2>
        <button onClick={onReset} className="btn-secondary" style={{ gap: 6, fontSize: "0.82rem" }}>
          <RefreshCw size={13} /> New Upload
        </button>
      </div>

      {/* Status + confidence */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: "1.25rem" }}>
        <span style={{ fontSize: "0.82rem", color: "#475569" }}>Status:</span>
        <span className={statusBadge}>{statusLabel}</span>
        <span style={{ marginLeft: "auto", fontSize: "0.78rem", color: "#475569" }}>
          Confidence: <strong style={{ color: "#a5b4fc" }}>{form.confidence_score}%</strong>
        </span>
      </div>

      {/* Form */}
      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <p
          style={{
            fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.07em", color: "#475569",
            textTransform: "uppercase", marginBottom: "1.25rem",
            paddingBottom: 10, borderBottom: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          13 IMDB Fields — Edit as needed
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          {FIELDS.map(({ key, label, wide }) => (
            <div key={key} style={wide ? { gridColumn: "1 / -1" } : {}}>
              <label
                style={{
                  display: "block", fontSize: "0.68rem", fontWeight: 700,
                  color: "#475569", textTransform: "uppercase", letterSpacing: "0.05em",
                  marginBottom: 5,
                }}
              >
                {label}
              </label>
              {wide ? (
                <textarea
                  rows={2}
                  value={form[key]}
                  onChange={(e) => handleChange(key, e.target.value)}
                  className="input-field"
                  style={{ resize: "none" }}
                />
              ) : (
                <input
                  type="text"
                  value={form[key]}
                  onChange={(e) => handleChange(key, e.target.value)}
                  className="input-field"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div
          style={{
            background: "rgba(244,63,94,0.1)", border: "1px solid rgba(244,63,94,0.25)",
            borderRadius: 10, padding: "10px 14px", color: "#fb7185",
            fontSize: "0.83rem", marginBottom: "1.25rem",
          }}
        >
          {error}
        </div>
      )}

      {/* Actions */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button
          onClick={() => handleSave("approved")}
          disabled={saving}
          className="btn-success"
          style={{ gap: 6 }}
        >
          <Check size={15} /> Approve & Save
        </button>
        <button
          onClick={() => handleSave("rejected")}
          disabled={saving}
          className="btn-danger"
          style={{ gap: 6 }}
        >
          <X size={15} /> Reject
        </button>
        <button
          onClick={() => handleSave("pending")}
          disabled={saving}
          className="btn-secondary"
          style={{ gap: 6 }}
        >
          <Save size={15} /> Save as Pending
        </button>
        <button
          onClick={() => onSaved(null)}
          className="btn-secondary"
          style={{ gap: 6, marginLeft: "auto" }}
        >
          <Download size={15} /> Go to Export
        </button>
      </div>

      {savedId && status === "approved" && (
        <div
          style={{
            marginTop: "1.25rem",
            background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)",
            borderRadius: 10, padding: "12px 16px", color: "#34d399",
            fontSize: "0.83rem", textAlign: "center",
          }}
        >
          Product saved to catalog (ID #{savedId}) — go to Export to download the full IMDB file.
        </div>
      )}
    </div>
  );
}
