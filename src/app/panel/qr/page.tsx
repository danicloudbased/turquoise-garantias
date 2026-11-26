import type { Metadata } from "next";
import QRCode from "qrcode";
import { PrintButton } from "./PrintButton";
import { requireStaff } from "@/lib/auth";
import { PROJECT_NAME } from "@/lib/constants";
import { listUnits } from "@/lib/data";
import { formUrl } from "@/lib/links";

export const metadata: Metadata = { title: "QR del formulario" };

const svg = (text: string) => QRCode.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0b3b37", light: "#ffffff" } });

export default async function QrPage({ searchParams }: { searchParams: Promise<{ u?: string; etiquetas?: string }> }) {
  await requireStaff();
  const { u, etiquetas } = await searchParams;

  if (etiquetas) {
    const units = await listUnits();
    const codes = await Promise.all(units.map(async (x) => ({ code: x.code, svg: await svg(formUrl(x.code)) })));
    return (
      <div className="min-h-dvh bg-white p-6 text-slate-900">
        <div className="no-print mb-4 flex items-center gap-3">
          <PrintButton />
          <span className="text-sm text-slate-500">Etiquetas para pegar dentro de cada apartamento (panel eléctrico, cocina o manual del propietario).</span>
        </div>
        <div className="grid grid-cols-4 gap-3 print:grid-cols-4">
          {codes.map((x) => (
            <div key={x.code} className="flex break-inside-avoid flex-col items-center rounded-xl border border-slate-300 p-3 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-800">{PROJECT_NAME}</div>
              <div className="my-2 w-28" dangerouslySetInnerHTML={{ __html: x.svg }} />
              <div className="text-xs font-semibold">¿Algo no funciona?</div>
              <div className="text-[10px] text-slate-500">Escanee y reporte · Apto {x.code}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const url = formUrl(u);
  const code = await svg(url);
  return (
    <div className="flex min-h-dvh flex-col items-center bg-slate-100 py-8 print:bg-white print:py-0">
      <div className="no-print mb-6 flex flex-wrap items-center justify-center gap-3">
        <PrintButton />
        <a href="/panel/qr?etiquetas=1" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">
          Etiquetas por apartamento
        </a>
      </div>
      <div className="flex aspect-[1/1.414] w-[min(92vw,620px)] flex-col items-center justify-between overflow-hidden rounded-3xl bg-white p-10 text-center shadow-xl print:w-full print:rounded-none print:shadow-none">
        <div>
          <div className="text-sm font-semibold uppercase tracking-[0.25em] text-teal-700">{PROJECT_NAME}</div>
          <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-slate-900">¿Algo no funciona en su apartamento?</h1>
          <p className="mt-3 text-lg text-slate-600">Reporte su reclamo de garantía aquí. Llega directo a la administración y al contratista.</p>
        </div>
        <div className="w-[58%] rounded-3xl bg-white p-4 ring-4 ring-teal-700" dangerouslySetInnerHTML={{ __html: code }} />
        <div className="w-full">
          <div className="grid grid-cols-3 gap-3 text-sm text-slate-700">
            {["Escanee con la cámara", "Elija el problema y suba fotos", "Siga su reclamo con el enlace"].map((t, i) => (
              <div key={t} className="rounded-2xl bg-teal-50 p-3">
                <div className="mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white">{i + 1}</div>
                {t}
              </div>
            ))}
          </div>
          <div className="mt-5 break-all font-mono text-xs text-slate-400">{url}</div>
          {u && <div className="mt-1 text-sm font-semibold text-slate-700">Apartamento {u}</div>}
        </div>
      </div>
    </div>
  );
}
