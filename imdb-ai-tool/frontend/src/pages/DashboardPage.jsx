import { useEffect, useState } from "react";
import { getMetrics, startBatch, getBatchStatus, exportBatch, downloadBlob, getScore } from "../services/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { Database, Clock, TrendingUp, CheckCircle, Play, Download, RefreshCw, Target, Zap } from "lucide-react";

const PIE_COLORS = { approved: "#10b981", pending: "#f59e0b", rejected: "#f43f5e" };

const DARK_TOOLTIP = {
  contentStyle: {
    background: "rgba(10,13,28,0.95)",
    border: "1px solid rgba(99,102,241,0.3)",
    borderRadius: 10,
    color: "#e2e8f0",
    fontSize: "0.78rem",
    backdropFilter: "blur(12px)",
  },
  labelStyle: { color: "#94a3b8" },
};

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
      if (res.data.running) setTimeout(pollBatch, 3000);
      else { setBatchRunning(false); loadMetrics(); }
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
    <div>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "#f1f5f9" }}>Dashboard</h2>
        <button onClick={loadMetrics} className="btn-secondary" style={{ gap: 6, fontSize: "0.82rem" }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* KPI cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12, marginBottom: "1.5rem" }}>
        <KpiCard icon={<Database size={19} />} label="Total Records" value={metrics?.total_records ?? "—"} color="#6366f1" glow="rgba(99,102,241,0.3)" />
        <KpiCard icon={<CheckCircle size={19} />} label="Approved" value={metrics?.approved ?? "—"} color="#10b981" glow="rgba(16,185,129,0.3)" />
        <KpiCard icon={<TrendingUp size={19} />} label="Avg Confidence" value={metrics ? `${metrics.avg_confidence}%` : "—"} color="#8b5cf6" glow="rgba(139,92,246,0.3)" />
        <KpiCard icon={<Clock size={19} />} label="Time Saved" value={metrics ? `${metrics.time_saved_minutes} min` : "—"} color="#f59e0b" glow="rgba(245,158,11,0.3)" />
      </div>

      {/* Charts */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.25rem", marginBottom: "1.5rem" }}>
        <div className="card">
          <p style={{ fontSize: "0.8rem", fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>Confidence Distribution</p>
          {metrics?.confidence_distribution?.length ? (
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={metrics.confidence_distribution}>
                <XAxis dataKey="range" tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip {...DARK_TOOLTIP} />
                <Bar dataKey="count" fill="url(#barGrad)" radius={[5, 5, 0, 0]} />
                <defs>
                  <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 190, display: "flex", alignItems: "center", justifyContent: "center", color: "#1e293b", fontSize: "0.82rem" }}>
              No data yet
            </div>
          )}
        </div>

        <div className="card">
          <p style={{ fontSize: "0.8rem", fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>Status Breakdown</p>
          {pieData.length ? (
            <ResponsiveContainer width="100%" height={190}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={68} innerRadius={30}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={PIE_COLORS[entry.name.toLowerCase()] || "#6366f1"} />
                  ))}
                </Pie>
                <Legend
                  formatter={(val) => <span style={{ fontSize: "0.75rem", color: "#64748b" }}>{val}</span>}
                />
                <Tooltip {...DARK_TOOLTIP} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 190, display: "flex", alignItems: "center", justifyContent: "center", color: "#1e293b", fontSize: "0.82rem" }}>
              No data yet
            </div>
          )}
        </div>
      </div>

      {/* Confidence tiers */}
      {metrics && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: "1.5rem" }}>
          <TierCard value={metrics.high_confidence} label="High Confidence ≥90%" color="#10b981" glow="rgba(16,185,129,0.2)" />
          <TierCard value={metrics.medium_confidence} label="Medium 70–89%" color="#f59e0b" glow="rgba(245,158,11,0.2)" />
          <TierCard value={metrics.low_confidence} label="Low Confidence <70%" color="#f43f5e" glow="rgba(244,63,94,0.2)" />
        </div>
      )}

      {/* Batch processing */}
      <div className="card" style={{ marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Zap size={16} color="#6366f1" />
          <p style={{ fontWeight: 700, color: "#e2e8f0", fontSize: "0.9rem" }}>Batch Processing — All 45 Products</p>
        </div>
        <p style={{ fontSize: "0.82rem", color: "#475569", marginBottom: "1rem" }}>
          Process the full <code style={{ background: "rgba(255,255,255,0.07)", padding: "1px 6px", borderRadius: 5, fontSize: "0.75rem" }}>product images/</code> folder — groups by product prefix, aggregates across views, saves all to catalog.
        </p>

        {batchStatus && (
          <div
            style={{
              background: "rgba(255,255,255,0.04)", borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.07)",
              padding: "14px", marginBottom: "1rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "#64748b", marginBottom: 8 }}>
              <span>Progress</span>
              <span style={{ color: "#94a3b8", fontWeight: 600 }}>{batchStatus.progress} / {batchStatus.total}</span>
            </div>
            <div style={{ height: 6, background: "rgba(255,255,255,0.07)", borderRadius: 6, overflow: "hidden" }}>
              <div
                style={{
                  height: "100%", borderRadius: 6, transition: "width 0.4s ease",
                  background: "linear-gradient(90deg, #6366f1, #8b5cf6)",
                  boxShadow: "0 0 10px rgba(99,102,241,0.5)",
                  width: batchStatus.total > 0 ? `${(batchStatus.progress / batchStatus.total) * 100}%` : "0%",
                }}
              />
            </div>
            {batchStatus.running && (
              <p className="animate-pulse" style={{ fontSize: "0.78rem", color: "#818cf8", marginTop: 8 }}>Running…</p>
            )}
            {!batchStatus.running && batchStatus.progress > 0 && (
              <p style={{ fontSize: "0.78rem", color: "#34d399", marginTop: 8, fontWeight: 600 }}>
                Completed: {batchStatus.results?.filter((r) => r.status === "success").length || 0} products extracted
              </p>
            )}
            {batchStatus.error && (
              <p style={{ fontSize: "0.78rem", color: "#fb7185", marginTop: 8 }}>{batchStatus.error}</p>
            )}
          </div>
        )}

        {batchMsg && (
          <div
            style={{
              background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)",
              borderRadius: 8, padding: "8px 12px", color: "#a5b4fc",
              fontSize: "0.8rem", marginBottom: "1rem",
            }}
          >
            {batchMsg}
          </div>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button
            onClick={handleStartBatch}
            disabled={batchRunning}
            className="btn-primary"
            style={{ gap: 7 }}
          >
            {batchRunning ? (
              <>
                <svg className="animate-spin" style={{ width: 15, height: 15 }} viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity="0.25" />
                  <path fill="currentColor" opacity="0.75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Running…
              </>
            ) : (
              <><Play size={15} /> Run Batch (45 Products)</>
            )}
          </button>
          <button onClick={() => handleExportBatch("xlsx")} className="btn-secondary" style={{ gap: 7 }}>
            <Download size={15} /> predictions.xlsx
          </button>
          <button onClick={() => handleExportBatch("csv")} className="btn-secondary" style={{ gap: 7 }}>
            <Download size={15} /> predictions.csv
          </button>
        </div>
      </div>

      {/* Accuracy Scorer */}
      <div className="card">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
              <Target size={15} color="#6366f1" />
              <p style={{ fontWeight: 700, color: "#e2e8f0", fontSize: "0.9rem" }}>Accuracy vs Ground Truth</p>
            </div>
            <p style={{ fontSize: "0.72rem", color: "#334155" }}>
              Compares predictions against output_results.xlsx field by field
            </p>
          </div>
          <button
            onClick={loadScore}
            disabled={scoreLoading}
            className="btn-secondary"
            style={{ gap: 6, fontSize: "0.8rem" }}
          >
            {scoreLoading ? (
              <svg className="animate-spin" style={{ width: 13, height: 13 }} viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity="0.25" />
                <path fill="currentColor" opacity="0.75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : <RefreshCw size={13} />}
            {score ? "Refresh Score" : "Run Accuracy Check"}
          </button>
        </div>

        {score && (
          <div>
            {/* Overall */}
            <div
              style={{
                display: "flex", alignItems: "center", gap: 16,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 12, padding: "14px 18px", marginBottom: "1.25rem",
              }}
            >
              <div style={{ textAlign: "center", flexShrink: 0 }}>
                <div
                  style={{
                    fontSize: "2.2rem", fontWeight: 800,
                    color: score.overall_score >= 80 ? "#10b981" : score.overall_score >= 60 ? "#f59e0b" : "#f43f5e",
                    lineHeight: 1,
                  }}
                >
                  {score.overall_score}%
                </div>
                <div style={{ fontSize: "0.68rem", color: "#475569", marginTop: 2 }}>Overall Score</div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ height: 8, background: "rgba(255,255,255,0.07)", borderRadius: 6, overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%", borderRadius: 6, transition: "width 0.7s ease",
                      width: `${score.overall_score}%`,
                      background: score.overall_score >= 80
                        ? "linear-gradient(90deg, #059669, #10b981)"
                        : score.overall_score >= 60
                        ? "linear-gradient(90deg, #d97706, #f59e0b)"
                        : "linear-gradient(90deg, #dc2626, #f43f5e)",
                    }}
                  />
                </div>
              </div>
              <div style={{ textAlign: "right", fontSize: "0.72rem", color: "#475569", flexShrink: 0 }}>
                <div>{score.matched} matched</div>
                <div>{score.unmatched} unmatched</div>
              </div>
            </div>

            {/* Per-field */}
            {Object.keys(score.field_scores).length > 0 && (
              <div style={{ marginBottom: "1rem" }}>
                <p style={{ fontSize: "0.68rem", fontWeight: 700, color: "#334155", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
                  Score per field
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {Object.entries(score.field_scores)
                    .sort(([, a], [, b]) => b - a)
                    .map(([field, val]) => (
                      <div key={field} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "0.78rem" }}>
                        <span style={{ width: 120, flexShrink: 0, color: "#64748b", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {field}
                        </span>
                        <div style={{ flex: 1, height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 4, overflow: "hidden" }}>
                          <div
                            style={{
                              height: "100%", borderRadius: 4, transition: "width 0.5s",
                              width: `${val}%`,
                              background: val >= 80 ? "#10b981" : val >= 60 ? "#f59e0b" : "#f43f5e",
                            }}
                          />
                        </div>
                        <span
                          style={{
                            width: 38, textAlign: "right", fontWeight: 700,
                            color: val >= 80 ? "#34d399" : val >= 60 ? "#fbbf24" : "#fb7185",
                          }}
                        >
                          {val}%
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Details */}
            {score.detail?.length > 0 && (
              <details style={{ fontSize: "0.78rem" }}>
                <summary style={{ cursor: "pointer", color: "#818cf8", fontWeight: 600, padding: "4px 0" }}>
                  Show per-product details ({score.detail.length})
                </summary>
                <div
                  style={{
                    marginTop: 10, maxHeight: 220, overflowY: "auto",
                    borderRadius: 10, border: "1px solid rgba(255,255,255,0.07)",
                    background: "rgba(255,255,255,0.025)",
                  }}
                >
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.75rem" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                        <th style={{ padding: "8px 12px", textAlign: "left", color: "#475569", fontWeight: 600 }}>Brand / Predicted</th>
                        <th style={{ padding: "8px 12px", textAlign: "left", color: "#475569", fontWeight: 600 }}>GT ITEM_NAME</th>
                        <th style={{ padding: "8px 12px", textAlign: "right", color: "#475569", fontWeight: 600 }}>Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {score.detail.filter((d) => d.matched).map((d) => (
                        <tr key={d.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                          <td style={{ padding: "7px 12px", fontWeight: 600, color: "#94a3b8" }}>{d.brand || "—"}</td>
                          <td style={{ padding: "7px 12px", color: "#475569", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {d.gt_item_name || "—"}
                          </td>
                          <td
                            style={{
                              padding: "7px 12px", textAlign: "right", fontWeight: 700,
                              color: d.overall >= 80 ? "#34d399" : d.overall >= 60 ? "#fbbf24" : "#fb7185",
                            }}
                          >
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
          <p style={{ fontSize: "0.82rem", color: "#1e293b", textAlign: "center", padding: "1.5rem 0" }}>
            Run batch first, then click "Run Accuracy Check" to compare against ground truth.
          </p>
        )}
      </div>
    </div>
  );
}

function KpiCard({ icon, label, value, color, glow }) {
  return (
    <div
      className="card"
      style={{ display: "flex", alignItems: "center", gap: 14, boxShadow: `0 0 30px ${glow}` }}
    >
      <div
        style={{
          padding: 11, borderRadius: 11, flexShrink: 0,
          background: `${color}22`,
          border: `1px solid ${color}44`,
          color,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "#f1f5f9", lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: "0.72rem", color: "#475569", marginTop: 3 }}>{label}</div>
      </div>
    </div>
  );
}

function TierCard({ value, label, color, glow }) {
  return (
    <div
      className="card"
      style={{ textAlign: "center", borderLeft: `3px solid ${color}`, boxShadow: `0 0 20px ${glow}` }}
    >
      <div style={{ fontSize: "2rem", fontWeight: 800, color, lineHeight: 1, marginBottom: 4 }}>{value}</div>
      <div style={{ fontSize: "0.7rem", color: "#334155" }}>{label}</div>
    </div>
  );
}
