import { useRef, useState, useEffect, useCallback } from "react";
import { Camera, SwitchCamera, X, ZoomIn } from "lucide-react";

export default function CameraCapture({ onCapture, onClose, captureCount = 0, maxCaptures = 6 }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [facingMode, setFacingMode] = useState("environment"); // rear camera first
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [flash, setFlash] = useState(false);

  const startCamera = useCallback(async (mode) => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }
    setReady(false);
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => setReady(true);
      }
    } catch (e) {
      setError("Camera access denied or not available. " + e.message);
    }
  }, []);

  useEffect(() => {
    startCamera(facingMode);
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [facingMode, startCamera]);

  const capture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);

    // flash effect
    setFlash(true);
    setTimeout(() => setFlash(false), 200);

    canvas.toBlob((blob) => {
      const file = new File([blob], `capture_${Date.now()}.jpg`, { type: "image/jpeg" });
      onCapture(file);
    }, "image/jpeg", 0.92);
  };

  const flipCamera = () => {
    setFacingMode((m) => (m === "environment" ? "user" : "environment"));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Flash overlay */}
      {flash && <div className="absolute inset-0 bg-white z-10 pointer-events-none" />}

      {/* Video */}
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />

        {/* Viewfinder overlay */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-64 h-64 sm:w-72 sm:h-72 border-2 border-white/60 rounded-2xl relative">
            {/* Corner accents */}
            {[["top-0 left-0", "border-t-4 border-l-4 rounded-tl-xl"],
              ["top-0 right-0", "border-t-4 border-r-4 rounded-tr-xl"],
              ["bottom-0 left-0", "border-b-4 border-l-4 rounded-bl-xl"],
              ["bottom-0 right-0", "border-b-4 border-r-4 rounded-br-xl"],
            ].map(([pos, cls]) => (
              <div key={pos} className={`absolute w-8 h-8 border-white ${pos} ${cls}`} />
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-6">
            <div className="bg-red-900 text-red-100 rounded-xl p-5 text-center text-sm max-w-xs">
              <p className="font-semibold mb-2">Camera Error</p>
              <p>{error}</p>
            </div>
          </div>
        )}

        {/* Loading */}
        {!ready && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <div className="text-white text-sm animate-pulse">Starting camera…</div>
          </div>
        )}

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 bg-black/50 rounded-full p-2 text-white hover:bg-black/80"
        >
          <X size={22} />
        </button>

        {/* Hint + capture count */}
        <div className="absolute top-4 left-0 right-0 flex justify-center gap-2">
          <span className="bg-black/50 text-white text-xs px-3 py-1 rounded-full">
            Centre the product label in the frame
          </span>
          {captureCount > 0 && (
            <span className="bg-blue-600/80 text-white text-xs px-3 py-1 rounded-full font-semibold">
              {captureCount}/{maxCaptures} captured
            </span>
          )}
        </div>
      </div>

      {/* Controls bar */}
      <div className="bg-black py-5 sm:py-6 flex items-center justify-around px-6 sm:px-10">
        <button
          onClick={flipCamera}
          className="text-white flex flex-col items-center gap-1 opacity-80 hover:opacity-100"
        >
          <SwitchCamera size={26} />
          <span className="text-xs">Flip</span>
        </button>

        {/* Shutter */}
        <button
          onClick={capture}
          disabled={!ready || captureCount >= maxCaptures}
          className="w-18 h-18 rounded-full border-4 border-white bg-white/20 hover:bg-white/30 disabled:opacity-30 flex items-center justify-center transition-all active:scale-90"
          style={{ width: 72, height: 72 }}
        >
          <div className="w-14 h-14 rounded-full bg-white" />
        </button>

        {/* Done button */}
        <button
          onClick={onClose}
          disabled={captureCount === 0}
          className="text-white flex flex-col items-center gap-1 disabled:opacity-30 hover:opacity-100"
        >
          <div className="w-11 h-11 rounded-full border-2 border-white flex items-center justify-center">
            <X size={18} />
          </div>
          <span className="text-xs">{captureCount > 0 ? `Done (${captureCount})` : "Cancel"}</span>
        </button>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
