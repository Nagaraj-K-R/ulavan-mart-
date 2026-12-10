"use client";

import { useState, useRef, useEffect } from "react";
import { uploadDocument } from "@/services/onboardingApi";

export default function DocumentUploader({
  documentType,
  title,
  description,
  required = false,
  uploadedDoc,
  onUploadSuccess,
  onRemove,
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState("");
  const [capturedFile, setCapturedFile] = useState(null);
  const fileInputRef = useRef(null);
  const cameraCaptureInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopCameraStream();
  }, []);

  // Allowed file extensions and max size (5 MB)
  const allowedExtensions = ["pdf", "jpg", "jpeg", "png"];
  const maxSizeBytes = 5 * 1024 * 1024; // 5MB

  const formatFileSize = (bytes) => {
    if (!bytes) return "0 KB";
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const processUploadFile = async (file) => {
    if (!file) return;

    setError("");

    // Validate extension
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!allowedExtensions.includes(ext)) {
      setError(`Invalid format (.${ext}). Only PDF, JPG, JPEG, and PNG are allowed.`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Validate size
    if (file.size > maxSizeBytes) {
      setError(`File size (${formatFileSize(file.size)}) exceeds 5 MB limit.`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Begin upload simulation & API dispatch
    setIsUploading(true);
    setUploadProgress(20);

    const progressTimer = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressTimer);
          return 90;
        }
        return prev + 25;
      });
    }, 150);

    try {
      const result = await uploadDocument(file, documentType);
      clearInterval(progressTimer);
      setUploadProgress(100);

      let previewUrl = result.data?.url || "";
      if (!previewUrl && typeof window !== "undefined" && file) {
        try {
          previewUrl = URL.createObjectURL(file);
        } catch {
          // ignore
        }
      }

      setTimeout(() => {
        setIsUploading(false);
        setUploadProgress(0);
        onUploadSuccess({
          documentId: result.documentId || `doc_${Date.now()}`,
          documentType,
          fileName: file.name,
          fileSize: file.size,
          url: previewUrl,
        });
      }, 300);
    } catch (err) {
      clearInterval(progressTimer);
      setIsUploading(false);
      setUploadProgress(0);
      setError(err.message || "Failed to upload document. Please try again.");
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processUploadFile(file);
  };

  const openCamera = async (e) => {
    if (e) e.stopPropagation();
    setError("");
    setCapturedUrl("");
    setCapturedFile(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      cameraCaptureInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      cameraCaptureInputRef.current?.click();
    }
  };

  const closeCamera = () => {
    stopCameraStream();
    if (capturedUrl) {
      try { URL.revokeObjectURL(capturedUrl); } catch {}
    }
    setCapturedUrl("");
    setCapturedFile(null);
    setCameraOpen(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const safeType = String(documentType || "doc").toLowerCase().replace(/[^a-z0-9_-]/g, "_");
        const file = new File([blob], `${safeType}_camera_${Date.now()}.jpg`, { type: "image/jpeg" });
        stopCameraStream();
        setCapturedFile(file);
        setCapturedUrl(URL.createObjectURL(blob));
      },
      "image/jpeg",
      0.9
    );
  };

  const retakePhoto = async () => {
    if (capturedUrl) {
      try { URL.revokeObjectURL(capturedUrl); } catch {}
    }
    setCapturedUrl("");
    setCapturedFile(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      closeCamera();
    }
  };

  const confirmCapturedPhoto = async () => {
    if (!capturedFile) return;
    const fileToUpload = capturedFile;
    closeCamera();
    await processUploadFile(fileToUpload);
  };

  return (
    <div className="w-full bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 transition-all hover:border-emerald-300">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-base font-bold text-gray-900">
              {title} {required && <span className="text-red-500 font-bold">*</span>}
            </h4>
            {!required && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                Optional
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-1">{description}</p>
        </div>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* If file is already uploaded */}
      {uploadedDoc ? (
        <div className="mt-4 p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm shadow-emerald-200">
              {uploadedDoc.fileName.endsWith(".pdf") ? "PDF" : "IMG"}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">
                {uploadedDoc.fileName}
              </p>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span>{formatFileSize(uploadedDoc.fileSize)}</span>
                <span>•</span>
                <span className="text-emerald-700 font-medium flex items-center gap-1">
                  Uploaded (ID: {uploadedDoc.documentId})
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {uploadedDoc.url && (
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.open(uploadedDoc.url, "_blank");
                  }
                }}
                className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#174B35] border border-emerald-200 flex items-center justify-center transition-colors cursor-pointer"
                title="View document"
                aria-label="View document"
              >
                <svg className="w-4 h-4 text-[#174B35]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-8 h-8 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center transition-colors cursor-pointer"
              title="Replace document"
              aria-label="Replace document"
            >
              <svg className="w-4 h-4 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => onRemove(documentType)}
              className="w-8 h-8 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-red-200 flex items-center justify-center transition-colors cursor-pointer"
              title="Remove document"
              aria-label="Remove document"
            >
              <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>
      ) : isUploading ? (
        /* Uploading Progress Bar */
        <div className="mt-4 p-5 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/20 text-center">
          <div className="flex items-center justify-between text-xs font-semibold text-gray-700 mb-2">
            <span>Uploading document...</span>
            <span className="text-emerald-700">{uploadProgress}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-600 h-2 rounded-full transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      ) : (
        /* Empty Upload Dropzone + Camera Capture */
        <div
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 p-6 rounded-xl border-2 border-dashed border-gray-300 hover:border-emerald-500 bg-gray-50/50 hover:bg-emerald-50/20 text-center cursor-pointer transition-all group"
        >
          <input
            ref={cameraCaptureInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <div className="w-12 h-12 rounded-full bg-white border border-gray-200 text-gray-400 group-hover:text-emerald-600 group-hover:border-emerald-300 mx-auto flex items-center justify-center mb-2 transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-800 group-hover:text-emerald-800">
            Click to upload document
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Allowed: PDF, JPG, JPEG, PNG (Max 5 MB)
          </p>
          <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={openCamera}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#174B35] hover:bg-[#103A29] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
              <span>Take Photo (Camera)</span>
            </button>
          </div>
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={closeCamera}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-gray-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-extrabold text-gray-900">Capture {title}</h4>
                <p className="text-[11px] text-gray-500">Use your phone or laptop camera</p>
              </div>
              <button
                type="button"
                onClick={closeCamera}
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="bg-black aspect-video flex items-center justify-center overflow-hidden">
              {capturedUrl ? (
                <img src={capturedUrl} alt="Captured document preview" className="w-full h-full object-contain" />
              ) : (
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              )}
            </div>
            <div className="p-4 flex items-center justify-end gap-2 bg-gray-50">
              {capturedUrl ? (
                <>
                  <button
                    type="button"
                    onClick={retakePhoto}
                    className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-white cursor-pointer"
                  >
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={confirmCapturedPhoto}
                    className="px-4 py-2 rounded-xl bg-[#174B35] text-white text-xs font-bold hover:bg-[#103A29] cursor-pointer"
                  >
                    Use &amp; Upload Photo
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={closeCamera}
                    className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="px-4 py-2 rounded-xl bg-[#174B35] text-white text-xs font-bold hover:bg-[#103A29] cursor-pointer"
                  >
                    Capture Photo
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <p className="text-xs text-red-600 mt-2 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

