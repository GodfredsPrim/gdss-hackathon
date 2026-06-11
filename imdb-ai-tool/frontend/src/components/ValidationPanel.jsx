import { AlertCircle, CheckCircle, Info } from "lucide-react";

export default function ValidationPanel({ validation }) {
  if (!validation) return null;

  const { errors = [], warnings = [], validation_score = 0 } = validation;

  if (errors.length === 0 && warnings.length === 0) {
    return (
      <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-3 text-green-800 text-sm">
        <CheckCircle size={16} />
        <span>All fields valid — validation score {validation_score}/100</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {errors.map((e, i) => (
        <div key={i} className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span>{e}</span>
        </div>
      ))}
      {warnings.map((w, i) => (
        <div key={i} className="flex items-start gap-2 bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-yellow-700 text-sm">
          <Info size={14} className="mt-0.5 shrink-0" />
          <span>{w}</span>
        </div>
      ))}
    </div>
  );
}
