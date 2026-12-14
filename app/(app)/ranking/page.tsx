import { getCurrentGroupMembership } from "@/lib/group-context";
import { calcularPuntajeDT } from "@/lib/puntaje-dt";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import RankingClient from "./RankingClient";

export type FechaLite = {
  id: string;
  number: number;
  kickoff_at: string;
};

export type JugadorEnFecha = {
  member_id: string;
  alias: string;
  real_name: string;
  photo_url: string | null;
  points: number;
  items: PuntosItemJugador[];
  integranteEquipoIdeal: boolean;
};

export type EquipoDTFecha = {
  match_id: string;
  match_number: number;
  kickoff_at: string;
  points: number;
  titulares: JugadorEnFecha[];
  suplente: JugadorEnFecha | null;
};

export type DTRanking = {
  member_id: string;
  alias: string;
  real_name: string;
  photo_url: string | null;
  is_me: boolean;
  total_points: number;
  medallas: {
    oro: number;
    plata: number;
    bronce: number;
  };
  equipos: EquipoDTFecha[];
};

export type PuntosItemJugador = {
  label: string;
  points: number;
};

export type ResultadoFechaJugador = {
  match_id: string;
  match_number: number;
  kickoff_at: string;
  points: number;
  items: PuntosItemJugador[];
  integranteEquipoIdeal: boolean;
};

export type TarjetaDetalle = {
  id: string;
  match_id: string;
  match_number: number;
  annulled: boolean;
  annul_reason: string | null;
};

export type JugadorRanking = {
  member_id: string;
  alias: string;
  real_name: string;
  photo_url: string | null;
  is_invitado: boolean;
  is_me: boolean;
  total_points: number;
  estrellas: number;
  tarjetas: number;
  por_item: Record<string, number>;
  por_fecha: ResultadoFechaJugador[];
  tarjetas_detalle: TarjetaDetalle[];
};

export type ItemInfo = {
  id: string;
  key: string;
  label: string;
  points: number;
};

export default async function RankingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const membership = await getCurrentGroupMembership(supabase, user.id, ["activo"]);

  if (!membership) {
    return (
      <div className="p-6">
        <h1 className="bebas text-3xl">Ranking</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--dim)" }}>
          No estás activo en el grupo.
        </p>
      </div>
    );
  }

  const { data: season } = await supabase
    .from("seasons")
    .select("id, name")
    .eq("group_id", membership.group_id)
    .eq("status", "activa")
    .maybeSingle();

  if (!season) {
    return (
      <div className="p-6">
        <h1 className="bebas text-3xl">Ranking</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--dim)" }}>
          No hay temporada activa.
        </p>
      </div>
    );
  }

  const { data: grupo } = await supabase
    .from("groups")
    .select("equipo_ideal_anio_size")
    .eq("id", membership.group_id)
    .single();

  const equipoIdealAnioSize = grupo?.equipo_ideal_anio_size ?? 5;

  // Partidos jugados/cerrados (con cupo)
  const { data: partidosFull } = await supabase
    .from("matches")
    .select("id, number, kickoff_at, cupo")
    .eq("season_id", season.id)
    .in("status", ["jugada", "cerrada"])
    .order("number", { ascending: true });

  const partidosIds = (partidosFull ?? []).map((p) => p.id);
  const partidosMap = new Map(
    (partidosFull ?? []).map((p) => [p.id, p])
  );
  const cupoPorMatch = new Map(
    (partidosFull ?? []).map((p) => [p.id, p.cupo])
  );

  const { data: items } = await supabase
    .from("items")
    .select("id, key, label, points, active")
    .eq("group_id", membership.group_id)
    .order("sort_order");

  const itemsList: ItemInfo[] = (items ?? []).map((i) => ({
    id: i.id,
    key: i.key,
    label: i.label,
    points: i.points,
  }));

  const { data: miembros } = await supabase
    .from("group_members")
    .select("id, display_name, user_id, status, role")
    .eq("group_id", membership.group_id)
    .in("status", ["activo", "invitado", "suspendido"])
    .order("display_name");

  const userIds = (miembros ?? [])
    .map((m) => m.user_id)
    .filter((x): x is string => !!x);

  let perfiles: Record<string, { photo_url: string | null; real_name: string | null }> = {};
  if (userIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, photo_url, real_name")
      .in("id", userIds);
    perfiles = Object.fromEntries(
      (profs ?? []).map((p) => [p.id, { photo_url: p.photo_url, real_name: p.real_name }])
    );
  }

  const miembrosMap = new Map(
    (miembros ?? []).map((m) => [
      m.id,
      {
        alias: m.display_name,
        real_name: m.user_id ? perfiles[m.user_id]?.real_name?.trim() ?? "" : "",
        is_invitado: m.status === "invitado",
        is_admin: m.role === "admin",
        photo_url: m.user_id ? perfiles[m.user_id]?.photo_url ?? null : null,
      },
    ])
  );

  // ─── Scores ───
  let dtScores: { dt_member_id: string; points: number; match_id: string }[] = [];
  let playerScores: { member_id: string; points: number; match_id: string }[] = [];
  let itemWins: { member_id: string; item_id: string; match_id: string }[] = [];
  let cardsRaw: {
    id: string;
    member_id: string;
    match_id: string;
    annulled: boolean;
    annul_reason: string | null;
  }[] = [];

  if (partidosIds.length > 0) {
    const [a, b, c, d] = await Promise.all([
      supabase
        .from("dt_scores")
        .select("dt_member_id, points, match_id")
        .in("match_id", partidosIds),
      supabase
        .from("player_scores")
        .select("member_id, points, match_id")
        .in("match_id", partidosIds),
      supabase
        .from("match_item_wins")
        .select("member_id, item_id, match_id")
        .in("match_id", partidosIds),
      supabase
        .from("cards")
        .select("id, member_id, match_id, annulled, annul_reason")
        .in("match_id", partidosIds),
    ]);
    dtScores = a.data ?? [];
    playerScores = b.data ?? [];
    itemWins = c.data ?? [];
    cardsRaw = d.data ?? [];
  }

  // ─── Equipos (fantasy_teams + picks) por fecha ───
  let fantasyData: {
    match_id: string;
    dt_member_id: string;
    fantasy_picks: { member_id: string; slot: string }[];
  }[] = [];

  if (partidosIds.length > 0) {
    const { data: teams, error: errTeams } = await supabase
      .from("fantasy_teams")
      .select("id, match_id, dt_member_id")
      .in("match_id", partidosIds);

    if (errTeams) {
      console.error("Error fetching fantasy_teams:", errTeams);
    }

    if (teams && teams.length > 0) {
      const teamIds = teams.map((t) => t.id);
      const { data: picks, error: errPicks } = await supabase
        .from("fantasy_picks")
        .select("team_id, member_id, slot")
        .in("team_id", teamIds);

      if (errPicks) {
        console.error("Error fetching fantasy_picks:", errPicks);
      }

      const picksPorTeam = new Map<
        string,
        { member_id: string; slot: string }[]
      >();
      for (const p of picks ?? []) {
        if (!picksPorTeam.has(p.team_id)) picksPorTeam.set(p.team_id, []);
        picksPorTeam.get(p.team_id)!.push({ member_id: p.member_id, slot: p.slot });
      }

      fantasyData = teams.map((t) => ({
        match_id: t.match_id,
        dt_member_id: t.dt_member_id,
        fantasy_picks: picksPorTeam.get(t.id) ?? [],
      }));
    }
  }

  // ─── Estrellas Jugador: cuántas veces entró al Equipo Ideal de la fecha ───
  const scoresPorFecha = new Map<string, { member_id: string; points: number }[]>();
  for (const s of playerScores) {
    if (!scoresPorFecha.has(s.match_id)) scoresPorFecha.set(s.match_id, []);
    scoresPorFecha.get(s.match_id)!.push({ member_id: s.member_id, points: s.points });
  }

  const estrellasJugadorMap = new Map<string, number>();
  const estrellasPorFecha = new Map<string, Set<string>>();
  for (const [mid, scores] of scoresPorFecha.entries()) {
    const cupo = cupoPorMatch.get(mid) ?? 10;
    const limite = Math.floor(cupo / 2);
    const ordenados = [...scores].sort((a, b) => b.points - a.points);
    const top = ordenados.slice(0, limite);
    estrellasPorFecha.set(mid, new Set());
    for (const t of top) {
      if (t.points > 0) {
        estrellasJugadorMap.set(
          t.member_id,
          (estrellasJugadorMap.get(t.member_id) ?? 0) + 1
        );
        estrellasPorFecha.get(mid)!.add(t.member_id);
      }
    }
  }

  // ─── Ranking DT ───
  const dtTotales = new Map<string, number>();
  const dtPuntosPorFecha = new Map<
    string,
    { dt_member_id: string; points: number }[]
  >();
  const dtsCalculados = new Set<string>();
  const equiposPorDT = new Map<string, EquipoDTFecha[]>();
  const scoresJugadorPorMatch = new Map<string, Map<string, number>>();
  const itemsPorFechaJugador = new Map<
    string,
    Map<string, PuntosItemJugador[]>
  >();
  const itemMetaPorId = new Map(
    itemsList.map((item) => [
      item.id,
      { label: item.label, points: item.points },
    ])
  );
  for (const win of itemWins) {
    const item = itemMetaPorId.get(win.item_id);
    if (!item) continue;
    if (!itemsPorFechaJugador.has(win.match_id)) {
      itemsPorFechaJugador.set(win.match_id, new Map());
    }
    const itemsJugador = itemsPorFechaJugador
      .get(win.match_id)!
      .get(win.member_id) ?? [];
    itemsJugador.push({ label: item.label, points: item.points });
    itemsPorFechaJugador
      .get(win.match_id)!
      .set(win.member_id, itemsJugador);
  }

  for (const s of playerScores) {
    if (!scoresJugadorPorMatch.has(s.match_id)) {
      scoresJugadorPorMatch.set(s.match_id, new Map());
    }
    scoresJugadorPorMatch.get(s.match_id)!.set(s.member_id, s.points);
  }

  for (const f of fantasyData) {
    const partido = partidosMap.get(f.match_id);
    if (!partido) continue;

    const puntosMap = scoresJugadorPorMatch.get(f.match_id) ?? new Map();
    const cupo = cupoPorMatch.get(f.match_id) ?? 10;
    const limiteEquipoIdeal = Math.floor(cupo / 2);
    const equipoIdealFecha = new Set(
      [...puntosMap.entries()]
        .filter(([, points]) => points > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, limiteEquipoIdeal)
        .map(([memberId]) => memberId)
    );
    const itemsFecha = itemsPorFechaJugador.get(f.match_id) ?? new Map();
    const dtPuntos = calcularPuntajeDT(
      f.fantasy_picks.map((pick) => ({
        slot: pick.slot,
        points: puntosMap.get(pick.member_id) ?? 0,
      }))
    );
    const claveDTFecha = `${f.match_id}:${f.dt_member_id}`;
    dtsCalculados.add(claveDTFecha);
    dtTotales.set(
      f.dt_member_id,
      (dtTotales.get(f.dt_member_id) ?? 0) + dtPuntos
    );
    if (!dtPuntosPorFecha.has(f.match_id)) {
      dtPuntosPorFecha.set(f.match_id, []);
    }
    dtPuntosPorFecha.get(f.match_id)!.push({
      dt_member_id: f.dt_member_id,
      points: dtPuntos,
    });

    const titulares: JugadorEnFecha[] = f.fantasy_picks
      .filter((p) => p.slot === "titular")
      .map((p) => {
        const mm = miembrosMap.get(p.member_id);
        return {
          member_id: p.member_id,
          alias: mm?.alias ?? "—",
          real_name: mm?.real_name ?? "",
          photo_url: mm?.photo_url ?? null,
          points: puntosMap.get(p.member_id) ?? 0,
          items: itemsFecha.get(p.member_id) ?? [],
          integranteEquipoIdeal: equipoIdealFecha.has(p.member_id),
        };
      });

    const suplentePick = f.fantasy_picks.find((p) => p.slot === "suplente");
    const suplente: JugadorEnFecha | null = suplentePick
      ? (() => {
          const mm = miembrosMap.get(suplentePick.member_id);
          return {
            member_id: suplentePick.member_id,
            alias: mm?.alias ?? "—",
            real_name: mm?.real_name ?? "",
            photo_url: mm?.photo_url ?? null,
            points: puntosMap.get(suplentePick.member_id) ?? 0,
            items: itemsFecha.get(suplentePick.member_id) ?? [],
            integranteEquipoIdeal: equipoIdealFecha.has(suplentePick.member_id),
          };
        })()
      : null;

    if (!equiposPorDT.has(f.dt_member_id)) equiposPorDT.set(f.dt_member_id, []);
    equiposPorDT.get(f.dt_member_id)!.push({
      match_id: f.match_id,
      match_number: partido.number,
      kickoff_at: partido.kickoff_at,
      points: dtPuntos,
      titulares,
      suplente,
    });
  }

  for (const s of dtScores) {
    if (dtsCalculados.has(`${s.match_id}:${s.dt_member_id}`)) continue;
    dtTotales.set(s.dt_member_id, (dtTotales.get(s.dt_member_id) ?? 0) + s.points);
    if (!dtPuntosPorFecha.has(s.match_id)) {
      dtPuntosPorFecha.set(s.match_id, []);
    }
    dtPuntosPorFecha.get(s.match_id)!.push({
      dt_member_id: s.dt_member_id,
      points: s.points,
    });
  }

  const medallasDTMap = new Map<
    string,
    { oro: number; plata: number; bronce: number }
  >();
  for (const puntajes of dtPuntosPorFecha.values()) {
    const maxPoints = Math.max(...puntajes.map((score) => score.points));
    if (maxPoints <= 0) continue;

    const podio = [...puntajes]
      .sort((a, b) => b.points - a.points)
      .slice(0, 3);
    for (const [index, score] of podio.entries()) {
      const medallas = medallasDTMap.get(score.dt_member_id) ?? {
        oro: 0,
        plata: 0,
        bronce: 0,
      };
      const tipo =
        index === 0 ? "oro" : index === 1 ? "plata" : "bronce";
      medallas[tipo] += 1;
      medallasDTMap.set(score.dt_member_id, medallas);
    }
  }

  for (const arr of equiposPorDT.values()) {
    arr.sort((a, b) => a.match_number - b.match_number);
  }

  const rankingDTBase = (miembros ?? [])
    .filter((m) => m.user_id !== null && m.status === "activo")
    .map((m) => {
      const info = miembrosMap.get(m.id);
      return {
        member_id: m.id,
        alias: info?.alias ?? "—",
        real_name: info?.real_name ?? "",
        photo_url: info?.photo_url ?? null,
        is_me: m.id === membership.id,
        total_points: dtTotales.get(m.id) ?? 0,
        medallas: medallasDTMap.get(m.id) ?? { oro: 0, plata: 0, bronce: 0 },
        equipos: equiposPorDT.get(m.id) ?? [],
      };
    })
    .sort((a, b) => {
      if (b.total_points !== a.total_points) return b.total_points - a.total_points;
      return a.alias.localeCompare(b.alias);
    });

  // ─── Ranking Jugadores ───
  // Incluir ítems inactivos al sumar resultados históricos.
  const itemsPorId = new Map(
    (items ?? []).map((i) => [i.id, { key: i.key, label: i.label, points: i.points }])
  );

  const jugadorTotales = new Map<string, number>();
  const jugadorPorItem = new Map<string, Record<string, number>>();
  const jugadorPorFecha = new Map<
    string,
    Map<string, { points: number; items: PuntosItemJugador[] }>
  >();

  for (const w of itemWins) {
    const item = itemsPorId.get(w.item_id);
    if (!item) continue;
    jugadorTotales.set(w.member_id, (jugadorTotales.get(w.member_id) ?? 0) + item.points);
    if (!jugadorPorItem.has(w.member_id)) jugadorPorItem.set(w.member_id, {});
    const porItem = jugadorPorItem.get(w.member_id)!;
    porItem[item.key] = (porItem[item.key] ?? 0) + item.points;

    if (!jugadorPorFecha.has(w.member_id)) jugadorPorFecha.set(w.member_id, new Map());
    const porFecha = jugadorPorFecha.get(w.member_id)!;
    const actual = porFecha.get(w.match_id) ?? { points: 0, items: [] };
    actual.points += item.points;
    actual.items.push({ label: item.label, points: item.points });
    porFecha.set(w.match_id, actual);
  }

  const tarjetasMap = new Map<string, number>();
  const tarjetasDetalleMap = new Map<string, TarjetaDetalle[]>();
  for (const c of cardsRaw) {
    if (!c.annulled) {
      tarjetasMap.set(c.member_id, (tarjetasMap.get(c.member_id) ?? 0) + 1);
    }
    const p = partidosMap.get(c.match_id);
    if (!p) continue;
    if (!tarjetasDetalleMap.has(c.member_id)) {
      tarjetasDetalleMap.set(c.member_id, []);
    }
    tarjetasDetalleMap.get(c.member_id)!.push({
      id: c.id,
      match_id: c.match_id,
      match_number: p.number,
      annulled: c.annulled,
      annul_reason: c.annul_reason,
    });
  }

  const rankingJugadores: JugadorRanking[] = (miembros ?? [])
    .map((m) => {
      const info = miembrosMap.get(m.id);
      const porFecha = jugadorPorFecha.get(m.id) ?? new Map();
      const fechas: ResultadoFechaJugador[] = [];
      for (const [mid, data] of porFecha.entries()) {
        const p = partidosMap.get(mid);
        if (!p) continue;
        fechas.push({
          match_id: mid,
          match_number: p.number,
          kickoff_at: p.kickoff_at,
          points: data.points,
          items: data.items,
          integranteEquipoIdeal:
            estrellasPorFecha.get(mid)?.has(m.id) ?? false,
        });
      }
      fechas.sort((a, b) => a.match_number - b.match_number);

      const tarjetasDetalle = (tarjetasDetalleMap.get(m.id) ?? []).sort(
        (a, b) => b.match_number - a.match_number
      );

      return {
        member_id: m.id,
        alias: info?.alias ?? "—",
        real_name: info?.real_name ?? "",
        photo_url: info?.photo_url ?? null,
        is_invitado: info?.is_invitado ?? false,
        is_me: m.id === membership.id,
        total_points: jugadorTotales.get(m.id) ?? 0,
        estrellas: estrellasJugadorMap.get(m.id) ?? 0,
        tarjetas: tarjetasMap.get(m.id) ?? 0,
        por_item: jugadorPorItem.get(m.id) ?? {},
        por_fecha: fechas,
        tarjetas_detalle: tarjetasDetalle,
      };
    })
    .sort((a, b) => {
      if (b.total_points !== a.total_points) return b.total_points - a.total_points;
      if (a.tarjetas !== b.tarjetas) return a.tarjetas - b.tarjetas;
      return a.alias.localeCompare(b.alias);
    });

  const equipoIdealAnio = rankingJugadores
    .filter((j) => j.total_points > 0)
    .slice(0, equipoIdealAnioSize);

  const dtDelAnio = rankingDTBase[0] ?? null;

  return (
    <div>
      <header className="px-4 pb-2 pt-6">
        <h1 className="bebas text-3xl">Ranking</h1>
        <p className="mt-1 text-xs" style={{ color: "var(--dim)" }}>
          {season.name} · Tabla general
        </p>
      </header>

      <RankingClient
        rankingDT={rankingDTBase}
        rankingJugadores={rankingJugadores}
        equipoIdealAnio={equipoIdealAnio}
        dtDelAnio={dtDelAnio}
        items={itemsList}
      />

      <div className="h-8" />
    </div>
  );
}
