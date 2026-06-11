import { AlertTriangle, CheckCircle } from "lucide-react";

export default function DuplicateAlert({ report }) {
  if (!report) return null;

  if (!report.has_duplicates) {
    return (
      <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-3 text-green-800 text-sm">
        <CheckCircle size={16} />
        <span>{report.recommendation}</span>
      </div>
    );
  }

  const topMatch = report.matches?.[0];

  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 space-y-3">
      <div className="flex items-center gap-2 text-yellow-800 font-semibold text-sm">
        <AlertTriangle size={16} />
        {report.recommendation}
      </div>

      {topMatch && (
        <div className="bg-white rounded-lg border border-yellow-200 p-3 text-xs space-y-1">
          <div className="font-semibold text-gray-700 mb-1">Best match ({topMatch.similarity}% similar):</div>
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 gap-1">
            <span className="text-gray-500">Item:</span>
            <span className="font-medium">{topMatch.item_name || "—"}</span>
            <span className="text-gray-500">Brand:</span>
            <span>{topMatch.brand || "—"}</span>
            <span className="text-gray-500">Barcode:</span>
            <span>{topMatch.barcode || "—"}</span>
            <span className="text-gray-500">Weight:</span>
            <span>{topMatch.weight || "—"}</span>
          </div>

          <div className="pt-2 border-t border-gray-100 space-y-1">
            {Object.entries(topMatch.field_scores || {}).map(([field, score]) => (
              <div key={field} className="flex items-center gap-2">
                <span className="text-gray-400 w-20 sm:w-24 shrink-0 truncate">{field}</span>
                <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${score}%`,
                      backgroundColor: score >= 90 ? "#16a34a" : score >= 70 ? "#ca8a04" : "#dc2626",
                    }}
                  />
                </div>
                <span className="w-8 text-right font-medium">{Math.round(score)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
