import { useEffect, useState } from "react";
import { getMetrics, startBatch, getBatchStatus, exportBatch, downloadBlob, getScore } from "../services/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis,
} from "recharts";
import { Database, Clock, TrendingUp, CheckCircle, Play, Download, RefreshCw, Target } from "lucide-react";

const COLORS = { approved: "#16a34a", pending: "#ca8a04", rejected: "#dc2626" };

export default function DashboardPage() {
  const [metrics, setMetrics] = useState(null);
  const [batchStatus, setBatchStatus] = useState(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchMsg, setBatchMsg] = useState("");
  const [score, setScore] = useState(null);
  const [scoreLoading, setScoreLoading] = useState(false);

  const loadMetrics = async () => {
    try {
      const res = await getMetrics();
      setMetrics(res.data);
    } catch {}
  };

  const pollBatch = async () => {
    try {
      const res = await getBatchStatus();
      setBatchStatus(res.data);
      if (res.data.running) {
        setTimeout(pollBatch, 3000);
      } else {
        setBatchRunning(false);
        loadMetrics();
      }
    } catch {}
  };

  const loadScore = async () => {
    setScoreLoading(true);
    try {
      const res = await getScore();
      setScore(res.data);
    } catch {} finally {
      setScoreLoading(false);
    }
  };

  useEffect(() => { loadMetrics(); }, []);

  const handleStartBatch = async () => {
    setBatchRunning(true);
    setBatchMsg("");
    try {
      const res = await startBatch();
      setBatchMsg(res.data.message);
      pollBatch();
    } catch (e) {
      setBatchMsg(e?.response?.data?.detail || "Failed to start batch");
      setBatchRunning(false);
    }
  };

  const handleExportBatch = async (format) => {
    try {
      const res = await exportBatch(format);
      downloadBlob(res.data, `predictions.${format}`);
    } catch {}
  };

  const pieData = metrics
    ? [
        { name: "Approved", value: metrics.approved },
        { name: "Pending", value: metrics.pending },
        { name: "Rejected", value: metrics.rejected },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
        <button onClick={loadMetrics} className="btn-secondary flex items-center gap-2 text-sm py-2">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard icon={<Database size={20} />} label="Total Records" value={metrics?.total_records ?? "—"} color="blue" />
        <KpiCard icon={<CheckCircle size={20} />} label="Approved" value={metrics?.approved ?? "—"} color="green" />
        <KpiCard icon={<TrendingUp size={20} />} label="Avg Confidence" value={metrics ? `${metrics.avg_confidence}%` : "—"} color="purple" />
        <KpiCard icon={<Clock size={20} />} label="Time Saved" value={metrics ? `${metrics.time_saved_minutes} min` : "—"} color="orange" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Confidence distribution */}
        <div className="card">
          <h3 className="font-semibold text-gray-700 mb-4">Confidence Distribution</h3>
          {metrics?.confidence_distribution?.length ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={metrics.confidence_distribution}>
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No data yet</div>
          )}
        </div>

        {/* Status breakdown */}
        <div className="card">
          <h3 className="font-semibold text-gray-700 mb-4">Status Breakdown</h3>
          {pieData.length ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={COLORS[entry.name.toLowerCase()] || "#6366f1"} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No data yet</div>
          )}
        </div>
      </div>

      {/* Batch processing */}
      <div className="card space-y-4">
        <h3 className="font-semibold text-gray-700">Batch Processing — All 45 Products</h3>
        <p className="text-sm text-gray-500">
          Process the full <code className="bg-gray-100 px-1 rounded text-xs">product images/</code> folder.
          Groups images by product prefix, aggregates across views, and saves all records to the catalog.
        </p>

        {batchStatus && (
          <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Progress</span>
              <span>{batchStatus.progress} / {batchStatus.total}</span>
            </div>
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all"
                style={{ width: batchStatus.total > 0 ? `${(batchStatus.progress / batchStatus.total) * 100}%` : "0%" }}
              />
            </div>
            {batchStatus.running && <p className="text-blue-600 animate-pulse">Running…</p>}
            {!batchStatus.running && batchStatus.progress > 0 && (
              <p className="text-green-600 font-medium">
                Completed: {batchStatus.results?.filter((r) => r.status === "success").length || 0} products extracted
              </p>
            )}
            {batchStatus.error && <p className="text-red-600">{batchStatus.error}</p>}
          </div>
        )}

        {batchMsg && <p className="text-sm text-blue-700 bg-blue-50 rounded-lg p-2">{batchMsg}</p>}

        <div className="flex flex-col sm:flex-row flex-wrap gap-3">
          <button
            onClick={handleStartBatch}
            disabled={batchRunning}
            className="btn-primary flex items-center justify-center gap-2 w-full sm:w-auto"
          >
            {batchRunning ? (
              <><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg> Running…</>
            ) : (
              <><Play size={16} /> Run Batch (45 Products)</>
            )}
          </button>
          <button onClick={() => handleExportBatch("xlsx")} className="btn-secondary flex items-center justify-center gap-2 w-full sm:w-auto">
            <Download size={16} /> <span className="hidden sm:inline">Export </span>predictions.xlsx
          </button>
          <button onClick={() => handleExportBatch("csv")} className="btn-secondary flex items-center justify-center gap-2 w-full sm:w-auto">
            <Download size={16} /> <span className="hidden sm:inline">Export </span>predictions.csv
          </button>
        </div>
      </div>

      {/* Confidence tiers */}
      {metrics && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="card text-center space-y-1 border-l-4 border-green-500">
            <div className="text-2xl font-bold text-green-600">{metrics.high_confidence}</div>
            <div className="text-xs text-gray-500">High Confidence ≥90%</div>
          </div>
          <div className="card text-center space-y-1 border-l-4 border-yellow-400">
            <div className="text-2xl font-bold text-yellow-600">{metrics.medium_confidence}</div>
            <div className="text-xs text-gray-500">Medium Confidence 70–89%</div>
          </div>
          <div className="card text-center space-y-1 border-l-4 border-red-500">
            <div className="text-2xl font-bold text-red-600">{metrics.low_confidence}</div>
            <div className="text-xs text-gray-500">Low Confidence &lt;70%</div>
          </div>
        </div>
      )}

      {/* Accuracy Scorer */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-700 flex items-center gap-2">
              <Target size={16} className="text-blue-600" /> Accuracy vs Ground Truth
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">Compares your predictions against output_results.xlsx field by field</p>
          </div>
          <button
            onClick={loadScore}
            disabled={scoreLoading}
            className="btn-secondary text-sm py-2 flex items-center gap-2"
          >
            {scoreLoading ? (
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            ) : <RefreshCw size={14} />}
            {score ? "Refresh Score" : "Run Accuracy Check"}
          </button>
        </div>

        {score && (
          <div className="space-y-4">
            {/* Overall score */}
            <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 bg-gray-50 rounded-xl p-4">
              <div className="text-center shrink-0">
                <div className={`text-4xl font-bold ${score.overall_score >= 80 ? "text-green-600" : score.overall_score >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                  {score.overall_score}%
                </div>
                <div className="text-xs text-gray-500">Overall Score</div>
              </div>
              <div className="flex-1 w-full h-4 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${score.overall_score}%`,
                    backgroundColor: score.overall_score >= 80 ? "#16a34a" : score.overall_score >= 60 ? "#ca8a04" : "#dc2626"
                  }}
                />
              </div>
              <div className="text-center sm:text-right text-xs text-gray-500 shrink-0">
                <div>{score.matched} matched</div>
                <div>{score.unmatched} unmatched</div>
              </div>
            </div>

            {/* Per-field bar chart */}
            {Object.keys(score.field_scores).length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Score per field</p>
                <div className="space-y-1.5">
                  {Object.entries(score.field_scores)
                    .sort(([,a],[,b]) => b - a)
                    .map(([field, val]) => (
                      <div key={field} className="flex items-center gap-2 text-xs">
                        <span className="w-24 sm:w-36 shrink-0 text-gray-600 font-medium truncate">{field}</span>
                        <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${val}%`,
                              backgroundColor: val >= 80 ? "#16a34a" : val >= 60 ? "#ca8a04" : "#dc2626",
                            }}
                          />
                        </div>
                        <span className={`w-10 text-right font-bold ${val >= 80 ? "text-green-700" : val >= 60 ? "text-yellow-700" : "text-red-700"}`}>
                          {val}%
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Top mismatches */}
            {score.detail?.length > 0 && (
              <details className="text-xs">
                <summary className="cursor-pointer text-blue-600 font-medium py-1">Show per-product details ({score.detail.length})</summary>
                <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-gray-200">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2 text-gray-500">Brand / Predicted</th>
                        <th className="text-left px-3 py-2 text-gray-500">GT ITEM_NAME</th>
                        <th className="text-right px-3 py-2 text-gray-500">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {score.detail.filter(d => d.matched).map((d) => (
                        <tr key={d.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2 font-medium">{d.brand || "—"}</td>
                          <td className="px-3 py-2 text-gray-500 max-w-xs truncate">{d.gt_item_name || "—"}</td>
                          <td className={`px-3 py-2 text-right font-bold ${d.overall >= 80 ? "text-green-600" : d.overall >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                            {d.overall}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </div>
        )}

        {!score && !scoreLoading && (
          <p className="text-sm text-gray-400 text-center py-4">
            Run batch first, then click "Run Accuracy Check" to compare against the ground truth.
          </p>
        )}
      </div>
    </div>
  );
}

function KpiCard({ icon, label, value, color }) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    purple: "bg-purple-50 text-purple-600",
    orange: "bg-orange-50 text-orange-600",
  };
  return (
    <div className="card flex items-center gap-3">
      <div className={`p-2 sm:p-3 rounded-lg shrink-0 ${colors[color]}`}>{icon}</div>
      <div className="min-w-0">
        <div className="text-xl sm:text-2xl font-bold text-gray-900 leading-tight">{value}</div>
        <div className="text-xs text-gray-500 leading-tight">{label}</div>
      </div>
    </div>
  );
}
