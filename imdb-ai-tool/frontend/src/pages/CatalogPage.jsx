import { useEffect, useState } from "react";
import { getProducts, updateProduct, deleteProduct, exportCatalog, downloadBlob } from "../services/api";
import { Download, Trash2, Check, RefreshCw, Search } from "lucide-react";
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

  const statusColor = (s) =>
    s === "approved" ? "badge-green" : s === "rejected" ? "badge-red" : "badge-yellow";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Product Catalog</h2>
          <p className="text-sm text-gray-500">{products.length} records total</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={load}
            className="btn-secondary flex items-center gap-2 text-sm py-2"
          >
            <RefreshCw size={14} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={() => handleExport("csv")}
            disabled={exporting}
            className="btn-secondary flex items-center gap-2 text-sm py-2"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Export </span>CSV
          </button>
          <button
            onClick={() => handleExport("xlsx")}
            disabled={exporting}
            className="btn-primary flex items-center gap-2 text-sm py-2"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Export </span>Excel
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search by name, brand, barcode…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field pl-9"
        />
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Loading catalog…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          {products.length === 0 ? "No products yet — upload an image to get started." : "No results found."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {["Item Name", "Brand", "Barcode", "Weight", "Country", "Confidence", "Status", "Actions"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 max-w-xs">
                    <div className="font-medium text-gray-900 truncate">{p.item_name || "—"}</div>
                    <div className="text-xs text-gray-400">{p.manufacturer || ""}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{p.brand || "—"}</td>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{p.barcode || "—"}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{p.weight || "—"}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{p.country || "—"}</td>
                  <td className="px-4 py-3">
                    <ConfidenceBadge score={p.confidence_score} />
                  </td>
                  <td className="px-4 py-3">
                    <span className={statusColor(p.status)}>{p.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {p.status !== "approved" && (
                        <button
                          onClick={() => setStatus(p.id, "approved")}
                          title="Approve"
                          className="p-2 rounded text-green-600 hover:bg-green-50"
                        >
                          <Check size={15} />
                        </button>
                      )}
                      <button
                        onClick={() => remove(p.id)}
                        title="Delete"
                        className="p-2 rounded text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
