"use client";

import { useEffect, useRef, useState } from "react";
import Carta from "./Carta";
import CartaDT, { type ItemCartaDT } from "./CartaDT";

export type JugadorCancha = {
  member_id: string;
  alias: string;
  photo_url: string | null;
  points: number;
  valorMercado?: number;
  real_name?: string;
  items?: ItemCartaDT[];
  integranteEquipoIdeal?: boolean;
  illustrationUrl?: string | null;
  posicion?: number | null;
  estrellas?: number;
  puntosTabla?: number;
  posicionTabla?: number | null;
  cantidadMedallasEquipoIdeal?: number;
  rol?: string;
};

type CartaSeleccionada = {
  jugador: JugadorCancha;
  puntos: number;
  medallaEquipoIdeal: boolean;
  sinMedalla: boolean;
};

const POSICIONES: Record<number, [number, number][]> = {
  5: [
    [50, 22],
    [15, 55],
    [38, 55],
    [62, 55],
    [85, 55],
  ],
  6: [
    [50, 18],
    [30, 48],
    [70, 48],
    [20, 82],
    [50, 82],
    [80, 82],
  ],
  7: [
    [50, 18],
    [20, 48],
    [50, 48],
    [80, 48],
    [20, 82],
    [50, 82],
    [80, 82],
  ],
  8: [
    [50, 15],
    [20, 45],
    [50, 45],
    [80, 45],
    [13, 80],
    [38, 80],
    [62, 80],
    [87, 80],
  ],
  9: [
    [50, 15],
    [13, 45],
    [38, 45],
    [62, 45],
    [87, 45],
    [13, 80],
    [38, 80],
    [62, 80],
    [87, 80],
  ],
  10: [
    [50, 14],
    [20, 40],
    [50, 40],
    [80, 40],
    [20, 68],
    [50, 68],
    [80, 68],
    [20, 94],
    [50, 94],
    [80, 94],
  ],
  11: [
    [50, 14],
    [13, 38],
    [38, 38],
    [62, 38],
    [87, 38],
    [20, 66],
    [50, 66],
    [80, 66],
    [20, 94],
    [50, 94],
    [80, 94],
  ],
};

const POSICIONES_CARTAS_5: [number, number][] = [
  [33, 25],
  [67, 25],
  [17, 75],
  [50, 75],
  [83, 75],
];

type Props = {
  titulares: JugadorCancha[];
  suplente?: JugadorCancha | null;
  suplentePuntosMitad?: boolean;
  maxWidth?: number | string;
  cartasEquipoIdeal?: boolean;
  cartasEquipoDT?: boolean;
  cartasEquipoTemporada?: boolean;
  cotizacionDestacada?: boolean;
  medallaIdealEstrellas?: boolean;
  footerTitle?: string;
  fecha?: number;
  fechaTexto?: string;
};

export default function CanchaEquipo({
  titulares,
  suplente,
  suplentePuntosMitad = false,
  maxWidth = 460,
  cartasEquipoIdeal = false,
  cartasEquipoDT = false,
  cartasEquipoTemporada = false,
  cotizacionDestacada = false,
  medallaIdealEstrellas = false,
  footerTitle,
  fecha,
  fechaTexto,
}: Props) {
  const [cartaSeleccionada, setCartaSeleccionada] =
    useState<CartaSeleccionada | null>(null);
  const n = titulares.length;
  const usaCartaDT = cartasEquipoIdeal || cartasEquipoDT;
  const posiciones =
    usaCartaDT && n === 5
      ? POSICIONES_CARTAS_5
      : POSICIONES[n] ?? generarPosiciones(n);

  return (
    <div style={{ maxWidth, margin: "0 auto" }}>
      <div
        className="relative w-full overflow-hidden rounded-2xl"
        style={{
          aspectRatio: usaCartaDT ? "0.70 / 1" : "1 / 1",
          background:
            "repeating-linear-gradient(180deg, #1f6b3a 0 10%, #247a43 10% 20%)",
          border: "2px solid rgba(255,255,255,0.4)",
        }}
      >
        {/* Círculo central */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: "30%",
            aspectRatio: "1",
            border: "2.5px solid rgba(255,255,255,0.4)",
          }}
        />
        {/* Línea media */}
        <div
          className="absolute left-0 right-0 top-1/2"
          style={{ height: 2.5, background: "rgba(255,255,255,0.4)" }}
        />
        {/* Área arriba */}
        <div
          className="absolute left-1/2 -translate-x-1/2"
          style={{
            top: 0,
            width: "55%",
            height: "13%",
            borderBottom: "2.5px solid rgba(255,255,255,0.4)",
            borderLeft: "2.5px solid rgba(255,255,255,0.4)",
            borderRight: "2.5px solid rgba(255,255,255,0.4)",
            borderBottomLeftRadius: 10,
            borderBottomRightRadius: 10,
          }}
        />
        {/* Área abajo */}
        <div
          className="absolute left-1/2 -translate-x-1/2"
          style={{
            bottom: 0,
            width: "55%",
            height: "13%",
            borderTop: "2.5px solid rgba(255,255,255,0.4)",
            borderLeft: "2.5px solid rgba(255,255,255,0.4)",
            borderRight: "2.5px solid rgba(255,255,255,0.4)",
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
          }}
        />

        {/* Jugadores */}
        {titulares.map((j, idx) => {
          const [x, y] = posiciones[idx] ?? [50, 50];
          const medallaEquipoIdeal =
            cartasEquipoIdeal || j.integranteEquipoIdeal === true;
          const sinMedalla = cartasEquipoDT && !medallaEquipoIdeal;
          return (
            <div
              key={j.member_id}
              className="absolute"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                transform: "translate(-50%, -50%)",
                width: usaCartaDT ? "calc(33.333% - 4px)" : undefined,
              }}
            >
              {usaCartaDT ? (
                <CartaDT
                  nombre={j.real_name ?? ""}
                  alias={j.alias}
                  photoUrl={j.photo_url}
                  puntos={j.points}
                  valorMercado={j.valorMercado}
                  puntosTabla={j.puntosTabla}
                  posicionTabla={j.posicionTabla}
                  cantidadMedallasEquipoIdeal={j.cantidadMedallasEquipoIdeal}
                  posicion={1}
                  fecha={fecha ?? 0}
                  fechaTexto={fechaTexto ?? ""}
                  footerTitle={footerTitle}
                  titulares={[]}
                  suplente={null}
                  items={j.items}
                  medallaEquipoIdeal={medallaEquipoIdeal}
                  sinMedalla={sinMedalla}
                  cotizacionDestacada={cotizacionDestacada}
                  illustrationUrl={j.illustrationUrl}
                  illustrationVariant="player"
                  etiqueta={cartasEquipoTemporada ? undefined : j.rol}
                  rankingCard={cartasEquipoTemporada}
                  rankingCardTitle={
                    cartasEquipoTemporada ? "EQUIPO IDEAL TEMP." : undefined
                  }
                  rankingPosition={
                    cartasEquipoTemporada ? j.posicionTabla ?? undefined : undefined
                  }
                  onClick={() =>
                    setCartaSeleccionada({
                      jugador: j,
                      puntos: j.points,
                      medallaEquipoIdeal,
                      sinMedalla,
                    })
                  }
                />
              ) : (
                <Carta
                  alias={j.alias}
                  photoUrl={j.photo_url}
                  puntos={j.points}
                  posicion={j.posicion}
                  estrellas={j.estrellas ?? 0}
                  medallaIdeal={medallaIdealEstrellas}
                  size="xs"
                />
              )}
            </div>
          );
        })}
      </div>

      {suplente && (
        <div
          className={`mt-2 flex ${
            cartasEquipoDT ? "flex-col items-center" : "items-center"
          } gap-3 rounded-xl px-3 py-2`}
          style={{
            background: "#0a2818",
            border: "1.5px solid rgba(242,182,50,0.3)",
          }}
        >
          <div
            className="bebas text-[10px] tracking-wider"
            style={{ color: "var(--gold)" }}
          >
            {suplentePuntosMitad
              ? "SUPLENTE · MITAD DE PUNTOS"
              : "SUPLENTE"}
          </div>
          {cartasEquipoDT ? (
            <div style={{ width: "calc(33.333% - 4px)" }}>
              <CartaDT
                nombre={suplente.real_name ?? ""}
                alias={suplente.alias}
                photoUrl={suplente.photo_url}
                puntos={
                  suplentePuntosMitad
                    ? suplente.points / 2
                    : suplente.points
                }
                valorMercado={suplente.valorMercado}
                puntosTabla={suplente.puntosTabla}
                posicionTabla={suplente.posicionTabla}
                cantidadMedallasEquipoIdeal={suplente.cantidadMedallasEquipoIdeal}
                posicion={1}
                fecha={fecha ?? 0}
                fechaTexto={fechaTexto ?? ""}
                footerTitle={footerTitle}
                titulares={[]}
                suplente={null}
                items={suplente.items}
                illustrationUrl={suplente.illustrationUrl}
                illustrationVariant="player"
                etiqueta={suplente.rol}
                medallaEquipoIdeal={
                  cartasEquipoIdeal ||
                  suplente.integranteEquipoIdeal === true
                }
                sinMedalla={
                  cartasEquipoDT &&
                  suplente.integranteEquipoIdeal !== true
                }
                cotizacionDestacada={cotizacionDestacada}
                onClick={() =>
                  setCartaSeleccionada({
                    jugador: suplente,
                    puntos: suplentePuntosMitad
                      ? suplente.points / 2
                      : suplente.points,
                    medallaEquipoIdeal:
                      cartasEquipoIdeal ||
                      suplente.integranteEquipoIdeal === true,
                    sinMedalla:
                      cartasEquipoDT &&
                      suplente.integranteEquipoIdeal !== true,
                  })
                }
              />
            </div>
          ) : (
            <Carta
              alias={suplente.alias}
              photoUrl={suplente.photo_url}
              puntos={
                suplentePuntosMitad ? suplente.points / 2 : suplente.points
              }
              posicion={suplente.posicion}
              estrellas={suplente.estrellas ?? 0}
              size="xs"
            />
          )}
        </div>
      )}
      {usaCartaDT && (
        <p
          className="mt-1 text-center text-[10px]"
          style={{ color: "var(--dim)" }}
        >
          Seleccioná una carta para verla ampliada
        </p>
      )}
      {cartaSeleccionada && (
        <CartaDTModal
          jugador={cartaSeleccionada.jugador}
          puntos={cartaSeleccionada.puntos}
          fecha={fecha ?? 0}
          fechaTexto={fechaTexto ?? ""}
          footerTitle={footerTitle}
          medallaEquipoIdeal={cartaSeleccionada.medallaEquipoIdeal}
          sinMedalla={cartaSeleccionada.sinMedalla}
          cotizacionDestacada={cotizacionDestacada}
          onCerrar={() => setCartaSeleccionada(null)}
        />
      )}
    </div>
  );
}

function CartaDTModal({
  jugador,
  puntos,
  fecha,
  fechaTexto,
  footerTitle,
  medallaEquipoIdeal,
  sinMedalla,
  cotizacionDestacada,
  onCerrar,
}: {
  jugador: JugadorCancha;
  puntos: number;
  fecha: number;
  fechaTexto: string;
  footerTitle?: string;
  medallaEquipoIdeal: boolean;
  sinMedalla: boolean;
  cotizacionDestacada: boolean;
  onCerrar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="carta-dt-modal"
      aria-label={`Carta ampliada de ${jugador.alias}`}
      onClose={onCerrar}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCerrar();
      }}
    >
      <div className="relative">
        <button
          type="button"
          autoFocus
          onClick={onCerrar}
          aria-label="Cerrar carta ampliada"
          className="absolute -right-2 -top-3 z-20 grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-[#0a2818] text-2xl text-white shadow-lg"
        >
          ×
        </button>
        <CartaDT
          nombre={jugador.real_name ?? ""}
          alias={jugador.alias}
          photoUrl={jugador.photo_url}
          puntos={puntos}
          posicion={1}
          fecha={fecha}
          fechaTexto={fechaTexto}
          footerTitle={footerTitle}
          titulares={[]}
          suplente={null}
          items={jugador.items}
          illustrationUrl={jugador.illustrationUrl}
          illustrationVariant="player"
          etiqueta={jugador.rol}
          cotizacionDestacada={cotizacionDestacada}
          valorMercado={jugador.valorMercado}
          puntosTabla={jugador.puntosTabla}
          posicionTabla={jugador.posicionTabla}
          cantidadMedallasEquipoIdeal={jugador.cantidadMedallasEquipoIdeal}
          medallaEquipoIdeal={medallaEquipoIdeal}
          sinMedalla={sinMedalla}
        />
      </div>
    </dialog>
  );
}

function generarPosiciones(n: number): [number, number][] {
  const res: [number, number][] = [];
  res.push([50, 20]);
  const resto = n - 1;
  const filas = Math.min(3, Math.ceil(resto / 4));
  const perFila = Math.ceil(resto / filas);
  for (let i = 0; i < resto; i++) {
    const fila = Math.floor(i / perFila);
    const idx = i % perFila;
    const cantFila = Math.min(perFila, resto - fila * perFila);
    const y = 48 + fila * 24;
    const x = (100 / (cantFila + 1)) * (idx + 1);
    res.push([x, y]);
  }
  return res;
}
