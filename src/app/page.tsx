"use client";

import { useState, useRef, useCallback } from "react";
import Image from "next/image";

type ProcessingState = "idle" | "loading" | "done" | "error";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [processing, setProcessing] = useState<ProcessingState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((f: File) => {
    if (!f.type.startsWith("image/")) {
      setError("Please upload an image file.");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError("File size must be under 10MB.");
      return;
    }
    setFile(f);
    setResult(null);
    setError(null);
    setProcessing("idle");
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(f);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const f = e.dataTransfer.files[0];
      if (f) handleFile(f);
    },
    [handleFile]
  );

  const handleRemoveBg = async () => {
    if (!file) return;
    setProcessing("loading");
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("image", file);

      const res = await fetch("/api/remove-bg", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Request failed: ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setResult(url);
      setProcessing("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setProcessing("error");
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const a = document.createElement("a");
    a.href = result;
    a.download = file?.name.replace(/\.[^.]+$/, "_nobg.png") ?? "result.png";
    a.click();
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setProcessing("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold mb-2 tracking-tight">
            Image Background Remover
          </h1>
          <p className="text-zinc-500 text-base">
            Remove background from any image in seconds. Free, fast, no signup.
          </p>
        </div>

        {/* Upload Area */}
        {!preview && (
          <div
            className={`drop-zone rounded-2xl p-16 flex flex-col items-center justify-center cursor-pointer ${
              isDragging ? "dragging" : ""
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="text-5xl mb-4">🖼️</div>
            <p className="text-zinc-300 font-medium mb-1">
              Drag & drop an image here
            </p>
            <p className="text-zinc-600 text-sm">or click to browse</p>
            <p className="text-zinc-700 text-xs mt-3">JPEG, PNG, WEBP · max 10MB</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
          </div>
        )}

        {/* Preview + Actions */}
        {preview && (
          <div className="space-y-6">
            {/* Original Preview */}
            <div>
              <p className="text-zinc-500 text-xs mb-2 uppercase tracking-wider">
                Original
              </p>
              <div className="relative rounded-xl overflow-hidden checkerboard border border-zinc-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="Original"
                  className="w-full max-h-80 object-contain mx-auto"
                />
              </div>
            </div>

            {/* Result */}
            {result && (
              <div>
                <p className="text-zinc-500 text-xs mb-2 uppercase tracking-wider">
                  Background Removed
                </p>
                <div className="relative rounded-xl overflow-hidden checkerboard border border-zinc-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={result}
                    alt="Result"
                    className="w-full max-h-80 object-contain mx-auto"
                  />
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="bg-red-950 border border-red-900 rounded-xl p-4 text-red-400 text-sm">
                {error}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              {processing !== "done" && (
                <button
                  onClick={handleRemoveBg}
                  disabled={processing === "loading"}
                  className="btn-primary flex-1 py-3 rounded-xl font-semibold text-white disabled:opacity-50"
                >
                  {processing === "loading" ? "Processing..." : "Remove Background"}
                </button>
              )}
              {processing === "done" && (
                <button
                  onClick={handleDownload}
                  className="btn-primary flex-1 py-3 rounded-xl font-semibold text-white"
                >
                  Download Result
                </button>
              )}
              <button
                onClick={reset}
                className="px-6 py-3 rounded-xl border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500 transition-colors font-medium"
              >
                New Image
              </button>
            </div>

            {/* Rate limit hint */}
            <p className="text-zinc-700 text-xs text-center">
              Free tier · 50 images/month via Remove.bg
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
