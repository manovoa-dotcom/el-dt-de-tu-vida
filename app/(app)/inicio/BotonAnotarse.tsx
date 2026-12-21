"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CartaMaestro } from "@/lib/cartas-maestros";
import {
  anotarse,
  darseDeBaja,
  type ActionResult,
} from "../convocatoria/actions";

type Props = {
  matchId: string;
  miEstado: string | null;
  cupo: number;
  anotadosCount: number;
  bajaCerrada: boolean;
  completo: boolean;
  cartaMaestro: CartaMaestro;
};

export default function BotonAnotarse({
  matchId,
  miEstado,
  cupo,
  anotadosCount,
  bajaCerrada,
  completo,
  cartaMaestro,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  const yoAnotado = miEstado === "anotado" || miEstado === "presente";
  const yoEspera = miEstado === "lista_espera";

  function ejecutar() {
    startTransition(async () => {
      const fn = yoAnotado || yoEspera ? darseDeBaja : anotarse;
      const res: ActionResult = await fn(matchId);
      if (!res.ok) setToast(res.error ?? "Error");
      else setToast(res.message ?? "Listo");
      setTimeout(() => setToast(null), 2500);
      router.refresh();
    });
  }

  // Textos
  let textoBoton = "Anotarme";
  if (isPending) textoBoton = "...";
  else if (yoAnotado) textoBoton = "✓ Estás anotado · Darme de baja";
  else if (yoEspera) textoBoton = "En lista de espera · Salir";
  else if (completo) textoBoton = "Anotarme en lista de espera";

  return (
    <>
      {toast && (
        <div
          className="fixed left-3 right-3 top-4 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-center text-sm font-bold shadow-2xl"
          style={{ background: "var(--gold)", color: "#12261c" }}
        >
          {toast}
        </div>
      )}

      {!bajaCerrada && (
        <button
          type="button"
          onClick={ejecutar}
          disabled={isPending}
          className="mt-3 w-full rounded-xl py-3 text-sm font-bold transition disabled:opacity-50"
          style={{
            background: yoAnotado || yoEspera ? "transparent" : "var(--or)",
            color: yoAnotado || yoEspera ? "var(--gold)" : "#fff",
            border: yoAnotado || yoEspera ? "1px solid var(--gold)" : "none",
          }}
        >
          {textoBoton}
        </button>
      )}

      {bajaCerrada && (
        <div
          className="mt-3 rounded-xl border py-3 text-center text-xs font-bold"
          style={{ borderColor: "rgba(255,255,255,0.15)", color: "var(--dim)" }}
        >
          🔒 Ventana de baja cerrada
        </div>
      )}

            <Link
        href="/convocatoria"
        className="mt-2 block w-full rounded-xl py-3 text-center text-sm font-bold no-underline transition"
        style={{ background: "var(--or)", color: "#fff" }}
      >
        Ver convocatoria y armar equipo →
      </Link>

      <div className="mt-2 text-center text-[10px]" style={{ color: "var(--dim)" }}>
        {anotadosCount} de {cupo} anotados
        {completo && " · completo"}
      </div>

      <section className="mt-5 border-t border-white/10 pt-4 text-center">
        <h2 className="bebas text-xl tracking-wider" style={{ color: "var(--gold)" }}>
          APRENDIENDO DE NUESTROS MAESTROS
        </h2>
        <CartaColeccionable carta={cartaMaestro} />
      </section>
    </>
  );
}

function CartaColeccionable({ carta }: { carta: CartaMaestro }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfPreparationFailed, setPdfPreparationFailed] = useState(false);
  const [pdfMessage, setPdfMessage] = useState<string | null>(null);

  async function prepararPdf() {
    if (pdfFile || pdfLoading) return;

    setPdfLoading(true);
    setPdfPreparationFailed(false);
    setPdfMessage(null);
    try {
      const response = await fetch(
        `/api/cards/maestros/${carta.id}?formato=pdf`,
      );
      if (!response.ok) {
        throw new Error(`La descarga respondió con estado ${response.status}`);
      }

      const blob = await response.blob();
      setPdfFile(new File([blob], `${carta.id}.pdf`, { type: "application/pdf" }));
    } catch (error) {
      console.error("No se pudo preparar el PDF de la carta:", error);
      setPdfPreparationFailed(true);
      setPdfMessage("No se pudo preparar el PDF. Tocá para volver a intentar.");
    } finally {
      setPdfLoading(false);
    }
  }

  function abrirCarta() {
    dialogRef.current?.showModal();
    void prepararPdf();
  }

  function guardarPdf() {
    if (!pdfFile) {
      void prepararPdf();
      return;
    }

    if (
      typeof navigator.share === "function" &&
      navigator.canShare?.({ files: [pdfFile] })
    ) {
      setPdfMessage(null);
      void navigator
        .share({ files: [pdfFile], title: `Carta de ${carta.nombre}` })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          console.error("No se pudo compartir el PDF de la carta:", error);
          setPdfMessage("No se pudo abrir las opciones para guardar el PDF.");
        });
      return;
    }

    if (window.matchMedia("(pointer: coarse)").matches) {
      setPdfMessage(
        "Este navegador no permite guardar PDF sin abrir su visor. Descargá la imagen PNG.",
      );
      return;
    }

    const url = URL.createObjectURL(pdfFile);
    const link = document.createElement("a");
    link.href = url;
    link.download = pdfFile.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <button
        type="button"
        onClick={abrirCarta}
        className="mx-auto mt-3 block aspect-[2/3] w-full max-w-[220px] overflow-hidden rounded-xl border-0 bg-transparent p-0 shadow-lg"
        aria-label={`Ampliar carta de ${carta.nombre}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={carta.imagen}
          alt=""
          className="h-full w-full object-contain"
        />
      </button>

      <dialog
        ref={dialogRef}
        className="carta-dt-modal"
        aria-label={`Carta ampliada de ${carta.nombre}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <div className="relative">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar carta ampliada"
            className="absolute -right-2 -top-3 z-20 grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-[#0a2818] text-2xl text-white shadow-lg"
          >
            ×
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={carta.imagen}
            alt={`Carta coleccionable de ${carta.nombre}`}
            className="block w-full rounded-xl"
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={`/api/cards/maestros/${carta.id}?formato=png`}
              onClick={() => dialogRef.current?.close()}
              className="flex min-h-11 items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-bold no-underline"
              style={{ background: "var(--gold)", color: "var(--g0)" }}
            >
              Descargar imagen
            </a>
            <button
              type="button"
              onClick={pdfFile ? guardarPdf : () => void prepararPdf()}
              disabled={pdfLoading}
              className="flex min-h-11 items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-bold disabled:opacity-60"
              style={{ background: "var(--gold)", color: "var(--g0)" }}
            >
              {pdfLoading
                ? "Preparando PDF..."
                : pdfPreparationFailed
                  ? "Reintentar PDF"
                  : "Guardar PDF"}
            </button>
          </div>
          <p aria-live="polite" className="mt-2 text-center text-[10px] text-white/80">
            {pdfMessage ??
              "En el menú del teléfono, elegí Guardar en Archivos o Descargas."}
          </p>
        </div>
      </dialog>
    </>
  );
}
