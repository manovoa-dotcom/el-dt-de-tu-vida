import { getCurrentGroupMembership } from "@/lib/group-context";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import ConvocatoriaClient from "./ConvocatoriaClient";
import { formatearFechaAR, formatearHoraAR, DIAS_SEMANA, MESES_CORTOS } from "@/lib/fecha";

export type Fila = {
  member_id: string;
  alias: string;
  real_name: string | null;
  photo_url: string | null;
  valor: number;
  cotizacion_detalle: DetalleCotizacion | null;
  tieneCuenta: boolean;
  is_me: boolean;
  is_invitado: boolean;
  attendance_status: string | null;
  waitlist_order: number | null;
  racha_ausencias: number;
  puntos_tabla: number;
  posicion_tabla: number | null;
  medallas_equipo_ideal: number;
};

export type DetalleCotizacion =
  | { tipo: "inicio"; minimo: number }
  | {
      tipo: "ausente";
      minimo: number;
      fecha_anterior: number;
      cotizacion_anterior: number | null;
      fecha_cotizacion_anterior: number | null;
    }
  | {
      tipo: "presente";
      minimo: number;
      fecha_anterior: number;
      valor_presentismo: number;
      selecciones_dt: number;
      valor_por_seleccion: number;
      equipo_ideal: boolean;
      valor_equipo_ideal: number;
      subtotal: number;
    };

export type MiPick = { member_id: string; slot: "titular" | "suplente" };

export default async function ConvocatoriaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const membership = await getCurrentGroupMembership(supabase, user.id, ["activo"]);

  if (!membership) {
    return (
      <div className="p-6">
        <h1 className="bebas text-3xl">Convocatoria</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--dim)" }}>
          No estás activo en el grupo.
        </p>
      </div>
    );
  }

  // Próximo partido
  const ultimaFechaValida = new Date();
  ultimaFechaValida.setTime(ultimaFechaValida.getTime() - 24 * 60 * 60 * 1000);

  const { data: partido } = await supabase
    .from("matches")
    .select(
      "id, number, kickoff_at, place, cupo, budget, status, baja_closes_at, teams_lock_at, convocatoria_opens_at, season_id"
    )
    .eq("group_id", membership.group_id)
    .eq("status", "programada")
    .gte("kickoff_at", ultimaFechaValida.toISOString())
    .order("kickoff_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!partido) {
    return (
      <div className="p-6">
        <h1 className="bebas text-3xl">Convocatoria</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--dim)" }}>
          No hay partido programado. El admin tiene que cargar la próxima fecha.
        </p>
      </div>
    );
  }

  const { data: grupo, error: errorGrupo } = await supabase
    .from("groups")
    .select("presentismo_value, dt_pick_value, equipo_ideal_value")
    .eq("id", membership.group_id)
    .maybeSingle();

  if (errorGrupo || !grupo) {
    console.error("Error cargando el valor mínimo del grupo:", errorGrupo);
    return (
      <div className="p-6">
        <h1 className="bebas text-3xl">Convocatoria</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--dim)" }}>
          No se pudo cargar el valor mínimo de los jugadores. Probá de nuevo.
        </p>
      </div>
    );
  }

  const valorMinimo = grupo.presentismo_value;
  const valorPresentismo = grupo.presentismo_value ?? 0;
  const valorPorSeleccionDt = grupo.dt_pick_value ?? 0;
  const valorEquipoIdeal = grupo.equipo_ideal_value ?? 0;

  // Todos los miembros del grupo (activos + invitados)
  const { data: miembrosRaw } = await supabase
    .from("group_members")
    .select("id, display_name, user_id, status, role")
    .eq("group_id", membership.group_id)
    .in("status", ["activo", "invitado"])
    .order("display_name");

  const userIds = (miembrosRaw ?? [])
    .map((m) => m.user_id)
    .filter((x): x is string => !!x);

  let perfiles: Record<string, { real_name: string | null; photo_url: string | null }> = {};
  if (userIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, real_name, photo_url")
      .in("id", userIds);
    perfiles = Object.fromEntries(
      (profs ?? []).map((p) => [p.id, { real_name: p.real_name, photo_url: p.photo_url }])
    );
  }

  // Asistencias al partido actual
  const { data: asistenciaActual } = await supabase
    .from("attendance")
    .select("member_id, status, waitlist_order")
    .eq("match_id", partido.id);

  const asistenciaMap = new Map(
    (asistenciaActual ?? []).map((a) => [a.member_id, a])
  );

  // El cálculo de mercado ya conserva la última cotización de quien faltó.
  const { data: valores } = await supabase
    .from("market_values")
    .select("member_id, value")
    .eq("season_id", partido.season_id)
    .eq("match_number", partido.number);

  const valoresMap = new Map((valores ?? []).map((v) => [v.member_id, v.value]));

  // ─── Racha de ausencias ───
  // Traer todos los partidos anteriores de la temporada (jugados o cerrados)
  const { data: partidosAnteriores, error: errorPartidosAnteriores } = await supabase
    .from("matches")
    .select("id, number, cupo")
    .eq("season_id", partido.season_id)
    .lt("number", partido.number)
    .in("status", ["jugada", "cerrada"])
    .order("number", { ascending: false });

  if (errorPartidosAnteriores) {
    console.error("Error cargando partidos anteriores para cotizaciones:", errorPartidosAnteriores);
  }

  const partidosIds = (partidosAnteriores ?? []).map((p) => p.id);

  const [{ data: itemsTabla }, { data: puntosPorFecha, error: errorPuntosPorFecha }, { data: itemsGanados }, { data: tarjetasRaw }, { data: miembrosTabla }] = await Promise.all([
    supabase.from("items").select("id, points").eq("group_id", membership.group_id),
    partidosIds.length > 0
      ? supabase.from("player_scores").select("member_id, match_id, points").in("match_id", partidosIds)
      : Promise.resolve({ data: [] as { member_id: string; match_id: string; points: number }[], error: null }),
    partidosIds.length > 0
      ? supabase.from("match_item_wins").select("member_id, item_id").in("match_id", partidosIds)
      : Promise.resolve({ data: [] as { member_id: string; item_id: string }[], error: null }),
    partidosIds.length > 0
      ? supabase.from("cards").select("member_id, annulled").in("match_id", partidosIds)
      : Promise.resolve({ data: [] as { member_id: string; annulled: boolean }[], error: null }),
    supabase.from("group_members").select("id, display_name").eq("group_id", membership.group_id).in("status", ["activo", "invitado", "suspendido"]),
  ]);

  if (errorPuntosPorFecha) {
    console.error("Error cargando puntajes para el desglose de cotizaciones:", errorPuntosPorFecha);
  }

  const puntosItemPorId = new Map((itemsTabla ?? []).map((item) => [item.id, item.points]));
  const puntosTablaPorMiembro = new Map<string, number>();
  for (const item of itemsGanados ?? []) {
    puntosTablaPorMiembro.set(
      item.member_id,
      (puntosTablaPorMiembro.get(item.member_id) ?? 0) + (puntosItemPorId.get(item.item_id) ?? 0)
    );
  }

  const tarjetasPorMiembro = new Map<string, number>();
  for (const tarjeta of tarjetasRaw ?? []) {
    if (!tarjeta.annulled) {
      tarjetasPorMiembro.set(tarjeta.member_id, (tarjetasPorMiembro.get(tarjeta.member_id) ?? 0) + 1);
    }
  }

  const puntosDeFecha = new Map<string, { member_id: string; points: number }[]>();
  for (const score of puntosPorFecha ?? []) {
    const lista = puntosDeFecha.get(score.match_id) ?? [];
    lista.push({ member_id: score.member_id, points: score.points });
    puntosDeFecha.set(score.match_id, lista);
  }
  const medallasPorMiembro = new Map<string, number>();
  const cupoPorPartido = new Map((partidosAnteriores ?? []).map((p) => [p.id, p.cupo]));
  for (const [matchId, scores] of puntosDeFecha) {
    const limite = Math.floor((cupoPorPartido.get(matchId) ?? 10) / 2);
    for (const jugador of [...scores].sort((a, b) => b.points - a.points).slice(0, limite)) {
      if (jugador.points > 0) {
        medallasPorMiembro.set(jugador.member_id, (medallasPorMiembro.get(jugador.member_id) ?? 0) + 1);
      }
    }
  }

  const posicionesTabla = new Map(
    [...(miembrosTabla ?? [])]
      .sort((a, b) => {
        const puntos = (puntosTablaPorMiembro.get(b.id) ?? 0) - (puntosTablaPorMiembro.get(a.id) ?? 0);
        if (puntos !== 0) return puntos;
        const tarjetas = (tarjetasPorMiembro.get(a.id) ?? 0) - (tarjetasPorMiembro.get(b.id) ?? 0);
        return tarjetas || a.display_name.localeCompare(b.display_name);
      })
      .map((miembro, index) => [miembro.id, index + 1])
  );

  let asistenciasHistorico: { match_id: string; member_id: string; status: string }[] = [];
  let errorAsistenciasHistorico: Error | null = null;
  if (partidosIds.length > 0) {
    const { data: hist, error } = await supabase
      .from("attendance")
      .select("match_id, member_id, status")
      .in("match_id", partidosIds);
    if (error) {
      errorAsistenciasHistorico = error;
      console.error("Error cargando asistencias para el desglose de cotizaciones:", error);
    } else {
      asistenciasHistorico = hist ?? [];
    }
  }

  const partidoAnterior = partidosAnteriores?.[0] ?? null;
  let picksPartidoAnterior: { member_id: string }[] = [];
  let valoresHistoricos: { member_id: string; match_number: number; value: number }[] = [];
  let errorDetalleCotizacion: Error | null = null;

  if (partidoAnterior) {
    const [
      { data: equiposAnteriores, error: errorEquiposAnteriores },
      { data: valoresAnteriores, error: errorValoresAnteriores },
    ] = await Promise.all([
      supabase
        .from("fantasy_teams")
        .select("fantasy_picks(member_id)")
        .eq("match_id", partidoAnterior.id),
      supabase
        .from("market_values")
        .select("member_id, match_number, value")
        .eq("season_id", partido.season_id)
        .lt("match_number", partido.number)
        .order("match_number", { ascending: false }),
    ]);

    if (errorEquiposAnteriores) {
      errorDetalleCotizacion = errorEquiposAnteriores;
      console.error("Error cargando equipos para el desglose de cotizaciones:", errorEquiposAnteriores);
    } else {
      picksPartidoAnterior = (equiposAnteriores ?? []).flatMap(
        (equipo) => equipo.fantasy_picks ?? []
      );
    }

    if (errorValoresAnteriores) {
      errorDetalleCotizacion = errorValoresAnteriores;
      console.error("Error cargando cotizaciones anteriores:", errorValoresAnteriores);
    } else {
      valoresHistoricos = valoresAnteriores ?? [];
    }
  }

  const detalleDisponible =
    !errorPartidosAnteriores &&
    !errorPuntosPorFecha &&
    !errorAsistenciasHistorico &&
    !errorDetalleCotizacion;

  const estadoAsistenciaHistorico = new Map(
    asistenciasHistorico.map((asistencia) => [
      `${asistencia.match_id}:${asistencia.member_id}`,
      asistencia.status,
    ])
  );
  const partidosPorNumero = new Map(
    (partidosAnteriores ?? []).map((anterior) => [anterior.number, anterior])
  );
  const seleccionesPorJugador = new Map<string, number>();
  for (const pick of picksPartidoAnterior) {
    seleccionesPorJugador.set(
      pick.member_id,
      (seleccionesPorJugador.get(pick.member_id) ?? 0) + 1
    );
  }

  function calcularDetalleCotizacion(memberId: string): DetalleCotizacion | null {
    if (!detalleDisponible) return null;

    const minimo = valorMinimo;
    if (!partidoAnterior) return { tipo: "inicio", minimo };

    const estuvoPresente =
      estadoAsistenciaHistorico.get(`${partidoAnterior.id}:${memberId}`) === "presente";

    if (!estuvoPresente) {
      const valoresDelJugador = valoresHistoricos.filter(
        (valor) => valor.member_id === memberId
      );
      const ultimaCotizacionTrasAsistencia = valoresDelJugador.find((valor) => {
        const partidoAsistido = partidosPorNumero.get(valor.match_number - 1);
        return (
          partidoAsistido !== undefined &&
          estadoAsistenciaHistorico.get(`${partidoAsistido.id}:${memberId}`) === "presente"
        );
      });
      const cotizacionAnterior =
        ultimaCotizacionTrasAsistencia ?? valoresDelJugador[0] ?? null;

      return {
        tipo: "ausente",
        minimo,
        fecha_anterior: partidoAnterior.number,
        cotizacion_anterior: cotizacionAnterior?.value ?? null,
        fecha_cotizacion_anterior: cotizacionAnterior?.match_number ?? null,
      };
    }

    const puntajesAnteriores = puntosDeFecha.get(partidoAnterior.id) ?? [];
    const limiteEquipoIdeal = Math.floor(partidoAnterior.cupo / 2);
    const jugadoresEquipoIdeal = new Set(
      [...puntajesAnteriores]
        .sort((a, b) => b.points - a.points)
        .slice(0, limiteEquipoIdeal)
        .map((jugador) => jugador.member_id)
    );
    const equipoIdeal = jugadoresEquipoIdeal.has(memberId);
    const seleccionesDt = seleccionesPorJugador.get(memberId) ?? 0;
    const valorEquipoIdealAplicado = equipoIdeal ? valorEquipoIdeal : 0;
    const subtotal =
      valorPresentismo +
      seleccionesDt * valorPorSeleccionDt +
      valorEquipoIdealAplicado;

    return {
      tipo: "presente",
      minimo,
      fecha_anterior: partidoAnterior.number,
      valor_presentismo: valorPresentismo,
      selecciones_dt: seleccionesDt,
      valor_por_seleccion: valorPorSeleccionDt,
      equipo_ideal: equipoIdeal,
      valor_equipo_ideal: valorEquipoIdeal,
      subtotal,
    };
  }

  // Para cada miembro: contar cuántas fechas seguidas no se anotó
  // (del partido más reciente hacia atrás, parando cuando encuentra uno anotado)
  const ordenPorFecha = new Map<string, number>();
  (partidosAnteriores ?? []).forEach((p) => ordenPorFecha.set(p.id, p.number));

  const asistenciasPorMiembro = new Map<string, { match_id: string; status: string }[]>();
  for (const a of asistenciasHistorico) {
    if (!asistenciasPorMiembro.has(a.member_id)) {
      asistenciasPorMiembro.set(a.member_id, []);
    }
    asistenciasPorMiembro.get(a.member_id)!.push({ match_id: a.match_id, status: a.status });
  }

  function calcularRacha(memberId: string): number {
    const historial = asistenciasPorMiembro.get(memberId) ?? [];
    // Ordenar por número de partido descendente
    historial.sort(
      (a, b) =>
        (ordenPorFecha.get(b.match_id) ?? 0) - (ordenPorFecha.get(a.match_id) ?? 0)
    );

    // Si no jugó la fecha más reciente, ya suma 1. Y contamos para atrás.
    // Mapeamos las fechas anteriores con su estado (o sin asistencia).
    const estadoPorMatch = new Map(historial.map((h) => [h.match_id, h.status]));
    let racha = 0;
    for (const p of partidosAnteriores ?? []) {
      const est = estadoPorMatch.get(p.id);
      if (est === "anotado" || est === "presente") {
        break; // se anotó → corta la racha
      }
      racha++;
    }
    return racha;
  }

  // Construir filas
  const convocados: Fila[] = [];
  const noAnotados: Fila[] = [];

  for (const m of miembrosRaw ?? []) {
    const asist = asistenciaMap.get(m.id);
    const uid = m.user_id;
    const perfil = uid ? perfiles[uid] : null;

    const fila: Fila = {
      member_id: m.id,
      alias: m.display_name,
      real_name: perfil?.real_name ?? null,
      photo_url: perfil?.photo_url ?? null,
      valor: Math.max(valoresMap.get(m.id) ?? valorMinimo, valorMinimo),
      cotizacion_detalle: calcularDetalleCotizacion(m.id),
      tieneCuenta: m.user_id !== null,
      is_me: m.id === membership.id,
      is_invitado: m.status === "invitado",
      attendance_status: asist?.status ?? null,
      waitlist_order: asist?.waitlist_order ?? null,
      racha_ausencias: m.status === "invitado" ? 0 : calcularRacha(m.id),
      puntos_tabla: puntosTablaPorMiembro.get(m.id) ?? 0,
      posicion_tabla: posicionesTabla.get(m.id) ?? null,
      medallas_equipo_ideal: medallasPorMiembro.get(m.id) ?? 0,

    };

    const activo =
      asist?.status === "anotado" ||
      asist?.status === "presente" ||
      asist?.status === "lista_espera";

    if (activo) convocados.push(fila);
    else noAnotados.push(fila);
  }

  // Ordenar convocados: anotados primero, después lista de espera
  convocados.sort((a, b) => {
    const rank = (s: string | null) =>
      s === "anotado" || s === "presente" ? 0 : s === "lista_espera" ? 1 : 2;
    return rank(a.attendance_status) - rank(b.attendance_status);
  });

  // Ordenar no anotados por racha descendente (los más ausentes primero)
  noAnotados.sort((a, b) => b.racha_ausencias - a.racha_ausencias);

  // Mi equipo actual (si existe)
  const { data: miTeam } = await supabase
    .from("fantasy_teams")
    .select("id, fantasy_picks(member_id, slot)")
    .eq("match_id", partido.id)
    .eq("dt_member_id", membership.id)
    .maybeSingle();

  const miEquipo: MiPick[] = (miTeam?.fantasy_picks ?? []).map(
    (p: { member_id: string; slot: string }) => ({
      member_id: p.member_id,
      slot: p.slot as "titular" | "suplente",
    })
  );

  const yo = convocados.find((c) => c.is_me) ?? noAnotados.find((c) => c.is_me);
  const anotadosCount = convocados.filter(
    (c) => c.attendance_status === "anotado" || c.attendance_status === "presente"
  ).length;

  
  const bajaCloses = new Date(partido.baja_closes_at);

  const ahora = new Date();
  const cierra = new Date(partido.teams_lock_at);
  const equiposBloqueados = ahora >= cierra;

  return (
    <div>
      <header className="px-4 pb-2 pt-6">
        <h1 className="bebas text-3xl">Convocatoria</h1>
       <p className="mt-1 text-xs" style={{ color: "var(--dim)" }}>
          Fecha {partido.number} · {DIAS_SEMANA[formatearFechaAR(partido.kickoff_at).diaSemana]}{" "}
          {formatearFechaAR(partido.kickoff_at).dia} de{" "}
          {MESES_CORTOS[formatearFechaAR(partido.kickoff_at).mes]} ·{" "}
          {formatearHoraAR(partido.kickoff_at)} hs
        </p>
      </header>

            <ConvocatoriaClient
        matchId={partido.id}
        fecha={partido.number}
        cupo={partido.cupo}
        anotadosCount={anotadosCount}
        convocados={convocados}
        noAnotados={noAnotados}
        miEstado={yo?.attendance_status ?? null}
        isAdmin={membership.role === "admin"}
        bajaClosesIso={bajaCloses.toISOString()}
        lugar={partido.place}
        miEquipo={miEquipo}
        equiposBloqueados={equiposBloqueados}
        presupuesto={partido.budget}
      />

      <div className="h-8" />
    </div>
  );
}
