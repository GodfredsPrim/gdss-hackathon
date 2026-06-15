import { useState } from "react";
import { Upload, Database, LayoutDashboard, ChevronRight, Zap } from "lucide-react";
import UploadPage from "./pages/UploadPage";
import ExtractionPage from "./pages/ExtractionPage";
import ReviewPage from "./pages/ReviewPage";
import CatalogPage from "./pages/CatalogPage";
import DashboardPage from "./pages/DashboardPage";
import AIChatAssistant from "./components/AIChatAssistant";

const NAV = [
  { id: "upload", label: "Upload", icon: Upload },
  { id: "catalog", label: "Catalog", icon: Database },
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
];

const STEPS = ["upload", "extraction", "review"];

export default function App() {
  const [tab, setTab] = useState("upload");
  const [step, setStep] = useState("upload");
  const [extractResult, setExtractResult] = useState(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [extraction, setExtraction] = useState(null);

  const handleExtracted = (result, files) => {
    setExtractResult(result);
    setUploadedFiles(files);
    setStep("extraction");
  };

  const handleNextToReview = (extr) => {
    setExtraction(extr);
    setStep("review");
  };

  const handleSaved = () => {
    setTab("catalog");
    resetFlow();
  };

  const resetFlow = () => {
    setStep("upload");
    setExtractResult(null);
    setUploadedFiles([]);
    setExtraction(null);
  };

  const stepIndex = STEPS.indexOf(step);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* ── Header ── */}
      <header
        style={{
          position: "sticky", top: 0, zIndex: 40,
          background: "rgba(7,11,26,0.85)",
          borderBottom: "1px solid var(--border)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
        }}
      >
        <div
          style={{
            maxWidth: "1200px", margin: "0 auto",
            padding: "0 1rem", height: "60px",
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}
        >
          {/* Logo */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ position: "relative" }}>
              <div
                style={{
                  width: 34, height: 34, borderRadius: 9,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                  boxShadow: "0 0 18px rgba(99,102,241,0.55)",
                }}
              >
                <Zap size={17} color="#fff" />
              </div>
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#f1f5f9", lineHeight: 1.2 }}>
                <span className="hidden-xs">IMDB AI Auto-Fill Pro</span>
                <span className="show-xs" style={{ display: "none" }}>IMDB AI</span>
              </div>
              <span
                style={{
                  fontSize: "0.62rem", fontWeight: 700, letterSpacing: "0.04em",
                  padding: "1px 7px", borderRadius: 99,
                  background: "rgba(99,102,241,0.18)", color: "#a5b4fc",
                  border: "1px solid rgba(99,102,241,0.3)",
                }}
              >
                GDSS 2026
              </span>
            </div>
          </div>

          {/* Nav */}
          <nav style={{ display: "flex", gap: 4 }}>
            {NAV.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  onClick={() => { setTab(id); if (id === "upload") resetFlow(); }}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    padding: "6px 14px", borderRadius: "10px",
                    fontSize: "0.82rem", fontWeight: 600,
                    transition: "all 0.18s",
                    cursor: "pointer", border: "none",
                    background: active ? "rgba(99,102,241,0.22)" : "transparent",
                    color: active ? "#a5b4fc" : "#94a3b8",
                    boxShadow: active ? "inset 0 0 0 1px rgba(99,102,241,0.35)" : "none",
                  }}
                  onMouseEnter={e => { if (!active) { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; e.currentTarget.style.color = "#e2e8f0"; } }}
                  onMouseLeave={e => { if (!active) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; } }}
                >
                  <Icon size={15} />
                  <span className="nav-label">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* ── Main ── */}
      <main style={{ maxWidth: "1200px", margin: "0 auto", padding: "1.5rem 0.75rem 6rem" }}>
        {tab === "upload" && (
          <>
            {/* Step breadcrumb */}
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: "1.5rem", flexWrap: "wrap" }}>
              {["Upload", "Extraction", "Review"].map((s, i) => (
                <span key={s} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <span
                      style={{
                        width: 22, height: 22, borderRadius: "50%",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: "0.65rem", fontWeight: 700, flexShrink: 0,
                        background: i < stepIndex ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                          : i === stepIndex ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                          : "rgba(255,255,255,0.07)",
                        color: i <= stepIndex ? "#fff" : "#475569",
                        border: i <= stepIndex ? "none" : "1px solid rgba(255,255,255,0.1)",
                        boxShadow: i === stepIndex ? "0 0 10px rgba(99,102,241,0.5)" : "none",
                      }}
                    >
                      {i < stepIndex ? "✓" : i + 1}
                    </span>
                    <span
                      className="step-label"
                      style={{
                        fontSize: "0.8rem", fontWeight: i <= stepIndex ? 600 : 400,
                        color: i <= stepIndex ? "#a5b4fc" : "#334155",
                      }}
                    >
                      {s}
                    </span>
                  </span>
                  {i < 2 && <ChevronRight size={14} color="#1e293b" />}
                </span>
              ))}
            </div>

            {step === "upload" && <UploadPage onResult={handleExtracted} />}
            {step === "extraction" && (
              <ExtractionPage
                result={extractResult}
                files={uploadedFiles}
                onNext={handleNextToReview}
                onReset={resetFlow}
              />
            )}
            {step === "review" && (
              <ReviewPage
                extraction={extraction}
                onSaved={handleSaved}
                onReset={resetFlow}
              />
            )}
          </>
        )}
        {tab === "catalog" && <CatalogPage />}
        {tab === "dashboard" && <DashboardPage />}
      </main>

      {/* ── AI Chat ── */}
      <AIChatAssistant currentTab={tab} />
    </div>
  );
}
