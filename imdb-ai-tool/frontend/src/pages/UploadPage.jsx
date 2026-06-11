import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, Image, Layers, X, ArrowRight, Camera } from "lucide-react";
import { extractSingle, extractMulti } from "../services/api";
import CameraCapture from "../components/CameraCapture";

const MODES = [
  { id: "single", label: "Single Image", icon: Image },
  { id: "multi", label: "Multi-Image", icon: Layers },
  { id: "camera", label: "Camera", icon: Camera },
];

export default function UploadPage({ onResult }) {
  const [mode, setMode] = useState("single");
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showCamera, setShowCamera] = useState(false);

  const onDrop = useCallback((accepted) => {
    if (mode === "single") {
      setFiles(accepted.slice(0, 1));
    } else {
      setFiles((prev) => [...prev, ...accepted].slice(0, 6));
    }
    setError(null);
  }, [mode]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
    multiple: mode === "multi",
    disabled: mode === "camera",
  });

  const switchMode = (m) => {
    setMode(m);
    setFiles([]);
    setError(null);
    if (m === "camera") setShowCamera(true);
  };

  const handleCameraCapture = (file) => {
    setFiles((prev) => [...prev, file].slice(0, 6));
    // camera stays open for more captures; user closes manually
  };

  const removeFile = (idx) => setFiles((f) => f.filter((_, i) => i !== idx));

  const handleExtract = async () => {
    if (!files.length) return;
    setLoading(true);
    setError(null);
    try {
      let res;
      if (mode === "multi" && files.length > 1) {
        res = await extractMulti(files);
      } else {
        res = await extractSingle(files[0]);
      }
      onResult(res.data, files);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || "Extraction failed. Check backend is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {showCamera && (
        <CameraCapture
          onCapture={handleCameraCapture}
          onClose={() => { setShowCamera(false); if (files.length === 0) setMode("single"); }}
          captureCount={files.length}
          maxCaptures={6}
        />
      )}

      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">IMDB AI Auto-Fill Pro</h1>
        <p className="text-sm sm:text-base text-gray-500">Upload or photograph a product → AI fills all 13 IMDB fields instantly</p>
      </div>

      {/* Mode tabs */}
      <div className="flex rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        {MODES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => switchMode(id)}
            className={`flex-1 flex items-center justify-center gap-1 sm:gap-2 py-3 text-xs sm:text-sm font-medium transition-colors ${
              mode === id ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            <Icon size={15} />
            <span className="hidden xs:inline sm:inline">{label}</span>
            <span className="xs:hidden sm:hidden">{label.split(" ")[0]}</span>
          </button>
        ))}
      </div>

      {/* Camera mode controls */}
      {mode === "camera" && (
        <div className="space-y-3">
          <button
            onClick={() => setShowCamera(true)}
            className="btn-primary w-full flex items-center justify-center gap-2 py-4 text-base"
          >
            <Camera size={20} /> Open Camera
          </button>
          {files.length > 0 && (
            <p className="text-center text-sm text-gray-500">
              {files.length} photo{files.length > 1 ? "s" : ""} captured — extract when ready or open camera for more
            </p>
          )}
        </div>
      )}

      {/* Dropzone — shown for single/multi modes */}
      {mode !== "camera" && (
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-xl p-6 sm:p-10 text-center cursor-pointer transition-colors ${
            isDragActive ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
          }`}
        >
          <input {...getInputProps()} />
          <Upload size={32} className="mx-auto mb-3 text-gray-400 sm:w-10 sm:h-10" />
          {isDragActive ? (
            <p className="text-blue-600 font-medium">Drop here…</p>
          ) : (
            <>
              <p className="font-medium text-gray-700">
                {mode === "multi" ? "Drop up to 6 images of the same product" : "Drop a product image here"}
              </p>
              <p className="text-sm text-gray-400 mt-1">or click to browse · JPG, PNG, WEBP</p>
            </>
          )}
        </div>
      )}

      {/* Multi-mode: also offer camera button */}
      {mode === "multi" && (
        <button
          onClick={() => setShowCamera(true)}
          className="btn-secondary w-full flex items-center justify-center gap-2 text-sm py-2"
        >
          <Camera size={15} /> Add photo from camera
        </button>
      )}

      {/* Previews */}
      {files.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {files.map((f, i) => (
            <div key={i} className="relative rounded-xl overflow-hidden border border-gray-200 aspect-square bg-gray-100 shadow-sm">
              <img src={URL.createObjectURL(f)} alt="" className="w-full h-full object-cover" />
              <button
                onClick={() => removeFile(i)}
                className="absolute top-1 right-1 bg-white/90 rounded-full p-0.5 shadow text-gray-600 hover:text-red-600"
              >
                <X size={14} />
              </button>
              <span className="absolute bottom-0 left-0 right-0 text-center text-[10px] bg-black/60 text-white py-0.5">
                {i === 0 ? "Front" : `View ${i + 1}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm">{error}</div>
      )}

      <button
        onClick={handleExtract}
        disabled={!files.length || loading}
        className="btn-primary w-full flex items-center justify-center gap-2 text-base py-3 rounded-xl"
      >
        {loading ? (
          <>
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Extracting with Gemini AI…
          </>
        ) : (
          <>
            Extract All 13 IMDB Fields <ArrowRight size={18} />
          </>
        )}
      </button>
    </div>
  );
}
