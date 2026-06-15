import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, Image, Layers, X, ArrowRight, Camera, Sparkles } from "lucide-react";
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

  const onDrop = useCallback(
    (accepted) => {
      if (mode === "single") setFiles(accepted.slice(0, 1));
      else setFiles((prev) => [...prev, ...accepted].slice(0, 6));
      setError(null);
    },
    [mode]
  );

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
  };

  const removeFile = (idx) => setFiles((f) => f.filter((_, i) => i !== idx));

  const handleExtract = async () => {
    if (!files.length) return;
    setLoading(true);
    setError(null);
    try {
      let res;
      if (mode === "multi" && files.length > 1) res = await extractMulti(files);
      else res = await extractSingle(files[0]);
      onResult(res.data, files);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || "Extraction failed. Check backend is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 600, margin: "0 auto" }}>
      {showCamera && (
        <CameraCapture
          onCapture={handleCameraCapture}
          onClose={() => { setShowCamera(false); if (files.length === 0) setMode("single"); }}
          captureCount={files.length}
          maxCaptures={6}
        />
      )}

      {/* Hero */}
      <div style={{ textAlign: "center", marginBottom: "2rem" }}>
        <div
          style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            padding: "5px 14px", borderRadius: 99, marginBottom: 16,
            background: "rgba(99,102,241,0.12)", color: "#a5b4fc",
            border: "1px solid rgba(99,102,241,0.25)", fontSize: "0.75rem", fontWeight: 600,
          }}
        >
          <Sparkles size={12} /> AI-Powered Extraction
        </div>
        <h1
          className="gradient-text"
          style={{ fontSize: "clamp(1.4rem, 5vw, 1.9rem)", fontWeight: 800, marginBottom: 8, lineHeight: 1.2 }}
        >
          IMDB AI Auto-Fill Pro
        </h1>
        <p style={{ color: "#64748b", fontSize: "0.9rem" }}>
          Upload a product image → AI fills all 13 IMDB fields in seconds
        </p>
      </div>

      {/* Mode tabs */}
      <div
        style={{
          display: "flex", borderRadius: 12, overflow: "hidden", marginBottom: "1.25rem",
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {MODES.map(({ id, label, icon: Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              onClick={() => switchMode(id)}
              style={{
                flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
                gap: 6, padding: "11px 8px",
                fontSize: "0.82rem", fontWeight: 600,
                border: "none", cursor: "pointer", transition: "all 0.18s",
                background: active ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "transparent",
                color: active ? "#fff" : "#64748b",
              }}
            >
              <Icon size={15} />
              {label}
            </button>
          );
        })}
      </div>

      {/* Camera mode open button */}
      {mode === "camera" && (
        <div style={{ marginBottom: "1.25rem" }}>
          <button
            onClick={() => setShowCamera(true)}
            className="btn-primary"
            style={{ width: "100%", justifyContent: "center", gap: 8, padding: "14px" }}
          >
            <Camera size={19} /> Open Camera
          </button>
          {files.length > 0 && (
            <p style={{ textAlign: "center", marginTop: 10, fontSize: "0.82rem", color: "#64748b" }}>
              {files.length} photo{files.length > 1 ? "s" : ""} captured — extract when ready
            </p>
          )}
        </div>
      )}

      {/* Dropzone */}
      {mode !== "camera" && (
        <div
          {...getRootProps()}
          style={{
            border: `2px dashed ${isDragActive ? "#6366f1" : "rgba(255,255,255,0.12)"}`,
            borderRadius: 14, padding: "2.5rem 1.5rem", textAlign: "center",
            cursor: "pointer", transition: "all 0.2s", marginBottom: "1.25rem",
            background: isDragActive ? "rgba(99,102,241,0.09)" : "rgba(255,255,255,0.025)",
          }}
        >
          <input {...getInputProps()} />
          <div
            style={{
              width: 48, height: 48, borderRadius: 12, margin: "0 auto 12px",
              display: "flex", alignItems: "center", justifyContent: "center",
              background: isDragActive ? "rgba(99,102,241,0.25)" : "rgba(255,255,255,0.07)",
              border: `1px solid ${isDragActive ? "rgba(99,102,241,0.4)" : "rgba(255,255,255,0.1)"}`,
            }}
          >
            <Upload size={22} color={isDragActive ? "#818cf8" : "#475569"} />
          </div>
          {isDragActive ? (
            <p style={{ color: "#818cf8", fontWeight: 600 }}>Drop here…</p>
          ) : (
            <>
              <p style={{ fontWeight: 600, color: "#94a3b8", marginBottom: 4 }}>
                {mode === "multi" ? "Drop up to 6 images of the same product" : "Drop a product image here"}
              </p>
              <p style={{ fontSize: "0.8rem", color: "#334155" }}>or click to browse · JPG, PNG, WEBP</p>
            </>
          )}
        </div>
      )}

      {/* Multi: camera shortcut */}
      {mode === "multi" && (
        <button
          onClick={() => setShowCamera(true)}
          className="btn-secondary"
          style={{ width: "100%", justifyContent: "center", gap: 7, marginBottom: "1.25rem", fontSize: "0.82rem" }}
        >
          <Camera size={14} /> Add photo from camera
        </button>
      )}

      {/* Previews */}
      {files.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 10, marginBottom: "1.25rem",
          }}
        >
          {files.map((f, i) => (
            <div
              key={i}
              style={{
                position: "relative", borderRadius: 12, overflow: "hidden",
                aspectRatio: "1", background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.09)",
              }}
            >
              <img
                src={URL.createObjectURL(f)}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
              <button
                onClick={() => removeFile(i)}
                style={{
                  position: "absolute", top: 5, right: 5,
                  background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)",
                  border: "none", borderRadius: "50%", padding: 4,
                  cursor: "pointer", color: "#f1f5f9", display: "flex",
                }}
              >
                <X size={13} />
              </button>
              <span
                style={{
                  position: "absolute", bottom: 0, left: 0, right: 0,
                  textAlign: "center", fontSize: "0.65rem",
                  background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)",
                  color: "#cbd5e1", padding: "3px 0",
                }}
              >
                {i === 0 ? "Front" : `View ${i + 1}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div
          style={{
            background: "rgba(244,63,94,0.1)", border: "1px solid rgba(244,63,94,0.25)",
            borderRadius: 10, padding: "12px 16px", color: "#fb7185",
            fontSize: "0.85rem", marginBottom: "1.25rem",
          }}
        >
          {error}
        </div>
      )}

      <button
        onClick={handleExtract}
        disabled={!files.length || loading}
        className="btn-primary"
        style={{ width: "100%", justifyContent: "center", gap: 8, padding: "14px", fontSize: "0.95rem" }}
      >
        {loading ? (
          <>
            <svg className="animate-spin" style={{ width: 18, height: 18 }} viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path opacity="0.75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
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
