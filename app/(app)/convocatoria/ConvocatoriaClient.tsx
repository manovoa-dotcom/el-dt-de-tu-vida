"use client";

import { useState, useEffect, useTransition, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import CanchaEquipo, { type JugadorCancha } from "@/components/CanchaEquipo";
import NombreMiembro from "@/components/NombreMiembro";
import { formatMemberDisplayName } from "@/lib/member-display-name";
import { getPlayerAvatarUrl } from "@/lib/player-avatars";
import type { Fila, MiPick } from "./page";
import {
  anotarse,
  darseDeBaja,
  anotarMiembrosSeleccionados,
  quitarDeConvocatoria,
  moverAEspera,
  subirAConvocados,
  type ActionResult,
} from "./actions";
import { guardarEquipo } from "./equipo-actions";

type Props = {
  matchId: string;
  fecha: number;
  cupo: number;
  anotadosCount: number;
  convocados: Fila[];
  noAnotados: Fila[];
  miEstado: string | null;
  isAdmin: boolean;
  bajaClosesIso: string;
  lugar: string | null;
  miEquipo: MiPick[];
  equiposBloqueados: boolean;
  presupuesto: number | null;
};

type Slot = "titular" | "suplente";
type EstadoGuardado = "idle" | "guardando" | "guardado" | "error";

export default function ConvocatoriaClient({
  matchId,
  fecha,
  cupo,
  anotadosCount,
  convocados,
  noAnotados,
  miEstado,
  isAdmin,
  bajaClosesIso,
  lugar,
  miEquipo,
  equiposBloqueados,
  presupuesto,
}: Props) {

  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);
  const [verUsuarios, setVerUsuarios] = useState(false);
  const [verInvitados, setVerInvitados] = useState(false);
  const [usuariosSel, setUsuariosSel] = useState<Set<string>>(new Set());
  const [invitadosSel, setInvitadosSel] = useState<Set<string>>(new Set());
  const [ajusteSel, setAjusteSel] = useState<Set<string>>(new Set());
  const [esperaSel, setEsperaSel] = useState<Set<string>>(new Set());

  const titularesEsperados = Math.floor(cupo / 2);

  // Separar jugables de los que están en espera
  const jugables = useMemo(
    () =>
      convocados.filter(
        (c) =>
          c.attendance_status === "anotado" ||
          c.attendance_status === "presente"
      ),
    [convocados]
  );
  const enEspera = useMemo(
    () => convocados.filter((c) => c.attendance_status === "lista_espera"),
    [convocados]
  );

  const idsValidos = useMemo(
    () => new Set(jugables.map((c) => c.member_id)),
    [jugables]
  );
  const valoresPorId = useMemo(
    () => new Map(jugables.map((c) => [c.member_id, c.valor])),
    [jugables]
  );

  const picksDelServer = useMemo(() => {
    const m = new Map<string, Slot>();
    for (const p of miEquipo) {
      if (idsValidos.has(p.member_id)) {
        m.set(p.member_id, p.slot);
      }
    }
    return m;
  }, [miEquipo, idsValidos]);

  const [picks, setPicks] = useState<Map<string, Slot>>(picksDelServer);
  const [picksGuardados, setPicksGuardados] = useState<Map<string, Slot>>(
    picksDelServer
  );
  const [estadoGuardado, setEstadoGuardado] = useState<EstadoGuardado>("idle");
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const guardadoRecienteRef = useRef<NodeJS.Timeout | null>(null);

  const serverKey = useMemo(() => {
    const arr = Array.from(picksDelServer.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
    return JSON.stringify(arr);
  }, [picksDelServer]);

  const titulares = useMemo(
    () =>
      Array.from(picks.entries())
        .filter(([, s]) => s === "titular")
        .map(([id]) => id),
    [picks]
  );
  const suplente = useMemo(() => {
    const found = Array.from(picks.entries()).find(([, s]) => s === "suplente");
    return found ? found[0] : null;
  }, [picks]);

  const titularesSet = new Set(titulares);
  const jugadorCanchaPorId = useMemo(() => {
    const jugadores = new Map<string, JugadorCancha>();
    for (const jugador of jugables) {
      jugadores.set(jugador.member_id, {
        member_id: jugador.member_id,
        alias: jugador.alias,
        real_name: jugador.real_name ?? undefined,
        photo_url: jugador.photo_url,
        points: 0,
        valorMercado: jugador.valor,
        puntosTabla: jugador.puntos_tabla,
        posicionTabla: jugador.posicion_tabla,
        cantidadMedallasEquipoIdeal: jugador.medallas_equipo_ideal,
        illustrationUrl: getPlayerAvatarUrl(jugador.alias),
      });
    }
    return jugadores;
  }, [jugables]);
  const jugadoresCancha = titulares
    .map((id) => jugadorCanchaPorId.get(id))
    .filter((jugador): jugador is JugadorCancha => jugador !== undefined);
  const suplenteCancha = suplente
    ? jugadorCanchaPorId.get(suplente) ?? null
    : null;

  const total = useMemo(() => {
    return Array.from(picks.keys()).reduce(
      (sum, id) => sum + (valoresPorId.get(id) ?? 0),
      0
    );
  }, [picks, valoresPorId]);

  const equipoArmado =
    titulares.length === titularesEsperados && suplente !== null;
  const equipoCompleto =
    equipoArmado && (presupuesto === null || total <= presupuesto);
  const titularesFaltantes = Math.max(0, titularesEsperados - titulares.length);
  const porcentajePresupuesto =
    presupuesto !== null && presupuesto > 0
      ? Math.min(100, Math.max(0, (total / presupuesto) * 100))
      : null;

  const hayCambios = useMemo(() => {
    if (picks.size !== picksGuardados.size) return true;
    for (const [k, v] of picks) {
      if (picksGuardados.get(k) !== v) return true;
    }
    return false;
  }, [picks, picksGuardados]);

  // ── AUTOGUARDADO ──
  // Guardamos cada borrador con cambios, aunque todavía esté incompleto.
  useEffect(() => {
    if (equiposBloqueados) return;
    if (!hayCambios) return;
    if (estadoGuardado === "guardando") return;

    const timer = setTimeout(async () => {
      setEstadoGuardado("guardando");
      setErrorGuardado(null);

      const arr: MiPick[] = Array.from(picks.entries()).map(
        ([member_id, slot]) => ({ member_id, slot })
      );

      const res = await guardarEquipo(matchId, arr);
      if (res.ok) {
        setPicksGuardados(new Map(picks));
        setEstadoGuardado("guardado");
        if (guardadoRecienteRef.current) clearTimeout(guardadoRecienteRef.current);
        guardadoRecienteRef.current = setTimeout(() => {
          setEstadoGuardado("idle");
        }, 2000);
      } else {
        setEstadoGuardado("error");
        setErrorGuardado(res.error ?? "Error al guardar");
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [picks, hayCambios, estadoGuardado, equiposBloqueados, matchId]);

  function toggleTitular(id: string) {
    if (equiposBloqueados) return;
    const siguiente = new Map(picks);
    if (siguiente.get(id) === "titular") {
      siguiente.delete(id);
    } else {
      let count = 0;
      for (const [, slot] of siguiente) if (slot === "titular") count++;
      if (count >= titularesEsperados) return;
      siguiente.set(id, "titular");
    }

    const nuevoTotal = Array.from(siguiente.keys()).reduce(
      (sum, memberId) => sum + (valoresPorId.get(memberId) ?? 0),
      0
    );
    if (
      presupuesto !== null &&
      nuevoTotal > presupuesto &&
      nuevoTotal > total
    ) {
      const jugador = jugables.find((c) => c.member_id === id);
      setToast(
        `No podés seleccionar a ${jugador?.alias ?? "este jugador"}: no te alcanza el presupuesto (${nuevoTotal}/${presupuesto})`
      );
      setTimeout(() => setToast(null), 3000);
      return;
    }

    setPicks(siguiente);
  }

  function toggleSuplente(id: string) {
    if (equiposBloqueados) return;
    if (titularesSet.has(id)) return;
    const siguiente = new Map(picks);
    if (siguiente.get(id) === "suplente") {
      siguiente.delete(id);
    } else {
      for (const [memberId, slot] of siguiente) {
        if (slot === "suplente") siguiente.delete(memberId);
      }
      siguiente.set(id, "suplente");
    }

    const nuevoTotal = Array.from(siguiente.keys()).reduce(
      (sum, memberId) => sum + (valoresPorId.get(memberId) ?? 0),
      0
    );
    if (
      presupuesto !== null &&
      nuevoTotal > presupuesto &&
      nuevoTotal > total
    ) {
      const jugador = jugables.find((c) => c.member_id === id);
      setToast(
        `No podés seleccionar a ${jugador?.alias ?? "este jugador"}: no te alcanza el presupuesto (${nuevoTotal}/${presupuesto})`
      );
      setTimeout(() => setToast(null), 3000);
      return;
    }

    setPicks(siguiente);
  }

  function ejecutarAnotacion(fn: () => Promise<ActionResult>) {
    startTransition(async () => {
      const res = await fn();
      setToast(res.ok ? res.message ?? "Listo" : res.error ?? "Error");
      setTimeout(() => setToast(null), 2500);
      router.refresh();
    });
  }

  // Invitados
  const invitadosAnotados = jugables.filter((c) => c.is_invitado);
  const invitadosNoAnotados = noAnotados.filter((c) => c.is_invitado);
  const todosInvitados = [...invitadosAnotados, ...invitadosNoAnotados];
  const mostrarInvitados = isAdmin && todosInvitados.length > 0;
  const usuariosAnotados = jugables.filter((c) => c.tieneCuenta && !c.is_invitado);
  const usuariosNoAnotados = noAnotados.filter((c) => c.tieneCuenta && !c.is_invitado);
  const todosUsuarios = [...usuariosAnotados, ...usuariosNoAnotados];
  const mostrarUsuarios = isAdmin && todosUsuarios.length > 0;

  const libres = cupo - anotadosCount;
  const seleccionadosCount = invitadosSel.size;
  const puedeSeleccionarMas = seleccionadosCount < libres;

  function toggleInvitado(id: string) {
    setInvitadosSel((prev) => {
      const copia = new Set(prev);
      if (copia.has(id)) copia.delete(id);
      else {
        if (copia.size >= libres) return prev;
        copia.add(id);
      }
      return copia;
    });
  }

  function toggleUsuario(id: string) {
    setUsuariosSel((prev) => {
      const copia = new Set(prev);
      if (copia.has(id)) copia.delete(id);
      else {
        if (copia.size >= libres) return prev;
        copia.add(id);
      }
      return copia;
    });
  }

  function anotarSeleccionados() {
    const ids = Array.from(invitadosSel);
    if (ids.length === 0) return;
    startTransition(async () => {
      const res = await anotarMiembrosSeleccionados(matchId, ids);
      if (res.ok) {
        setToast(res.message ?? "Invitados anotados");
        setInvitadosSel(new Set());
      } else {
        setToast(res.error ?? "Error");
      }
      setTimeout(() => setToast(null), 2500);
      router.refresh();
    });
  }

  function anotarUsuariosSeleccionados() {
    const ids = Array.from(usuariosSel);
    if (ids.length === 0) return;
    startTransition(async () => {
      const res = await anotarMiembrosSeleccionados(matchId, ids);
      setToast(res.ok ? res.message ?? "Usuarios anotados" : res.error ?? "Error");
      if (res.ok) setUsuariosSel(new Set());
      setTimeout(() => setToast(null), 2500);
      router.refresh();
    });
  }

  function quitar(memberId: string, alias: string) {
    startTransition(async () => {
      const res = await quitarDeConvocatoria(matchId, memberId);
      setToast(res.ok ? `${alias} quitado del partido` : res.error ?? "Error");
      setTimeout(() => setToast(null), 2500);
      router.refresh();
    });
  }

  // Ajuste de desbalance
  const desbalance = anotadosCount - cupo;
  const ajusteCompleto = ajusteSel.size === desbalance;

  function toggleAjuste(id: string) {
    setAjusteSel((prev) => {
      const copia = new Set(prev);
      if (copia.has(id)) copia.delete(id);
      else {
        if (copia.size >= desbalance) return prev;
        copia.add(id);
      }
      return copia;
    });
  }

  function confirmarAjuste() {
    const ids = Array.from(ajusteSel);
    if (ids.length !== desbalance) return;
    startTransition(async () => {
      const res = await moverAEspera(matchId, ids);
      if (res.ok) {
        setToast(res.message ?? "Listo");
        setAjusteSel(new Set());
      } else {
        setToast(res.error ?? "Error");
      }
      setTimeout(() => setToast(null), 2500);
      router.refresh();
    });
  }

  // Subir de espera
  function toggleEspera(id: string) {
    setEsperaSel((prev) => {
      const copia = new Set(prev);
      if (copia.has(id)) copia.delete(id);
      else {
        if (copia.size >= libres) return prev;
        copia.add(id);
      }
      return copia;
    });
  }

  function subirSeleccionados() {
    const ids = Array.from(esperaSel);
    if (ids.length === 0 || ids.length > libres) return;
    startTransition(async () => {
      const res = await subirAConvocados(matchId, ids);
      if (res.ok) {
        setToast(res.message ?? "Listo");
        setEsperaSel(new Set());
      } else {
        setToast(res.error ?? "Error");
      }
      setTimeout(() => setToast(null), 2500);
      router.refresh();
    });
  }

  const completo = anotadosCount >= cupo;
  const bajaCerrada = new Date() > new Date(bajaClosesIso);
  const yoAnotado = miEstado === "anotado" || miEstado === "presente";
  const yoEspera = miEstado === "lista_espera";

  // Texto del indicador de guardado
  let textoEstado = "";
  if (equiposBloqueados) textoEstado = "🔒 Equipos cerrados";
  else if (estadoGuardado === "guardando") textoEstado = "Guardando...";
  else if (estadoGuardado === "guardado")
    textoEstado = equipoCompleto ? "✓ Equipo completo y guardado" : "✓ Borrador guardado";
  else if (estadoGuardado === "error") textoEstado = `⚠ ${errorGuardado}`;
  else if (presupuesto !== null && total > presupuesto) {
    textoEstado = "Te pasaste del presupuesto";
  } else if (!equipoCompleto) {
    const pendientes = [];
    if (titularesFaltantes > 0) {
      pendientes.push(
        `${titularesFaltantes} titular${titularesFaltantes !== 1 ? "es" : ""}`
      );
    }
    if (!suplente) pendientes.push("1 suplente");
    textoEstado = `Borrador · falta${pendientes.length === 1 ? "" : "n"} ${pendientes.join(" y ")}`;
  }

  return (
    <div key={serverKey}>
      {toast && (
        <div
          className="fixed left-3 right-3 top-4 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-center text-sm font-bold shadow-2xl"
          style={{ background: "var(--gold)", color: "#12261c" }}
        >
          {toast}
        </div>
      )}

      {/* Alerta: desbalance */}
      {desbalance > 0 && (
        <div
          className="mx-3 mt-3 rounded-2xl p-4"
          style={{
            background: "rgba(226,59,77,0.15)",
            border: "1px solid rgba(226,59,77,0.5)",
          }}
        >
          <div className="flex items-start gap-3">
            <span className="text-2xl">⚠️</span>
            <div className="min-w-0 flex-1">
              <div className="bebas text-lg tracking-wide" style={{ color: "var(--red)" }}>
                CONVOCATORIA DESBALANCEADA
              </div>
              <p className="mt-1 text-xs" style={{ color: "var(--tx)" }}>
                Hay <b>{anotadosCount}</b> anotados pero el cupo es <b>{cupo}</b>.
                {isAdmin
                  ? ` Elegí quién${desbalance !== 1 ? "es" : ""} baja${desbalance !== 1 ? "n" : ""} a lista de espera (${desbalance}).`
                  : " El admin tiene que resolverlo."}
              </p>
            </div>
          </div>

          {isAdmin && (
            <>
              <div className="mt-3">
                {jugables.map((c) => {
                  const sel = ajusteSel.has(c.member_id);
                  const bloqueado = !sel && ajusteSel.size >= desbalance;
                  return (
                    <button
                      key={c.member_id}
                      type="button"
                      onClick={() => toggleAjuste(c.member_id)}
                      disabled={bloqueado}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition"
                      style={{
                        background: sel ? "rgba(226,59,77,0.15)" : "transparent",
                        opacity: bloqueado ? 0.4 : 1,
                        marginTop: 4,
                      }}
                    >
                      <Avatar alias={c.alias} photoUrl={c.photo_url} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium"><NombreMiembro alias={c.alias} realName={c.real_name} /></div>
                      </div>
                      <span
                        className="flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[11px] font-bold transition"
                        style={{
                          borderColor: sel ? "var(--red)" : "rgba(255,255,255,0.25)",
                          background: sel ? "var(--red)" : "transparent",
                          color: sel ? "#fff" : "transparent",
                        }}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={confirmarAjuste}
                disabled={!ajusteCompleto || isPending}
                className="mt-3 w-full rounded-xl py-2 text-xs font-bold transition"
                style={{
                  background: ajusteCompleto ? "var(--red)" : "rgba(226,59,77,0.4)",
                  color: "#fff",
                  cursor: ajusteCompleto && !isPending ? "pointer" : "not-allowed",
                }}
              >
                {isPending
                  ? "Moviendo..."
                  : ajusteCompleto
                  ? `Mover ${desbalance} a lista de espera`
                  : `Elegí ${desbalance - ajusteSel.size} más`}
              </button>
            </>
          )}
        </div>
      )}

      {/* Aviso: el borrador se guarda aunque el equipo esté incompleto */}
      {!equipoArmado && !equiposBloqueados && (
        <div
          className="mx-3 mt-3 rounded-2xl p-4"
          style={{
            background: "rgba(242,182,50,0.15)",
            border: "1px solid rgba(242,182,50,0.5)",
          }}
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">💾</span>
            <div className="min-w-0 flex-1">
              <div
                className="bebas text-base tracking-wider"
                style={{ color: "var(--gold)" }}
              >
                BORRADOR DEL EQUIPO
              </div>
              <p className="mt-1 text-xs" style={{ color: "var(--tx)" }}>
                Tus selecciones se guardan automáticamente. Para completar el
                equipo necesitás {titularesEsperados} titulares y 1 suplente.
              </p>
            </div>
          </div>
        </div>
      )}



      {/* Aviso: te pasaste del presupuesto */}
      {presupuesto !== null && total > presupuesto && !equiposBloqueados && (
        <div
          className="mx-3 mt-3 rounded-2xl p-4"
          style={{
            background: "rgba(226,59,77,0.2)",
            border: "2px solid var(--red)",
            animation: "highlightPulse 1.8s ease-in-out infinite",
          }}
        >
          <div className="flex items-center gap-3">
            <span className="text-3xl">🚨</span>
            <div className="min-w-0 flex-1">
              <div
                className="bebas text-lg tracking-wider"
                style={{ color: "var(--red)" }}
              >
                TE PASASTE DEL PRESUPUESTO
              </div>
              <p className="mt-1 text-xs font-bold" style={{ color: "var(--tx)" }}>
                Gastaste <b>{total}</b> pero el máximo es <b>{presupuesto}</b>.
                Sacá <b>{total - presupuesto}</b> de valor para poder guardar.
              </p>
            </div>
          </div>
        </div>
      )}




      {/* Barra MI EQUIPO */}
            
      <div className="lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)] lg:items-start lg:gap-6 lg:px-3">
      {/* Card del partido: en escritorio queda en la columna de Convocados */}
      <div
        className="mx-3 mt-3 rounded-2xl p-4 lg:col-start-1 lg:row-start-1 lg:mx-0 lg:mt-0"
        style={{ background: "var(--g1)", border: "1px solid rgba(255,255,255,0.06)" }}
      >
        {lugar && (
          <div className="text-xs" style={{ color: "var(--dim)" }}>
            📍 {lugar}
          </div>
        )}
        <div className="mt-2 flex items-center justify-between">
          <div>
            <div className="text-xs" style={{ color: "var(--dim)" }}>
              Convocados
            </div>
            <div className="bebas text-3xl">
              {anotadosCount} / {cupo}
            </div>
          </div>
          <span
            className="rounded-full px-3 py-1 text-xs font-bold"
            style={{
              background: completo ? "rgba(238,90,42,0.2)" : "rgba(242,182,50,0.2)",
              color: completo ? "var(--or)" : "var(--gold)",
            }}
          >
            {completo ? "Completo" : "Abierto"}
          </span>
        </div>
        <div className="my-3 h-2 rounded-full" style={{ background: "rgba(255,255,255,0.1)" }}>
          <div
            className="h-full rounded-full transition"
            style={{
              background: completo ? "var(--or)" : "var(--gold)",
              width: `${Math.min(100, (anotadosCount / cupo) * 100)}%`,
            }}
          />
        </div>
        <div className="text-xs" style={{ color: "var(--dim)" }}>
          {bajaCerrada ? "🔒 Ventana de baja cerrada" : "Bajas sin sanción hasta 3 h antes del partido"}
        </div>
        {!bajaCerrada && (
          <button
            type="button"
            onClick={() =>
              ejecutarAnotacion(() =>
                yoAnotado || yoEspera ? darseDeBaja(matchId) : anotarse(matchId)
              )
            }
            disabled={isPending}
            className="mt-3 w-full rounded-xl py-3 text-sm font-bold transition disabled:opacity-50"
            style={{
              background: yoAnotado || yoEspera ? "transparent" : "var(--or)",
              color: yoAnotado || yoEspera ? "var(--gold)" : "#fff",
              border: yoAnotado || yoEspera ? "1px solid var(--gold)" : "none",
            }}
          >
            {isPending
              ? "..."
              : yoAnotado
              ? "✓ Estás anotado · Darme de baja"
              : yoEspera
              ? "En lista de espera · Salir"
              : completo
              ? "Anotarme en lista de espera"
              : "Anotarme"}
          </button>
        )}
        <div className="mt-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg px-2 py-3 text-center" style={{ background: "rgba(29,87,68,0.72)" }}>
              <div className="bebas text-2xl leading-none" style={{ color: "var(--gold)" }}>
                {titulares.length}/{titularesEsperados}
              </div>
              <div className="mt-1 text-[11px]" style={{ color: "var(--tx)" }}>Titulares</div>
            </div>
            <div className="rounded-lg px-2 py-3 text-center" style={{ background: "rgba(29,87,68,0.72)" }}>
              <div className="bebas text-2xl leading-none" style={{ color: "var(--gold)" }}>
                {suplente ? 1 : 0}/1
              </div>
              <div className="mt-1 text-[11px]" style={{ color: "var(--tx)" }}>Suplentes</div>
            </div>
            <div className="rounded-lg px-2 py-3 text-center" style={{ background: "rgba(29,87,68,0.72)" }}>
              <div className="bebas text-2xl leading-none" style={{ color: "var(--gold)" }}>
                {presupuesto === null
                  ? "∞"
                  : `$${Math.max(0, presupuesto - total).toLocaleString("es-AR")}`}
              </div>
              <div className="mt-1 text-[11px]" style={{ color: "var(--tx)" }}>
                {presupuesto === null ? "Presupuesto" : "Disponibles"}
              </div>
              {presupuesto !== null && (
                <div className="mt-0.5 whitespace-nowrap text-[12px] font-semibold leading-tight" style={{ color: "var(--tx)" }}>
                  ${total.toLocaleString("es-AR")} de ${presupuesto.toLocaleString("es-AR")}
                </div>
              )}
            </div>
          </div>
          {porcentajePresupuesto !== null && (
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                <span style={{ color: "var(--tx)" }}>Presupuesto utilizado</span>
                <span style={{ color: "var(--gold)" }}>
                  {porcentajePresupuesto.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,0.14)" }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${porcentajePresupuesto}%`, background: "var(--gold)" }} />
              </div>
            </div>
          )}
        </div>
      </div>
      {/* Lista de convocados (jugables) */}
      <section className="mt-4 lg:col-start-1 lg:row-start-2 lg:mt-0">
      <div
        id="onboarding-convocados"
        className="bebas px-4 text-3xl tracking-wider lg:px-0"
      >
        CONVOCADOS ({jugables.length})
      </div>
      <p className="px-4 text-[11px] lg:px-0" style={{ color: "var(--dim)" }}>
        Si un jugador faltó, conserva su última cotización.
      </p>
      <div className="mt-1 overflow-hidden rounded-2xl lg:border lg:border-white/10 lg:bg-white/[0.02]">
        {jugables.map((c) => (
          <FilaConvocado
            key={c.member_id}
            c={c}
            esTitular={titularesSet.has(c.member_id)}
            esSuplente={suplente === c.member_id}
            onToggleTitular={() => toggleTitular(c.member_id)}
            onToggleSuplente={() => toggleSuplente(c.member_id)}
            bloqueado={equiposBloqueados}
          />
        ))}
        {jugables.length === 0 && (
          <p className="px-4 py-3 text-xs" style={{ color: "var(--dim)" }}>
            Nadie se anotó todavía. ¡Sé el primero!
          </p>
        )}
      </div>
      </section>

      {/* Lista de espera */}
      {enEspera.length > 0 && (
        <section className="mt-5 lg:col-start-1 lg:row-start-3">
          <div className="bebas mt-5 px-4 text-xl tracking-wider">
            EN ESPERA ({enEspera.length})
          </div>
          <p className="px-4 text-[11px]" style={{ color: "var(--dim)" }}>
            {isAdmin
              ? `Podés subirlos a convocados si hay lugar (${libres} libre${libres !== 1 ? "s" : ""}).`
              : "Entran automáticamente si alguien se da de baja."}
          </p>
          <div className="mt-1">
            {enEspera.map((c) => (
              <FilaEspera
                key={c.member_id}
                c={c}
                isAdmin={isAdmin}
                hayLugar={libres > 0}
                seleccionado={esperaSel.has(c.member_id)}
                onToggle={() => toggleEspera(c.member_id)}
              />
            ))}
          </div>
          {isAdmin && esperaSel.size > 0 && (
            <div className="mx-3 mt-2">
              <button
                type="button"
                onClick={subirSeleccionados}
                disabled={isPending || esperaSel.size > libres}
                className="w-full rounded-xl py-2 text-xs font-bold transition"
                style={{
                  background:
                    esperaSel.size > libres ? "rgba(238,90,42,0.4)" : "var(--or)",
                  color: "#fff",
                  cursor: esperaSel.size > libres ? "not-allowed" : "pointer",
                }}
              >
                {isPending
                  ? "Subiendo..."
                  : esperaSel.size > libres
                  ? `Solo hay ${libres} lugar${libres !== 1 ? "es" : ""}`
                  : `Subir ${esperaSel.size} a convocados`}
              </button>
            </div>
          )}
        </section>
      )}

      <div className="mx-3 mt-5 min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:mx-0 lg:mt-0">
      <section id="onboarding-mi-equipo" className="min-w-0 rounded-2xl p-4" style={{ background: "var(--g1)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <div className="mb-3">
          <h2 className="bebas text-3xl tracking-wider">MI EQUIPO</h2>
        </div>
        <div className="mt-6 border-t border-white/10 pt-5">
          <CanchaEquipo
            titulares={jugadoresCancha}
            suplente={suplenteCancha}
            cartasEquipoDT
            maxWidth={460}
            fecha={fecha}
          />
          {jugadoresCancha.length === 0 && !suplenteCancha && (
            <p className="mt-3 text-center text-xs" style={{ color: "var(--dim)" }}>
              Elegí titulares y un suplente en “Mi equipo” para ver sus cartas acá.
            </p>
          )}
        </div>
      </section>
      </div>
      </div>

      {/* Usuarios con cuenta, que el admin puede anotar */}
      <div className="mt-5 lg:grid lg:grid-cols-2 lg:gap-5">
      {mostrarUsuarios && (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => setVerUsuarios((v) => !v)}
            className="mt-5 flex w-full items-center gap-2 px-4 py-2 text-left"
          >
            <span className="bebas text-xl tracking-wider">
              USUARIOS ({todosUsuarios.length})
            </span>
            <span className="rounded-full px-1.5 py-0.5 text-[9px] font-bold" style={{ background: "var(--or)", color: "#fff" }}>
              ADMIN
            </span>
            <span className="text-xs transition" style={{ color: "var(--dim)", transform: verUsuarios ? "rotate(180deg)" : "rotate(0)" }}>
              ▼
            </span>
          </button>

          {verUsuarios && (
            <div className="mx-3 mt-1 overflow-hidden rounded-2xl" style={{ background: "var(--g1)" }}>
              <div className="px-4 py-3 text-[11px]" style={{ color: "var(--dim)" }}>
                Seleccioná usuarios con cuenta para anotarlos ({libres} lugar{libres !== 1 ? "es" : ""} libre{libres !== 1 ? "s" : ""}).
              </div>
              {usuariosAnotados.length > 0 && (
                <>
                  <div
                    className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--dim)" }}
                  >
                    Ya anotados
                  </div>
                  {usuariosAnotados.map((c) => (
                    <div
                      key={c.member_id}
                      className="flex items-center gap-3 px-4 py-2"
                      style={{ borderTop: "1px solid rgba(255,255,255,0.04)" }}
                    >
                      <Avatar alias={c.alias} photoUrl={c.photo_url} size={32} />
                      <div className="min-w-0 flex-1 truncate text-sm font-medium">
                        <NombreMiembro alias={c.alias} realName={c.real_name} />
                      </div>
                      <button
                        type="button"
                        onClick={() => quitar(c.member_id, c.alias)}
                        disabled={isPending}
                        className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50"
                        style={{ borderColor: "var(--red)", color: "var(--red)" }}
                      >
                        ✕ Quitar
                      </button>
                    </div>
                  ))}
                </>
              )}
              {usuariosNoAnotados.length > 0 ? (
                <>
                  {usuariosNoAnotados.map((c) => {
                    const sel = usuariosSel.has(c.member_id);
                    const bloqueado = libres <= 0 || (!sel && usuariosSel.size >= libres);
                    return (
                      <button
                        key={c.member_id}
                        type="button"
                        onClick={() => toggleUsuario(c.member_id)}
                        disabled={bloqueado || isPending}
                        className="flex w-full items-center gap-3 px-4 py-2 text-left transition"
                        style={{ background: sel ? "rgba(242,182,50,0.1)" : "transparent", borderTop: "1px solid rgba(255,255,255,0.04)", opacity: bloqueado && !sel ? 0.4 : 1 }}
                      >
                        <Avatar alias={c.alias} photoUrl={c.photo_url} size={32} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium"><NombreMiembro alias={c.alias} realName={c.real_name} /></span>
                        <span className="flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[11px] font-bold" style={{ borderColor: sel ? "var(--gold)" : "rgba(255,255,255,0.25)", background: sel ? "var(--gold)" : "transparent", color: sel ? "#12261c" : "transparent" }}>
                          ✓
                        </span>
                      </button>
                    );
                  })}
                  <div className="p-3">
                    <button
                      type="button"
                      onClick={anotarUsuariosSeleccionados}
                      disabled={usuariosSel.size === 0 || isPending}
                      className="w-full rounded-xl py-2 text-sm font-bold transition disabled:opacity-40"
                      style={{ background: "var(--or)", color: "#fff" }}
                    >
                      {isPending ? "Anotando..." : `Anotar ${usuariosSel.size} usuario${usuariosSel.size !== 1 ? "s" : ""}`}
                    </button>
                  </div>
                </>
              ) : (
                <div className="px-4 pb-4 text-[11px]" style={{ color: "var(--dim)" }}>
                  Todos los usuarios disponibles ya están anotados o en espera.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Invitados */}
      {mostrarInvitados && (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => setVerInvitados((v) => !v)}
            className="mt-5 flex w-full items-center gap-2 px-4 py-2 text-left"
          >
            <span className="bebas text-xl tracking-wider">
              INVITADOS ({todosInvitados.length})
            </span>
            <span
              className="rounded-full px-1.5 py-0.5 text-[9px] font-bold"
              style={{ background: "var(--or)", color: "#fff" }}
            >
              ADMIN
            </span>
            <span
              className="text-xs transition"
              style={{
                color: "var(--dim)",
                transform: verInvitados ? "rotate(180deg)" : "rotate(0)",
              }}
            >
              ▼
            </span>
          </button>

          {verInvitados && (
            <div className="mx-3 mt-1 overflow-hidden rounded-2xl" style={{ background: "var(--g1)" }}>
              <div className="px-4 pt-3 pb-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px]" style={{ color: "var(--dim)" }}>
                    Anotá invitados o quitá los que ya están
                  </div>
                  <div
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      background: libres <= 0 ? "rgba(238,90,42,0.2)" : "rgba(242,182,50,0.15)",
                      color: libres <= 0 ? "var(--or)" : "var(--gold)",
                    }}
                  >
                    {libres <= 0 ? "Cupo completo" : `${libres} libre${libres !== 1 ? "s" : ""}`}
                  </div>
                </div>
              </div>

              {invitadosAnotados.length > 0 && (
                <>
                  <div
                    className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--dim)" }}
                  >
                    Ya anotados
                  </div>
                  {invitadosAnotados.map((c) => (
                    <div
                      key={c.member_id}
                      className="flex items-center gap-3 px-4 py-2"
                      style={{ borderTop: "1px solid rgba(255,255,255,0.04)" }}
                    >
                      <Avatar alias={c.alias} photoUrl={c.photo_url} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium"><NombreMiembro alias={c.alias} realName={c.real_name} /></div>
                      </div>
                      <button
                        type="button"
                        onClick={() => quitar(c.member_id, c.alias)}
                        disabled={isPending}
                        className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50"
                        style={{ borderColor: "var(--red)", color: "var(--red)" }}
                      >
                        ✕ Quitar
                      </button>
                    </div>
                  ))}
                </>
              )}

              {invitadosNoAnotados.length > 0 && (
                <>
                  {invitadosAnotados.length > 0 && (
                    <div
                      className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--dim)" }}
                    >
                      Disponibles
                    </div>
                  )}
                  {invitadosNoAnotados.map((c) => {
                    const sel = invitadosSel.has(c.member_id);
                    const bloqueado = libres <= 0 || (!sel && !puedeSeleccionarMas);
                    return (
                      <button
                        key={c.member_id}
                        type="button"
                        onClick={() => toggleInvitado(c.member_id)}
                        disabled={bloqueado}
                        className="flex w-full items-center gap-3 px-4 py-2 text-left transition"
                        style={{
                          background: sel ? "rgba(242,182,50,0.1)" : "transparent",
                          borderTop: "1px solid rgba(255,255,255,0.04)",
                          opacity: bloqueado && !sel ? 0.4 : 1,
                        }}
                      >
                        <Avatar alias={c.alias} photoUrl={c.photo_url} size={32} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium"><NombreMiembro alias={c.alias} realName={c.real_name} /></div>
                        </div>
                        <span
                          className="flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[11px] font-bold transition"
                          style={{
                            borderColor: sel ? "var(--gold)" : "rgba(255,255,255,0.25)",
                            background: sel ? "var(--gold)" : "transparent",
                            color: sel ? "#12261c" : "transparent",
                          }}
                        >
                          ✓
                        </span>
                      </button>
                    );
                  })}
                </>
              )}

              {invitadosNoAnotados.length === 0 && (
                <div className="px-4 py-3 text-[11px]" style={{ color: "var(--dim)" }}>
                  Todos los invitados ya están anotados.
                </div>
              )}

              {invitadosNoAnotados.length > 0 && (
                <div className="p-3">
                  <button
                    type="button"
                    onClick={anotarSeleccionados}
                    disabled={seleccionadosCount === 0 || isPending}
                    className="w-full rounded-xl py-2 text-sm font-bold transition"
                    style={{
                      background:
                        seleccionadosCount === 0 || isPending
                          ? "rgba(238,90,42,0.4)"
                          : "var(--or)",
                      color: "#fff",
                      cursor:
                        seleccionadosCount === 0 || isPending ? "not-allowed" : "pointer",
                    }}
                  >
                    {isPending
                      ? "Anotando..."
                      : seleccionadosCount === 0
                      ? "Elegí al menos uno"
                      : `Anotar ${seleccionadosCount} invitado${seleccionadosCount !== 1 ? "s" : ""}`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      </div>

    </div>
  );
}

function FilaConvocado({
  c,
  esTitular,
  esSuplente,
  onToggleTitular,
  onToggleSuplente,
  bloqueado,
}: {
  c: Fila;
  esTitular: boolean;
  esSuplente: boolean;
  onToggleTitular: () => void;
  onToggleSuplente: () => void;
  bloqueado: boolean;
}) {
  const [mostrarDetalleCotizacion, setMostrarDetalleCotizacion] = useState(false);

  return (
    <div
      className={`flex ${mostrarDetalleCotizacion ? "items-start" : "items-center"} gap-3 px-4 py-2 transition-colors hover:bg-white/[0.035] lg:gap-4 lg:px-5 lg:py-3`}
      style={{
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        background: c.is_me
          ? "linear-gradient(90deg, rgba(242,182,50,0.15), transparent)"
          : undefined,
      }}
    >
      <Avatar alias={c.alias} photoUrl={c.photo_url} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold"><NombreMiembro alias={c.alias} realName={c.real_name} /></span>
          {c.is_me && (
            <span className="text-[10px]" style={{ color: "var(--gold)" }}>
              · vos
            </span>
          )}
          {c.is_invitado && (
            <span
              className="rounded-full px-1.5 py-0.5 text-[9px] font-bold"
              style={{ background: "var(--or)", color: "#fff" }}
            >
              INV
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px]" style={{ color: "var(--dim)" }}>
          <span>Puntos tabla general: <b style={{ color: "var(--tx)" }}>{c.puntos_tabla}</b></span>
          <span>Posición: <b style={{ color: "var(--tx)" }}>{c.posicion_tabla ? `#${c.posicion_tabla}` : "—"}</b></span>
          <span>Equipo ideal: <b style={{ color: "var(--gold)" }}>{c.medallas_equipo_ideal}</b></span>
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]" style={{ color: "var(--gold)" }}>
          <span>
            Cotización: <b>{c.valor.toLocaleString("es-AR")}</b>
          </span>
          <button
            type="button"
            aria-expanded={mostrarDetalleCotizacion}
            aria-controls={
              mostrarDetalleCotizacion ? `cotizacion-${c.member_id}` : undefined
            }
            aria-label={`Ver detalle de cotización de ${formatMemberDisplayName(c.alias, c.real_name)}`}
            onClick={() => setMostrarDetalleCotizacion((visible) => !visible)}
            className="rounded-md border px-1.5 py-0.5 text-xs font-semibold"
            style={{
              borderColor: "rgba(242,182,50,0.35)",
              color: "var(--tx)",
            }}
          >
            {mostrarDetalleCotizacion ? "Ocultar" : "Ver detalle"}
          </button>
        </div>
        {mostrarDetalleCotizacion && (
          <PanelDetalleCotizacion c={c} id={`cotizacion-${c.member_id}`} />
        )}
      </div>
      <button
        type="button"
        onClick={onToggleTitular}
        disabled={bloqueado}
        className="h-7 w-7 flex-none rounded-lg border text-xs font-bold transition"
        style={{
          background: esTitular ? "var(--or)" : "transparent",
          borderColor: esTitular ? "var(--or)" : "rgba(255,255,255,0.2)",
          color: esTitular ? "#fff" : "var(--dim)",
          opacity: bloqueado ? 0.5 : 1,
        }}
      >
        T
      </button>
      <button
        type="button"
        onClick={onToggleSuplente}
        disabled={bloqueado || esTitular}
        className="h-7 w-7 flex-none rounded-lg border text-xs font-bold transition"
        style={{
          background: esSuplente ? "var(--gold)" : "transparent",
          borderColor: esSuplente ? "var(--gold)" : "rgba(255,255,255,0.2)",
          color: esSuplente ? "#12261c" : "var(--dim)",
          opacity: bloqueado || esTitular ? 0.3 : 1,
        }}
      >
        S
      </button>
    </div>
  );
}

function PanelDetalleCotizacion({ c, id }: { c: Fila; id: string }) {
  const detalle = c.cotizacion_detalle;
  const moneda = (valor: number) => `$${valor.toLocaleString("es-AR")}`;

  return (
    <div
      id={id}
      role="region"
      aria-label={`Desglose de cotización de ${formatMemberDisplayName(c.alias, c.real_name)}`}
      className="mt-2 rounded-lg px-2.5 py-2 text-xs leading-relaxed"
      style={{
        background: "rgba(255,255,255,0.04)",
        color: "var(--dim)",
      }}
    >
      {!detalle ? (
        <p>No se pudo cargar el detalle de esta cotización.</p>
      ) : detalle.tipo === "inicio" ? (
        <p>
          Primera fecha de la temporada: parte del mínimo del grupo (
          <b style={{ color: "var(--tx)" }}>{moneda(detalle.minimo)}</b>).
        </p>
      ) : detalle.tipo === "ausente" ? (
        <>
          <p>
            No estuvo presente en la última fecha jugada (Fecha {detalle.fecha_anterior}).
          </p>
          {detalle.cotizacion_anterior !== null ? (
            <p>
              Se conserva la última cotización registrada:{" "}
              <b style={{ color: "var(--tx)" }}>
                {moneda(detalle.cotizacion_anterior)}
              </b>
              {detalle.fecha_cotizacion_anterior !== null
                ? ` (Fecha ${detalle.fecha_cotizacion_anterior})`
                : ""}
              , respetando el mínimo del grupo de{" "}
              <b style={{ color: "var(--tx)" }}>{moneda(detalle.minimo)}</b>.
            </p>
          ) : (
            <p>
              No tenía una cotización previa; se aplica el mínimo del grupo (
              <b style={{ color: "var(--tx)" }}>{moneda(detalle.minimo)}</b>).
            </p>
          )}
        </>
      ) : (
        <>
          <p>Fecha {detalle.fecha_anterior}: estuvo presente.</p>
          <p>
            Presentismo:{" "}
            <b style={{ color: "var(--tx)" }}>
              +{moneda(detalle.valor_presentismo)}
            </b>
          </p>
          <p>
            Selecciones de DTs: {detalle.selecciones_dt} ×{" "}
            {moneda(detalle.valor_por_seleccion)} ={" "}
            <b style={{ color: "var(--tx)" }}>
              +{moneda(detalle.selecciones_dt * detalle.valor_por_seleccion)}
            </b>
          </p>
          <p>
            Equipo Ideal de la Fecha {detalle.fecha_anterior}:{" "}
            <b style={{ color: "var(--tx)" }}>
              {detalle.equipo_ideal
                ? `+${moneda(detalle.valor_equipo_ideal)}`
                : "sin bonificación"}
            </b>
          </p>
          <p>
            Suma antes del mínimo:{" "}
            <b style={{ color: "var(--tx)" }}>{moneda(detalle.subtotal)}</b>
          </p>
          {detalle.subtotal < detalle.minimo && (
            <p>
              Se aplica el mínimo del grupo:{" "}
              <b style={{ color: "var(--tx)" }}>{moneda(detalle.minimo)}</b>.
            </p>
          )}
        </>
      )}
      <p>La posición en la tabla general no modifica esta cotización.</p>
      <p className="mt-1">
        Cotización actual:{" "}
        <b style={{ color: "var(--gold)" }}>{moneda(c.valor)}</b>
      </p>
    </div>
  );
}

function FilaEspera({
  c,
  isAdmin,
  hayLugar,
  seleccionado,
  onToggle,
}: {
  c: Fila;
  isAdmin: boolean;
  hayLugar: boolean;
  seleccionado: boolean;
  onToggle: () => void;
}) {
  const puedeSeleccionar = isAdmin && hayLugar;

  return (
    <button
      type="button"
      onClick={puedeSeleccionar ? onToggle : undefined}
      disabled={!puedeSeleccionar}
      className="flex w-full items-center gap-3 px-4 py-2 text-left transition"
      style={{
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        background: seleccionado ? "rgba(242,182,50,0.1)" : "transparent",
        cursor: puedeSeleccionar ? "pointer" : "default",
      }}
    >
      <Avatar alias={c.alias} photoUrl={c.photo_url} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold" style={{ color: "var(--dim)" }}>
            <NombreMiembro alias={c.alias} realName={c.real_name} />
          </span>
          {c.is_me && (
            <span className="text-[10px]" style={{ color: "var(--gold)" }}>
              · vos
            </span>
          )}
          {c.is_invitado && (
            <span
              className="rounded-full px-1.5 py-0.5 text-[9px] font-bold"
              style={{ background: "var(--or)", color: "#fff" }}
            >
              INV
            </span>
          )}
        </div>
      </div>
      <span
        className="rounded-full px-2 py-0.5 text-[10px] font-bold"
        style={{ background: "rgba(255,255,255,0.1)", color: "var(--dim)" }}
      >
        EN ESPERA
      </span>
      {puedeSeleccionar && (
        <span
          className="flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[11px] font-bold transition"
          style={{
            borderColor: seleccionado ? "var(--gold)" : "rgba(255,255,255,0.25)",
            background: seleccionado ? "var(--gold)" : "transparent",
            color: seleccionado ? "#12261c" : "transparent",
          }}
        >
          ✓
        </span>
      )}
    </button>
  );
}
