import { useState } from "react";
import { Upload, Database, LayoutDashboard, ChevronRight } from "lucide-react";
import UploadPage from "./pages/UploadPage";
import ExtractionPage from "./pages/ExtractionPage";
import ReviewPage from "./pages/ReviewPage";
import CatalogPage from "./pages/CatalogPage";
import DashboardPage from "./pages/DashboardPage";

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
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="bg-blue-600 text-white rounded-lg p-1.5 shrink-0">
              <Database size={18} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-gray-900 text-sm sm:text-lg leading-tight block truncate">
                <span className="hidden sm:inline">IMDB AI Auto-Fill Pro</span>
                <span className="sm:hidden">IMDB AI</span>
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-semibold bg-blue-100 text-blue-800">GDSS 2026</span>
            </div>
          </div>
          <nav className="flex gap-0.5 sm:gap-1 shrink-0">
            {NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => { setTab(id); if (id === "upload") resetFlow(); }}
                className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  tab === id ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Icon size={15} />
                <span className="hidden xs:inline sm:inline">{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-5 sm:py-8 pb-16">
        {tab === "upload" && (
          <>
            <div className="flex items-center gap-1.5 text-sm text-gray-400 mb-6">
              {["Upload", "Extraction", "Review"].map((s, i) => (
                <span key={s} className="flex items-center gap-1.5">
                  <span className={i <= stepIndex ? "text-blue-600 font-semibold" : ""}>{s}</span>
                  {i < 2 && <ChevronRight size={14} />}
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
    </div>
  );
}
