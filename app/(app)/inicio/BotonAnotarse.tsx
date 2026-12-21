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
  const [archivos, setArchivos] = useState<
    Record<"png" | "pdf", { file: File | null; loading: boolean; failed: boolean }>
  >({
    png: { file: null, loading: false, failed: false },
    pdf: { file: null, loading: false, failed: false },
  });
  const formatosPreparando = useRef(new Set<"png" | "pdf">());
  const [mensajeArchivo, setMensajeArchivo] = useState<string | null>(null);

  async function prepararArchivo(formato: "png" | "pdf") {
    if (archivos[formato].file || formatosPreparando.current.has(formato)) return;

    formatosPreparando.current.add(formato);
    setArchivos((actuales) => ({
      ...actuales,
      [formato]: { file: null, loading: true, failed: false },
    }));
    setMensajeArchivo(null);
    try {
      const response = await fetch(
        `/api/cards/maestros/${carta.id}?formato=${formato}`,
      );
      if (!response.ok) {
        throw new Error(`La descarga respondió con estado ${response.status}`);
      }

      const blob = await response.blob();
      setArchivos((actuales) => ({
        ...actuales,
        [formato]: {
          file: new File([blob], `${carta.id}.${formato}`, {
            type: formato === "png" ? "image/png" : "application/pdf",
          }),
          loading: false,
          failed: false,
        },
      }));
    } catch (error) {
      console.error(`No se pudo preparar el archivo ${formato} de la carta:`, error);
      setArchivos((actuales) => ({
        ...actuales,
        [formato]: { file: null, loading: false, failed: true },
      }));
      setMensajeArchivo(
        `No se pudo preparar el archivo ${formato.toUpperCase()}. Tocá para volver a intentar.`,
      );
    } finally {
      formatosPreparando.current.delete(formato);
    }
  }

  function abrirCarta() {
    dialogRef.current?.showModal();
    void prepararArchivo("png");
    void prepararArchivo("pdf");
  }

  function guardarArchivo(formato: "png" | "pdf") {
    const archivo = archivos[formato].file;
    if (!archivo) {
      void prepararArchivo(formato);
      return;
    }

    if (
      typeof navigator.share === "function" &&
      navigator.canShare?.({ files: [archivo] })
    ) {
      setMensajeArchivo(null);
      void navigator
        .share({ files: [archivo], title: `Carta de ${carta.nombre}` })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          console.error(`No se pudo compartir el archivo ${formato} de la carta:`, error);
          setMensajeArchivo(
            `No se pudieron abrir las opciones para guardar el archivo ${formato.toUpperCase()}.`,
          );
        });
      return;
    }

    if (window.matchMedia("(pointer: coarse)").matches) {
      setMensajeArchivo(
        `Este navegador no permite guardar ${formato.toUpperCase()} sin abrir su visor.`,
      );
      return;
    }

    const url = URL.createObjectURL(archivo);
    const link = document.createElement("a");
    link.href = url;
    link.download = archivo.name;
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
            {(["png", "pdf"] as const).map((formato) => (
              <button
                key={formato}
                type="button"
                onClick={() => guardarArchivo(formato)}
                disabled={archivos[formato].loading}
                className="flex min-h-11 items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-bold disabled:opacity-60"
                style={{ background: "var(--gold)", color: "var(--g0)" }}
              >
                {archivos[formato].loading
                  ? `Preparando ${formato.toUpperCase()}...`
                  : archivos[formato].failed
                    ? `Reintentar ${formato.toUpperCase()}`
                    : `Guardar ${formato === "png" ? "imagen" : "PDF"}`}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mt-2 text-center text-[10px] text-white/80">
            {mensajeArchivo ??
              "En el menú del teléfono, elegí Guardar en Archivos o Descargas."}
          </p>
        </div>
      </dialog>
    </>
  );
}
