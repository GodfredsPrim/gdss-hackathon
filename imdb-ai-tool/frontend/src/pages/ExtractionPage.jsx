import { useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Extraction Results</h2>
        <button onClick={onReset} className="btn-secondary flex items-center gap-2 text-sm py-2">
          <RefreshCw size={14} /> New Upload
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Image previews */}
        <div className="space-y-3">
          {files?.map((f, i) => (
            <img
              key={i}
              src={URL.createObjectURL(f)}
              alt={`Product view ${i + 1}`}
              className="w-full rounded-xl border border-gray-200 object-cover max-h-40 sm:max-h-52"
            />
          ))}
          <div className="card flex justify-center">
            <ConfidenceGauge score={extraction?.confidence_score} />
          </div>
          {extraction?.multi_image && (
            <div className="badge-blue text-center py-1.5 rounded-lg w-full">
              Multi-image aggregation ({result.image_count || files?.length} views)
            </div>
          )}
        </div>

        {/* Extracted fields */}
        <div className="lg:col-span-2 card space-y-3">
          <h3 className="font-semibold text-gray-700 text-sm uppercase tracking-wide border-b pb-2">
            Extracted Fields
          </h3>
          <div className="space-y-2">
            {FIELDS.map(({ key, label }) => {
              const value = extraction?.[key] || "";
              const conf = fieldConf[key] ?? 50;
              return (
                <div key={key} className="flex items-start gap-2 sm:gap-3 py-1.5 border-b border-gray-50 last:border-0">
                  <div className="w-24 sm:w-36 shrink-0">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide leading-tight">{label}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    {value ? (
                      <span className="text-sm text-gray-900 font-medium break-words">{value}</span>
                    ) : (
                      <span className="text-sm text-gray-400 italic">Not detected</span>
                    )}
                  </div>
                  <ConfidenceBadge score={conf} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Validation */}
      <div className="space-y-2">
        <h3 className="font-semibold text-gray-700 text-sm">Validation</h3>
        <ValidationPanel validation={validation} />
      </div>

      {/* Duplicate check */}
      <div className="space-y-2">
        <h3 className="font-semibold text-gray-700 text-sm">Duplicate Check</h3>
        <DuplicateAlert report={duplicate_report} />
      </div>

      <button
        onClick={() => onNext(extraction)}
        className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-base"
      >
        Review & Edit <ArrowRight size={18} />
      </button>
    </div>
  );
}
