"use client";

import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Selector de fotos: comprime en el teléfono (máx. 1600 px, JPEG) antes de subir,
 * para que funcione bien con datos móviles y no choque con el límite de Vercel.
 * Las fotos comprimidas viajan en un <input type="file" name={name}> oculto.
 */
export function PhotoInput({ name = "fotos", max = 6, label = "Agregar fotos" }: { name?: string; max?: number; label?: string }) {
  const hidden = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<{ file: File; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!hidden.current) return;
    try {
      const dt = new DataTransfer();
      items.forEach((i) => dt.items.add(i.file));
      hidden.current.files = dt.files;
    } catch {
      setErr("Su navegador no permite adjuntar fotos. Actualícelo o envíelas por WhatsApp a la administración.");
    }
  }, [items]);

  useEffect(() => {
    const form = hidden.current?.form;
    if (!form) return;
    const onReset = () => setItems([]);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    setErr("");
    const room = max - items.length;
    if (picked.length > room) setErr(`Máximo ${max} fotos.`);
    setBusy(true);
    const out: File[] = [];
    for (const f of picked.slice(0, Math.max(0, room))) {
      if (!f.type.startsWith("image/")) continue;
      try {
        out.push(await compress(f));
      } catch {
        if (f.size < 3_000_000) out.push(f);
        else setErr("Una foto no se pudo procesar. Intente con otra o tómela de nuevo.");
      }
    }
    setItems((prev) => [...prev, ...out.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
    setBusy(false);
  }

  const remove = (idx: number) =>
    setItems((prev) => {
      URL.revokeObjectURL(prev[idx].url);
      return prev.filter((_, i) => i !== idx);
    });

  return (
    <div>
      <input ref={hidden} type="file" name={name} multiple hidden aria-hidden tabIndex={-1} />
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {items.map((it, i) => (
          <div key={it.url} className="relative aspect-square overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => remove(i)}
              className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white backdrop-blur"
              aria-label="Quitar foto"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {items.length < max && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 bg-white text-slate-500 transition hover:border-brand-500 hover:text-brand-700">
            {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : items.length ? <ImagePlus className="h-6 w-6" /> : <Camera className="h-6 w-6" />}
            <span className="px-1 text-center text-xs font-medium">{busy ? "Procesando…" : label}</span>
            <input type="file" accept="image/*" multiple className="sr-only" onChange={onPick} disabled={busy} />
          </label>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {items.length}/{max} fotos · Muestre el problema de cerca y de lejos.
      </p>
      {err && <p className="mt-1 text-xs font-medium text-red-600">{err}</p>}
    </div>
  );
}

async function compress(file: File, maxSide = 1600, quality = 0.72): Promise<File> {
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
    source = img;
  }
  const w = source.width;
  const h = source.height;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob: Blob = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("blob"))), "image/jpeg", quality));
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}
