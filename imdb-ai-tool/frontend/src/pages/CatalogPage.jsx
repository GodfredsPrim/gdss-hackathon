import { useEffect, useState } from "react";
import { getProducts, updateProduct, deleteProduct, exportCatalog, downloadBlob } from "../services/api";
import { Download, Trash2, Check, RefreshCw, Search, Database } from "lucide-react";
import ConfidenceBadge from "../components/ConfidenceBadge";

export default function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getProducts();
      setProducts(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const setStatus = async (id, status) => {
    await updateProduct(id, { status });
    setProducts((ps) => ps.map((p) => (p.id === id ? { ...p, status } : p)));
  };

  const remove = async (id) => {
    if (!confirm("Delete this record?")) return;
    await deleteProduct(id);
    setProducts((ps) => ps.filter((p) => p.id !== id));
  };

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const res = await exportCatalog(format);
      downloadBlob(res.data, `predictions.${format}`);
    } finally {
      setExporting(false);
    }
  };

  const filtered = products.filter((p) =>
    [p.item_name, p.brand, p.barcode, p.manufacturer].some((v) =>
      v?.toLowerCase().includes(search.toLowerCase())
    )
  );

  const statusClass = (s) =>
    s === "approved" ? "badge-green" : s === "rejected" ? "badge-red" : "badge-yellow";

  const th = {
    padding: "10px 14px",
    fontSize: "0.68rem", fontWeight: 700, color: "#475569",
    textTransform: "uppercase", letterSpacing: "0.06em",
    textAlign: "left", whiteSpace: "nowrap",
    background: "rgba(255,255,255,0.03)",
    borderBottom: "1px solid rgba(255,255,255,0.07)",
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: "1.5rem" }}>
        <div>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "#f1f5f9", marginBottom: 2 }}>Product Catalog</h2>
          <p style={{ fontSize: "0.82rem", color: "#475569" }}>{products.length} records total</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={load} className="btn-secondary" style={{ gap: 6, fontSize: "0.82rem" }}>
            <RefreshCw size={13} /> Refresh
          </button>
          <button onClick={() => handleExport("csv")} disabled={exporting} className="btn-secondary" style={{ gap: 6, fontSize: "0.82rem" }}>
            <Download size={13} /> CSV
          </button>
          <button onClick={() => handleExport("xlsx")} disabled={exporting} className="btn-primary" style={{ gap: 6, fontSize: "0.82rem" }}>
            <Download size={13} /> Export Excel
          </button>
        </div>
      </div>

      {/* Search */}
      <div style={{ position: "relative", marginBottom: "1.25rem" }}>
        <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#334155" }} />
        <input
          type="text"
          placeholder="Search by name, brand, barcode…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field"
          style={{ paddingLeft: 36 }}
        />
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: "4rem 0", color: "#334155" }}>
          <Database size={32} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
          <p>Loading catalog…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 0", color: "#334155" }}>
          <Database size={32} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
          <p>{products.length === 0 ? "No products yet — upload an image to get started." : "No results found."}</p>
        </div>
      ) : (
        <div
          style={{
            borderRadius: 14, overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.07)",
            background: "rgba(255,255,255,0.02)",
          }}
        >
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.83rem" }}>
              <thead>
                <tr>
                  {["Item Name", "Brand", "Barcode", "Weight", "Country", "Confidence", "Status", "Actions"].map((h) => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, idx) => (
                  <tr
                    key={p.id}
                    style={{
                      borderBottom: "1px solid rgba(255,255,255,0.04)",
                      background: idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.015)",
                      transition: "background 0.15s",
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
                    onMouseLeave={e => { e.currentTarget.style.background = idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.015)"; }}
                  >
                    <td style={{ padding: "11px 14px", maxWidth: 220 }}>
                      <div style={{ fontWeight: 600, color: "#e2e8f0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {p.item_name || "—"}
                      </div>
                      <div style={{ fontSize: "0.72rem", color: "#334155", marginTop: 1 }}>{p.manufacturer || ""}</div>
                    </td>
                    <td style={{ padding: "11px 14px", whiteSpace: "nowrap", color: "#94a3b8" }}>{p.brand || "—"}</td>
                    <td style={{ padding: "11px 14px", fontFamily: "monospace", fontSize: "0.75rem", whiteSpace: "nowrap", color: "#64748b" }}>{p.barcode || "—"}</td>
                    <td style={{ padding: "11px 14px", whiteSpace: "nowrap", color: "#94a3b8" }}>{p.weight || "—"}</td>
                    <td style={{ padding: "11px 14px", whiteSpace: "nowrap", color: "#94a3b8" }}>{p.country || "—"}</td>
                    <td style={{ padding: "11px 14px" }}>
                      <ConfidenceBadge score={p.confidence_score} />
                    </td>
                    <td style={{ padding: "11px 14px" }}>
                      <span className={statusClass(p.status)}>{p.status}</span>
                    </td>
                    <td style={{ padding: "11px 14px" }}>
                      <div style={{ display: "flex", gap: 4 }}>
                        {p.status !== "approved" && (
                          <button
                            onClick={() => setStatus(p.id, "approved")}
                            title="Approve"
                            style={{
                              padding: "5px 7px", borderRadius: 7, border: "none", cursor: "pointer",
                              background: "rgba(16,185,129,0.12)", color: "#34d399",
                              transition: "all 0.15s", display: "flex",
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = "rgba(16,185,129,0.25)"; }}
                            onMouseLeave={e => { e.currentTarget.style.background = "rgba(16,185,129,0.12)"; }}
                          >
                            <Check size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => remove(p.id)}
                          title="Delete"
                          style={{
                            padding: "5px 7px", borderRadius: 7, border: "none", cursor: "pointer",
                            background: "rgba(244,63,94,0.1)", color: "#fb7185",
                            transition: "all 0.15s", display: "flex",
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(244,63,94,0.22)"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(244,63,94,0.1)"; }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
