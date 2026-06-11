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
  FIELDS.forEach(({ key, apiKey }) => {
    map[key] = extraction?.[apiKey] || "";
  });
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
      if (savedId) {
        res = await updateProduct(savedId, payload);
      } else {
        res = await createProduct(payload);
        setSavedId(res.data.id);
      }
      setStatus(newStatus);
      onSaved(res.data);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Review & Edit</h2>
        <button onClick={onReset} className="btn-secondary flex items-center gap-2 text-sm py-2">
          <RefreshCw size={14} /> New Upload
        </button>
      </div>

      {/* Status badge */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-500">Status:</span>
        {status === "pending" && <span className="badge-yellow">Pending Review</span>}
        {status === "approved" && <span className="badge-green">Approved</span>}
        {status === "rejected" && <span className="badge-red">Rejected</span>}
        <span className="ml-auto text-xs text-gray-400">
          Confidence: <strong>{form.confidence_score}%</strong>
        </span>
      </div>

      {/* Editable form */}
      <div className="card space-y-4">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide border-b pb-2">
          13 IMDB Fields — Edit as needed
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FIELDS.map(({ key, label, wide }) => (
            <div key={key} className={wide ? "sm:col-span-2" : ""}>
              <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{label}</label>
              {wide ? (
                <textarea
                  rows={2}
                  value={form[key]}
                  onChange={(e) => handleChange(key, e.target.value)}
                  className="input-field resize-none"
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
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">{error}</div>
      )}

      {/* Action buttons */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3">
        <button
          onClick={() => handleSave("approved")}
          disabled={saving}
          className="btn-success flex items-center justify-center gap-2 col-span-2 sm:col-span-1"
        >
          <Check size={16} /> Approve & Save
        </button>
        <button
          onClick={() => handleSave("rejected")}
          disabled={saving}
          className="btn-danger flex items-center justify-center gap-2"
        >
          <X size={16} /> Reject
        </button>
        <button
          onClick={() => handleSave("pending")}
          disabled={saving}
          className="btn-secondary flex items-center justify-center gap-2"
        >
          <Save size={16} /> Save as Pending
        </button>
        <button
          onClick={() => onSaved(null)}
          className="btn-secondary flex items-center justify-center gap-2 sm:ml-auto"
        >
          <Download size={16} /> Go to Export
        </button>
      </div>

      {savedId && status === "approved" && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-green-800 text-sm text-center">
          Product saved to catalog (ID #{savedId}) — go to Export to download the full IMDB file.
        </div>
      )}
    </div>
  );
}
