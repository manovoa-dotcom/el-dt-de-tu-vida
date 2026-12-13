"use client";

import type { CSSProperties } from "react";
import Avatar from "./Avatar";

export type JugadorCartaDT = {
  member_id: string;
  alias: string;
  photo_url: string | null;
  points: number;
};

export type ItemCartaDT = {
  label: string;
  points: number;
  iconUrl?: string;
};

type Props = {
  nombre: string;
  alias: string;
  photoUrl: string | null;
  puntos: number;
  valorMercado?: number;
  puntosTabla?: number;
  posicionTabla?: number | null;
  cantidadMedallasEquipoIdeal?: number;
  posicion: 1 | 2 | 3;
  rankingPosition?: number;
  fecha: number;
  fechaTexto: string;
  footerTitle?: string;
  titulares: JugadorCartaDT[];
  suplente: JugadorCartaDT | null;
  items?: ItemCartaDT[];
  medallaEquipoIdeal?: boolean;
  sinMedalla?: boolean;
  cotizacionDestacada?: boolean;
  rankingCard?: boolean;
  rankingCardTitle?: string;
  illustrationUrl?: string | null;
  illustrationVariant?: "player" | "charly-dt";
  etiqueta?: string;
  onClick?: () => void;
};

const MEDALLAS = {
  1: { label: "ORO", clase: "oro", archivo: "medalla-oro.png" },
  2: { label: "PLATA", clase: "plata", archivo: "medalla-plata.png" },
  3: { label: "BRONCE", clase: "bronce", archivo: "medalla-bronce.png" },
};

export default function CartaDT({
  nombre,
  alias,
  photoUrl,
  puntos,
  valorMercado,
  puntosTabla,
  posicionTabla,
  cantidadMedallasEquipoIdeal,
  posicion,
  rankingPosition,
  fecha,
  fechaTexto,
  footerTitle,
  titulares,
  suplente,
  items,
  medallaEquipoIdeal = false,
  sinMedalla = false,
  cotizacionDestacada = false,
  rankingCard = false,
  rankingCardTitle,
  illustrationUrl,
  illustrationVariant,
  etiqueta,
  onClick,
}: Props) {
  const medalla = medallaEquipoIdeal
    ? {
        label: "EQUIPO IDEAL",
        clase: "ideal",
        archivo: "medalla-equipo-ideal.png",
      }
    : MEDALLAS[posicion];
  const equipo = [
    ...titulares.map((jugador) => ({
      ...jugador,
      rol: "T",
      puntosMostrados: jugador.points,
    })),
    ...(suplente
      ? [
          {
            ...suplente,
            rol: "S",
            puntosMostrados: suplente.points / 2,
          },
        ]
      : []),
  ]
    .sort((a, b) => b.puntosMostrados - a.puntosMostrados)
    .slice(0, 6);
  const mostrarTablaGeneral =
    puntosTabla !== undefined &&
    posicionTabla !== undefined &&
    cantidadMedallasEquipoIdeal !== undefined;
  const mostrarCotizacionDestacada = mostrarTablaGeneral || cotizacionDestacada;
  const rankingPlayerCard = rankingCard && illustrationVariant === "player";
  const rankingTitleCentered = rankingCardTitle !== undefined;
  const rankingPlayerCardDensity =
    !rankingPlayerCard || (items?.length ?? 0) < 6
      ? ""
      : (items?.length ?? 0) > 9
        ? " carta-dt-ranking-jugador-supercompacta"
        : " carta-dt-ranking-jugador-compacta";
  const itemsTop = rankingPlayerCard
    ? "55.5%"
    : rankingCard
      ? "62%"
      : items !== undefined
        ? "55%"
        : valorMercado !== undefined
          ? "58%"
          : "50%";
  const ariaLabel = medallaEquipoIdeal
    ? `Carta de ${alias}, ${puntos} puntos, Equipo Ideal.`
    : sinMedalla
      ? `Carta de ${nombre || alias}${valorMercado !== undefined ? `, cotización $${formatPoints(valorMercado)}` : ""}, ${puntos} puntos${rankingPosition !== undefined ? `, puesto #${rankingPosition}` : ""}${footerTitle ? `, ${footerTitle}` : ""}, con detalle de ítems.`
      : `Ver equipo de ${alias}, ${puntos} puntos, ${medalla.label}. El suplente suma la mitad de sus puntos.`;
  const illustrationVariantClass =
    illustrationVariant === "player"
      ? " carta-dt-avatar-ilustracion-jugador"
      : illustrationVariant === "charly-dt"
        ? " carta-dt-avatar-ilustracion-charly-dt"
        : "";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`carta-dt${rankingPlayerCard ? " carta-dt-ranking-jugador" : ""}${rankingTitleCentered ? " carta-dt-ranking-equipo-temporada" : ""}${rankingPlayerCardDensity}`}
      aria-label={ariaLabel}
      style={
        {
          "--carta-medalla": medalla.label,
          "--medalla-clase": medalla.clase,
        } as CSSProperties
      }
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "url('/cards/carta-fondo.png')",
          backgroundPosition: "center",
          backgroundSize: "100% 100%",
          backgroundRepeat: "no-repeat",
        }}
      />

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="carta-dt-logo"
        src="/cards/logo.png"
        alt="El DT de tu vida"
      />

      <div
        className={
          illustrationUrl
            ? `carta-dt-avatar carta-dt-avatar-ilustracion${illustrationVariantClass}`
            : "carta-dt-avatar carta-dt-avatar-fallback"
        }
      >
        {illustrationUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={illustrationUrl} alt={nombre || alias} />
        ) : (
          <div className="carta-dt-avatar-circulo">
            {photoUrl ? (
              <Avatar
                alias={nombre || alias}
                photoUrl={photoUrl}
                size={68}
                ringColor="rgba(255,255,255,0.85)"
              />
            ) : (
              <div className="carta-dt-avatar-escudo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/cards/escudo-juego.png" alt="Escudo del juego" />
              </div>
            )}
          </div>
        )}
      </div>

      {!sinMedalla && (
        <div className="absolute right-[11%] top-[14%] z-10 text-center">
          <div
            className={`carta-dt-medalla carta-dt-medalla-${medalla.clase}`}
            aria-label={`Medalla de ${medalla.label}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/cards/${medalla.archivo}`}
              alt={`Medalla de ${medalla.label}`}
            />
          </div>
        </div>
      )}

      <div
        className={`absolute left-[42%] right-[11%] ${rankingTitleCentered ? "top-[40%]" : rankingPlayerCard ? "top-[34.5%]" : "top-[37%]"} z-10 text-right`}
      >
        <div className="carta-dt-nombre">{nombre || "DT"}</div>
        <div className="carta-dt-alias">{alias}</div>
        {etiqueta && !rankingCard && (
          <div className="carta-dt-etiqueta">{etiqueta}</div>
        )}
      </div>

      {(etiqueta || rankingCardTitle) && rankingCard && (
        <div
          className={`absolute left-[11%] right-[11%] ${rankingPlayerCard && !rankingTitleCentered ? "top-[44.5%]" : "top-[52%]"} z-10`}
        >
          <div className="carta-dt-etiqueta-ranking">
            <span
              className={`carta-dt-etiqueta-ranking-titulo${rankingPlayerCard && !rankingTitleCentered ? " carta-dt-etiqueta-ranking-titulo-jugador" : ""}${rankingTitleCentered ? " carta-dt-etiqueta-ranking-titulo-temporada" : ""}`}
            >
              {rankingTitleCentered ? (
                rankingCardTitle
              ) : rankingPlayerCard ? (
                <>
                  <span>JUGADOR</span>
                  <small>TEMPORADA</small>
                </>
              ) : (
                etiqueta
              )}
            </span>
            {!rankingTitleCentered && rankingPosition !== undefined && (
              <span className="carta-dt-etiqueta-ranking-puesto">
                #{rankingPosition}
              </span>
            )}
          </div>
        </div>
      )}

      <div
        className="absolute left-[11%] right-[11%] z-10"
        style={{ top: itemsTop }}
      >
        <div className="carta-dt-jugadores">
          {items
            ? items.map((item, index) => (
                <div
                  className={`carta-dt-jugador carta-dt-item${item.iconUrl ? " carta-dt-item-con-icono" : ""}`}
                  key={`${item.label}-${index}`}
                >
                  {item.iconUrl ? (
                    <span className="flex min-w-0 items-center gap-[1cqw]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.iconUrl}
                        alt=""
                        aria-hidden="true"
                        className="h-[8cqw] w-[5cqw] shrink-0 object-contain"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                  ) : (
                    <span className="truncate">{item.label}</span>
                  )}
                  <b>{formatPoints(item.points)}</b>
                </div>
              ))
            : equipo.map((jugador, index) => (
                <div
                  className="carta-dt-jugador"
                  key={`${jugador.rol}-${jugador.member_id}`}
                >
                  <span className="carta-dt-posicion">{index + 1}</span>
                  <span className="carta-dt-rol">
                    {jugador.rol === "S" ? "S½" : "T"}
                  </span>
                  <span className="truncate">{jugador.alias}</span>
                  <b>{formatPoints(jugador.puntosMostrados)}</b>
                </div>
              ))}
        </div>
      </div>

      {mostrarTablaGeneral && (
        <div
          className="carta-dt-estadisticas-generales absolute left-[11%] right-[11%] z-10"
        >
          <div><span>Ranking General</span><b>{posicionTabla ? `#${posicionTabla}` : "—"}</b></div>
          <div><span>Pts Ranking General</span><b>{formatPoints(puntosTabla)}</b></div>
          <div>
            <span className="flex items-center gap-[1cqw]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/cards/medalla-equipo-ideal.png"
                alt=""
                aria-hidden="true"
                className="h-[12cqw] w-[8cqw] object-contain"
              />
              Equipo Ideal
            </span>
            <b>{cantidadMedallasEquipoIdeal}</b>
          </div>
        </div>
      )}

      {valorMercado !== undefined && (
        <div
          className={`absolute left-[11%] right-[11%] top-[52%] z-10 flex items-center justify-between rounded-[2cqw] bg-[rgba(7,25,15,0.62)] px-[2cqw] py-[1cqw] text-white${mostrarCotizacionDestacada ? " carta-dt-cotizacion-destacada" : ""}`}
          style={{ top: mostrarCotizacionDestacada ? "80%" : undefined }}
        >
          {mostrarCotizacionDestacada ? (
            <div className="carta-dt-cotizacion-textos">
              <span>Cotización</span>
              <small>Fecha {fecha}</small>
            </div>
          ) : (
            <span className="text-[5cqw] font-bold uppercase tracking-wide text-[var(--gold)]">
              Valor de mercado
            </span>
          )}
          <b className="font-[var(--font-bebas)] text-[8cqw] leading-none text-[var(--gold)]">
            {mostrarCotizacionDestacada ? "$" : ""}{formatPoints(valorMercado)}
          </b>
        </div>
      )}

      {!mostrarTablaGeneral && (
      <div className="carta-dt-footer absolute bottom-[6.5%] left-[11%] right-[11%] z-10 flex items-end justify-between">
        <div className="text-left">
          {footerTitle ? (
            <div className="carta-dt-fecha">{footerTitle}</div>
          ) : (
            <>
              <div className="carta-dt-fecha">FECHA {fecha}</div>
              <div className="carta-dt-dia">{fechaTexto}</div>
            </>
          )}
        </div>
        <div className="flex items-baseline gap-[5%]">
          <span className="carta-dt-puntos-label">pts</span>
          <span className="carta-dt-puntos">{puntos}</span>
        </div>
      </div>
      )}
    </button>
  );
}

function formatPoints(points: number): string {
  return new Intl.NumberFormat("es-AR", {
    maximumFractionDigits: 1,
  }).format(points);
}
