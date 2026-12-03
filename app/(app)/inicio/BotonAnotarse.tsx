"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
};

export default function BotonAnotarse({
  matchId,
  miEstado,
  cupo,
  anotadosCount,
  bajaCerrada,
  completo,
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
          APRENDIENDO DE LOS MAESTROS
        </h2>
        <a
          href="/cards/dt-argentinos/Basile.png"
          download="Alfio-Coco-Basile.png"
          className="mx-auto mt-3 block aspect-[2/3] w-full max-w-[160px] overflow-hidden rounded-xl shadow-lg"
          aria-label="Descargar carta de Alfio Coco Basile"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cards/dt-argentinos/Basile.png"
            alt="Carta coleccionable de Alfio Coco Basile"
            className="h-full w-full object-contain"
          />
        </a>
        <a
          href="/cards/dt-argentinos/Basile.png"
          download="Alfio-Coco-Basile.png"
          className="mt-3 inline-flex rounded-lg px-4 py-2 text-xs font-bold no-underline"
          style={{ background: "var(--gold)", color: "var(--g0)" }}
        >
          Descargar carta
        </a>
      </section>
    </>
  );
}
