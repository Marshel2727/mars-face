"use client"

import React, { useRef, useState, useEffect, useMemo } from 'react'
import Webcam from 'react-webcam'
import { LuBookOpen, LuCamera, LuRefreshCw, LuZap, LuTriangleAlert } from "react-icons/lu";
import { analyzeAction } from '@/action/anylizeAction';
import DOMPurify from 'dompurify';

/** Custom hook untuk deteksi orientasi layar */
function usePortrait() {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(orientation: portrait)");
    const update = () => setPortrait(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  return portrait;
}

/** Hapus trailing "undefined" dari respon AI */
const cleanAiHtml = (html) =>
  String(html ?? "")
    .replace(/\bundefined\b\s*$/i, "")
    .replace(/<\/section>\s*undefined\s*$/i, "</section>");

/** Sanitasi HTML yang jauh lebih aman menggunakan DOMPurify */
const sanitizeHtml = (html) => DOMPurify.sanitize(html);

export default function Camera() {
  const webcamRef   = useRef(null);
  const resultsRef  = useRef(null);
  const canvasRef   = useRef(null);
  const ridRef      = useRef("");
  const ridInputRef = useRef(null);

  const [state, formAction] = React.useActionState(analyzeAction, {
    ok: false, html: "", rid: ""
  });

  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [isLoading,    setIsLoading]    = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [typedHtml,    setTypedHtml]    = useState("");
  const [isTyping,     setIsTyping]     = useState(false);
  const [responseHtml, setResponseHtml] = useState("");

  const isPortrait = usePortrait();

  const videoConstraints = useMemo(() => ({
    facingMode: "user",
    aspectRatio: isPortrait ? 9 / 16 : 16 / 9,
    width:  { ideal: isPortrait ? 720 : 1280 },
    height: { ideal: isPortrait ? 1280 : 720 },
    frameRate: { ideal: 30, max: 60 },
  }), [isPortrait]);

  function capturePhoto() {
    setErrorMessage("");
    const video  = webcamRef.current?.video;
    const canvas = canvasRef.current;

    if (!video || !canvas || !video.videoWidth) {
      setErrorMessage("Kamera belum siap. Coba refresh halaman.");
      return;
    }

    // Target resolusi diseimbangkan dengan 16:9
    const targetW = isPortrait ? 720 : 1280;
    const targetH = isPortrait ? 1280 : 720;
    const vw = video.videoWidth, vh = video.videoHeight;
    const srcAspect = vw / vh, dstAspect = targetW / targetH;

    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (srcAspect > dstAspect) {
      sw = Math.round(vh * dstAspect);
      sx = Math.round((vw - sw) / 2);
    } else {
      sh = Math.round(vw / dstAspect);
      sy = Math.round((vh - sh) / 2);
    }

    canvas.width  = targetW;
    canvas.height = targetH;
    canvas.getContext("2d").drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);

    // Kompres ke 0.75 untuk ukuran file lebih kecil
    setPhotoDataUrl(canvas.toDataURL("image/jpeg", 0.75));
    setTypedHtml("");
    setResponseHtml("");
  }

  function onSubmit(e) {
    if (!photoDataUrl) {
      e.preventDefault();
      setErrorMessage("Ambil foto terlebih dahulu!");
      return;
    }
    const rid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    ridRef.current = rid;
    if (ridInputRef.current) ridInputRef.current.value = rid;

    setIsLoading(true);
    setTypedHtml("");
    setIsTyping(true);
    setErrorMessage("");
  }

  // Tangkap respons dari server action
  useEffect(() => {
    if (!state.html || state.rid !== ridRef.current) return;
    setIsLoading(false);
    if (state.ok) {
      const safe = sanitizeHtml(cleanAiHtml(state.html));
      setResponseHtml(safe);
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      // Tampilkan pesan error asli dari server (bukan pesan hardcode)
      const errMsg = state.html
        ? state.html.replace(/<[^>]+>/g, "").trim()
        : "Gagal menganalisis. Coba ambil foto lagi.";
      setErrorMessage(errMsg);
      setIsTyping(false);
    }
  }, [state]);

  // Typewriter effect
  useEffect(() => {
    if (!isTyping || !responseHtml) return;
    let i = 0;
    const id = setInterval(() => {
      setTypedHtml(responseHtml.slice(0, ++i));
      if (i >= responseHtml.length) { clearInterval(id); setIsTyping(false); }
    }, 12);
    return () => clearInterval(id);
  }, [responseHtml, isTyping]);

  return (
    <div className="space-y-4">

      {/* === Kamera === */}
      <div className="relative w-full rounded-2xl overflow-hidden bg-black ring-2 ring-purple-500/30 shadow-xl shadow-purple-900/20">
        <Webcam
          ref={webcamRef}
          audio={false}
          videoConstraints={videoConstraints}
          mirrored
          screenshotFormat="image/jpeg"
          screenshotQuality={0.75}
          className={`w-full ${isPortrait ? "aspect-[9/16]" : "aspect-video"} object-cover`}
        />

        {/* Gradient overlay di bawah untuk kontras tombol */}
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 to-transparent pointer-events-none" />

        {/* Tombol aksi */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
          <button
            onClick={capturePhoto}
            className={`flex items-center gap-2 px-4 h-12 rounded-full font-semibold text-sm shadow-lg transition-all active:scale-95 ${
              photoDataUrl
                ? "bg-white/20 backdrop-blur-sm text-white border border-white/30 hover:bg-white/30"
                : "bg-white text-gray-900 hover:bg-gray-100"
            }`}
            title={photoDataUrl ? "Ambil Ulang Foto" : "Ambil Foto"}
          >
            {photoDataUrl ? <LuRefreshCw size={15} /> : <LuCamera size={15} />}
            {photoDataUrl ? "Ulang" : "Foto"}
          </button>

          <form onSubmit={onSubmit} action={formAction}>
            <input type="hidden" name="image" value={photoDataUrl} />
            <input ref={ridInputRef} type="hidden" name="rid" defaultValue="" />
            <button
              type="submit"
              disabled={!photoDataUrl || isLoading}
              className={`flex items-center gap-2 px-5 h-12 rounded-full text-white shadow-lg transition-all font-semibold text-sm active:scale-95 ${
                !photoDataUrl || isLoading
                  ? "bg-gray-600/60 backdrop-blur-sm text-gray-400 cursor-not-allowed"
                  : "bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500"
              }`}
              title="Analisis & Ramalan"
            >
              <LuZap size={15} />
              {isLoading ? "Membaca..." : "Ramalkan"}
            </button>
          </form>
        </div>

        {/* Preview thumbnail foto di pojok kanan atas */}
        {photoDataUrl && (
          <div className="absolute top-3 right-3 w-16 h-16 rounded-xl overflow-hidden ring-2 ring-white/50 shadow-lg">
            <img src={photoDataUrl} alt="Preview foto" className="w-full h-full object-cover" />
          </div>
        )}
      </div>

      {/* Pesan error */}
      {errorMessage && (
        <div className="flex items-center gap-2 bg-red-900/40 border border-red-500/50 text-red-300 px-4 py-3 rounded-xl text-sm">
          <LuTriangleAlert size={16} className="shrink-0" />
          {errorMessage}
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />

      {/* === Hasil Ramalan === */}
      <section ref={resultsRef}>

        {/* Loading skeleton */}
        {isLoading && (
          <div className="bg-gray-800/80 backdrop-blur-sm p-6 rounded-2xl border border-gray-700/50 shadow-xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-5 h-5 rounded-full border-2 border-yellow-400 border-t-transparent animate-spin" />
              <span className="text-yellow-400 font-semibold text-sm">AuraReader sedang menatap wajahmu...</span>
            </div>
            <div className="space-y-2 animate-pulse">
              {[90, 75, 85, 60, 80].map((w, i) => (
                <div key={i} className="h-3 bg-gray-700 rounded" style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
        )}

        {/* Hasil */}
        {!isLoading && responseHtml && (
          <div className="bg-gray-800/80 backdrop-blur-sm p-6 rounded-2xl border border-gray-700/50 shadow-xl">
            <div className="flex items-center gap-2 mb-4 text-yellow-400 font-bold text-lg">
              <LuBookOpen />
              <span>Hasil Ramalan</span>
            </div>
            <div
              className="
                prose prose-invert prose-sm max-w-none
                prose-h2:text-purple-300 prose-h2:text-base prose-h2:font-bold prose-h2:mt-4 prose-h2:mb-2
                prose-h3:text-cyan-300 prose-h3:text-sm prose-h3:font-semibold prose-h3:mt-3 prose-h3:mb-1
                prose-p:text-gray-300 prose-p:text-sm prose-p:leading-relaxed prose-p:my-1
                prose-li:text-gray-300 prose-li:text-sm
                prose-strong:text-white
                prose-ol:pl-4 prose-ul:pl-4
              "
              dangerouslySetInnerHTML={{ __html: typedHtml }}
            />
          </div>
        )}
      </section>
    </div>
  );
}