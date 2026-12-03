"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import NombreMiembro from "@/components/NombreMiembro";
import CartaDT from "@/components/CartaDT";
import CanchaEquipo from "@/components/CanchaEquipo";
import {
  formatearFechaAR,
  formatearHoraAR,
  DIAS_SEMANA,
  MESES_CORTOS,
} from "@/lib/fecha";
import { getDTAvatarUrl } from "@/lib/dt-avatars";
import { getPlayerAvatarUrl } from "@/lib/player-avatars";
import { formatMemberDisplayName } from "@/lib/member-display-name";
import { formatearPuntos } from "@/lib/puntaje-dt";
import type {
  DTResultado,
  JugadorResultado,
  PartidoResumen,
} from "./page";

type Props = {
  partidos: PartidoResumen[];
  partidoActual: PartidoResumen;
  dtDeLaFecha: DTResultado | null;
  equipoIdeal: JugadorResultado[];
  jugadores: JugadorResultado[];
  dts: DTResultado[];
};

export default function ResultadosClient({
  partidos,
  partidoActual,
  equipoIdeal,
  jugadores,
  dts,
}: Props) {
  const router = useRouter();
  const [verSelector, setVerSelector] = useState(false);
  const [dtSeleccionado, setDtSeleccionado] = useState<DTResultado | null>(
    null
  );

  function cambiarFecha(number: number) {
    setVerSelector(false);
    router.push(`/resultados?fecha=${number}`);
  }

  const podio = dts.slice(0, 3);
  const idsEquipoIdeal = new Set(equipoIdeal.map((j) => j.member_id));

  const fechaInfo = formatearFechaAR(partidoActual.kickoff_at);
  const hora = formatearHoraAR(partidoActual.kickoff_at);
  const fechaTexto = `${String(fechaInfo.dia).padStart(2, "0")}/${String(
    fechaInfo.mes + 1
  ).padStart(2, "0")}/${fechaInfo.anio}`;

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
      {/* Selector de fecha */}
      <div className="relative order-first mx-3 mt-3 lg:col-span-2">
        <button
          type="button"
          onClick={() => setVerSelector((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl px-4 py-3"
          style={{
            background: "var(--g1)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div className="text-left">
            <div className="bebas text-base" style={{ color: "var(--gold)" }}>
              FECHA {partidoActual.number}
            </div>
            <div className="text-[11px]" style={{ color: "var(--dim)" }}>
              {DIAS_SEMANA[fechaInfo.diaSemana]} {fechaInfo.dia} de{" "}
              {MESES_CORTOS[fechaInfo.mes]} · {hora}
              {partidoActual.place ? ` · ${partidoActual.place}` : ""}
            </div>
          </div>
          <span
            className="text-xs transition"
            style={{
              color: "var(--dim)",
              transform: verSelector ? "rotate(180deg)" : "rotate(0)",
            }}
          >
            ▼
          </span>
        </button>

        {verSelector && (
          <div
            className="absolute left-0 right-0 z-40 mt-1 max-h-72 overflow-y-auto rounded-xl shadow-2xl"
            style={{
              background: "var(--g1)",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            {partidos.map((p) => {
              const activo = p.number === partidoActual.number;
              const info = formatearFechaAR(p.kickoff_at);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => cambiarFecha(p.number)}
                  className="flex w-full items-center justify-between px-4 py-2 text-left"
                  style={{
                    background: activo ? "rgba(242,182,50,0.1)" : "transparent",
                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <div>
                    <div
                      className="text-sm font-semibold"
                      style={{ color: activo ? "var(--gold)" : "var(--tx)" }}
                    >
                      Fecha {p.number}
                    </div>
                    <div className="text-[10px]" style={{ color: "var(--dim)" }}>
                      {DIAS_SEMANA[info.diaSemana]} {info.dia}{" "}
                      {MESES_CORTOS[info.mes]}
                    </div>
                  </div>
                  {activo && (
                    <span className="text-xs" style={{ color: "var(--gold)" }}>
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="contents lg:col-start-1 lg:block">
        {/* Podio DT de la fecha */}
        {podio.length > 0 && (
          <div className="order-2">
          <div className="bebas mt-6 px-4 text-xl tracking-wider">
            🏆 DT DE LA FECHA
          </div>
          <div
            className={`podio-dt-carousel mt-3 ${podio.length === 1 ? "podio-dt-carousel-single" : ""}`}
            role="region"
            aria-label="Cartas de los DTs ganadores"
            tabIndex={0}
          >
            {podio.map((dt, index) => {
              const posicion = index === 0 ? 1 : index === 1 ? 2 : 3;
              return (
                <PodioDT
                  key={dt.member_id}
                  dt={dt}
                  posicion={posicion}
                  fecha={partidoActual.number}
                  fechaTexto={fechaTexto}
                  onClick={() => setDtSeleccionado(dt)}
                />
              );
            })}
          </div>
          <p className="mt-2 text-center text-[11px]" style={{ color: "var(--dim)" }}>
            <span className="md:hidden">
              Deslizá para ver las otras cartas · tocá una para ver el equipo
            </span>
            <span className="hidden md:inline">
              Tocá una carta para ver el equipo armado
            </span>
          </p>
          </div>
        )}

      {dtSeleccionado && (
        <section
          aria-labelledby="equipo-dt-titulo"
          className="order-3 mx-1 mt-4 rounded-2xl p-4"
          style={{
            background: "var(--g1)",
            border: "1px solid rgba(255,255,255,0.12)",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="equipo-dt-titulo" className="bebas text-xl tracking-wider">
                EQUIPO DE <NombreMiembro alias={dtSeleccionado.alias} realName={dtSeleccionado.real_name} />
              </h2>
              <p className="text-xs" style={{ color: "var(--dim)" }}>
                Fecha {partidoActual.number} ·{" "}
                {formatearPuntos(dtSeleccionado.points)} puntos
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDtSeleccionado(null)}
              aria-label="Cerrar equipo"
              className="rounded-lg px-2 py-1 text-lg"
              style={{ color: "var(--dim)" }}
            >
              ×
            </button>
          </div>

          {dtSeleccionado.picks_count > 0 ? (
            <div className="mt-3 -mx-4">
              <CanchaEquipo
                titulares={dtSeleccionado.equipo.titulares.map((jugador) => ({
                  ...jugador,
                  integranteEquipoIdeal: idsEquipoIdeal.has(
                    jugador.member_id
                  ),
                  illustrationUrl: getPlayerAvatarUrl(jugador.alias),
                }))}
                suplente={
                  dtSeleccionado.equipo.suplente
                    ? {
                        ...dtSeleccionado.equipo.suplente,
                        integranteEquipoIdeal: idsEquipoIdeal.has(
                          dtSeleccionado.equipo.suplente.member_id
                        ),
                        illustrationUrl: getPlayerAvatarUrl(
                          dtSeleccionado.equipo.suplente.alias
                        ),
                      }
                    : null
                }
                suplentePuntosMitad
                cartasEquipoDT
                maxWidth="100%"
                fecha={partidoActual.number}
                fechaTexto={fechaTexto}
              />
            </div>
          ) : (
            <p
              className="mt-4 rounded-xl p-4 text-center text-sm"
              style={{ background: "var(--g2)", color: "var(--dim)" }}
            >
              No hay jugadores registrados en este equipo.
            </p>
          )}
        </section>
      )}

      {/* Tabla de los DT de la fecha */}
      <div className="order-5">
        <div className="bebas mt-4 px-4 text-xl tracking-wider">
          TABLA DE LOS DT DE LA FECHA ({dts.length})
        </div>
        <div className="mt-1">
          {dts.map((dt, index) => {
            const posicion = index === 0 ? 1 : index === 1 ? 2 : index === 2 ? 3 : null;
            return <FilaDT key={dt.member_id} dt={dt} posicion={posicion} />;
          })}
          {dts.length === 0 && (
            <p className="px-4 py-3 text-xs" style={{ color: "var(--dim)" }}>
              No hay puntajes de DT registrados esta fecha.
            </p>
          )}
        </div>
      </div>
      </div>
      <div className="contents lg:col-start-2 lg:block">
      {/* Cancha con el Equipo Ideal */}
      {equipoIdeal.length > 0 && (
        <div className="order-4">
          <div className="bebas mt-6 px-4 text-xl tracking-wider">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/cards/medalla-equipo-ideal.png"
              alt=""
              aria-hidden="true"
              className="mr-1 inline-block h-5 w-3 object-contain align-middle"
            />
            EQUIPO IDEAL
          </div>
          <p className="px-4 text-[11px]" style={{ color: "var(--dim)" }}>
            Los {equipoIdeal.length} mejores de la fecha
          </p>
          <div className="mx-auto mt-3 px-1">
            <CanchaEquipo
              titulares={equipoIdeal.map((j) => ({
                member_id: j.member_id,
                alias: j.alias,
                real_name: j.real_name,
                photo_url: j.photo_url,
                points: j.points,
                items: j.items,
                illustrationUrl: getPlayerAvatarUrl(j.alias),
              }))}
              cartasEquipoIdeal
              maxWidth="100%"
              fecha={partidoActual.number}
              fechaTexto={fechaTexto}
            />
          </div>
        </div>
      )}
      {/* Todos los jugadores */}
      <div className="order-6">
      <div className="bebas mt-6 px-4 text-xl tracking-wider">
        TABLA DE TODOS LOS JUGADORES DE LA FECHA ({jugadores.length})
      </div>
      <div className="mt-1">
        {jugadores.map((j) => (
          <FilaJugador
            key={j.member_id}
            j={j}
            enIdeal={idsEquipoIdeal.has(j.member_id)}
          />
        ))}
        {jugadores.length === 0 && (
          <p className="px-4 py-3 text-xs" style={{ color: "var(--dim)" }}>
            Nadie sumó puntos esta fecha.
          </p>
        )}
      </div>
      </div>
      </div>

    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// Podio DT
// ────────────────────────────────────────────────────────────────
function PodioDT({
  dt,
  posicion,
  fecha,
  fechaTexto,
  onClick,
}: {
  dt: DTResultado;
  posicion: 1 | 2 | 3;
  fecha: number;
  fechaTexto: string;
  onClick: () => void;
}) {
  const illustrationUrl = getDTAvatarUrl(dt.alias);
  const medalla = posicion === 1 ? "oro" : posicion === 2 ? "plata" : "bronce";

  return (
    <div className={`podio-dt-card podio-dt-card-${medalla}`}>
      <CartaDT
        nombre={dt.real_name}
        alias={dt.alias}
        photoUrl={dt.photo_url}
        puntos={dt.points}
        posicion={posicion}
        fecha={fecha}
        fechaTexto={fechaTexto}
        titulares={dt.equipo.titulares}
        suplente={dt.equipo.suplente}
        illustrationUrl={illustrationUrl}
        illustrationVariant={
          illustrationUrl === "/dt-avatars/charly-novoa.png"
            ? "charly-dt"
            : undefined
        }
        onClick={onClick}
      />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// Fila de jugador
// ────────────────────────────────────────────────────────────────
function FilaJugador({
  j,
  enIdeal,
}: {
  j: JugadorResultado;
  enIdeal: boolean;
}) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-2"
      style={{
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        background: enIdeal ? "rgba(242,182,50,0.08)" : undefined,
      }}
    >
      <Avatar alias={j.alias} photoUrl={j.photo_url} size={36} />
      {enIdeal && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/cards/medalla-equipo-ideal.png"
          alt="Integró el Equipo Ideal"
          className="h-[22px] w-[14px] shrink-0 object-contain"
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold"><NombreMiembro alias={j.alias} realName={j.real_name} /></span>
          {j.is_invitado && (
            <span
              className="rounded-full px-1.5 py-0.5 text-[9px] font-bold"
              style={{ background: "var(--or)", color: "#fff" }}
            >
              INV
            </span>
          )}
        </div>
        {j.items.length > 0 ? (
          <div className="truncate text-[11px]" style={{ color: "var(--dim)" }}>
            {j.items.map((i) => i.label).join(" · ")}
          </div>
        ) : (
          <div className="text-[11px]" style={{ color: "var(--dim)" }}>
            Sin puntos
          </div>
        )}
      </div>
      <span
        className="bebas text-xl"
        style={{
          color:
            j.points === 0
              ? "var(--dim)"
              : enIdeal
              ? "var(--gold)"
              : "var(--tx)",
        }}
      >
        {j.points}
      </span>
    </div>
  );
}

function FilaDT({
  dt,
  posicion,
}: {
  dt: DTResultado;
  posicion: 1 | 2 | 3 | null;
}) {
  const enPodio = posicion !== null;
  const nombreMedalla =
    posicion === 1 ? "oro" : posicion === 2 ? "plata" : posicion === 3 ? "bronce" : null;

  return (
    <div
      className="flex items-center gap-3 px-4 py-2"
      style={{
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        background: enPodio ? "rgba(242,182,50,0.08)" : undefined,
      }}
    >
      <Avatar alias={dt.alias} photoUrl={dt.photo_url} size={36} />
      {nombreMedalla && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/cards/medalla-${nombreMedalla}.png`}
          alt={`Medalla de ${nombreMedalla}`}
          className="h-6 w-4 shrink-0 object-contain"
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold"><NombreMiembro alias={dt.alias} realName={dt.real_name} /></div>
        <div className="text-[11px]" style={{ color: "var(--dim)" }}>
          {dt.picks_count > 0
            ? `Equipo armado · ${dt.picks_count} jugadores`
            : "Sin equipo armado"}
        </div>
      </div>
      <span
        className="bebas text-xl"
        style={{ color: enPodio ? "var(--gold)" : "var(--tx)" }}
      >
        {formatearPuntos(dt.points)}
      </span>
    </div>
  );
}
