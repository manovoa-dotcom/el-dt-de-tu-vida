import { NextResponse } from "next/server";
import { CARTAS_MAESTROS, obtenerSiguienteCartaMaestro } from "@/lib/cartas-maestros";
import { enviarNotificacionConCliente } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

function fechaArgentina() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
  }).formatToParts(new Date());
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((item) => item.type === tipo)?.value ?? "";
  const semana: Record<string, number> = { Tue: 2, Thu: 4, Sun: 0 };
  return { date: `${parte("year")}-${parte("month")}-${parte("day")}`, weekday: semana[parte("weekday")] };
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { date, weekday } = fechaArgentina();
  if (weekday === undefined) return NextResponse.json({ skipped: "No es día de rotación" });
  if (CARTAS_MAESTROS.length < 2) return NextResponse.json({ skipped: "Se necesitan al menos dos cartas" });

  try {
    const supabase = createAdminClient();
    const { data: estado, error: estadoError } = await supabase
      .from("maestro_card_rotation_state").select("current_card_id, last_rotation_date").eq("id", 1).single();
    if (estadoError || !estado) throw estadoError ?? new Error("No se encontró el estado de rotación.");
    if (estado.last_rotation_date === date) return NextResponse.json({ skipped: "La carta ya rotó hoy" });

    const siguiente = obtenerSiguienteCartaMaestro(estado.current_card_id);
    const { data: actualizado, error: updateError } = await supabase
      .from("maestro_card_rotation_state")
      .update({ current_card_id: siguiente.id, last_rotation_date: date, updated_at: new Date().toISOString() })
      .eq("id", 1).eq("current_card_id", estado.current_card_id)
      .or(`last_rotation_date.is.null,last_rotation_date.neq.${date}`)
      .select("id").maybeSingle();
    if (updateError) throw updateError;
    if (!actualizado) return NextResponse.json({ skipped: "Otra ejecución ya procesó el cambio" });

    const [{ data: grupos, error: gruposError }, { data: miembros, error: miembrosError }] = await Promise.all([
      supabase.from("groups").select("id"),
      supabase.from("group_members").select("user_id").eq("status", "activo").not("user_id", "is", null),
    ]);
    if (gruposError) throw gruposError;
    if (miembrosError) throw miembrosError;

    const titulo = `Nueva carta coleccionable: ${siguiente.nombre}`;
    const cuerpo = `Ya está disponible la carta de ${siguiente.nombre} en Aprendiendo de los maestros.`;
    const publicaciones = await Promise.all((grupos ?? []).map(({ id }) => supabase.from("news").insert({
      group_id: id, kind: "auto", title: titulo, body: cuerpo,
    })));
    const errorNoticia = publicaciones.find(({ error }) => error)?.error;
    if (errorNoticia) throw errorNoticia;

    const userIds = [...new Set((miembros ?? []).map(({ user_id }) => user_id).filter((id): id is string => !!id))];
    await enviarNotificacionConCliente(supabase, userIds, {
      title: "Nueva carta coleccionable", body: `Ya podés descubrir la carta de ${siguiente.nombre}.`, url: "/inicio",
    });
    return NextResponse.json({ changed: true, card: siguiente.id, notifiedUsers: userIds.length });
  } catch (error) {
    console.error("Error al rotar la carta de maestros:", error);
    return NextResponse.json({ error: "No se pudo completar el cambio de carta" }, { status: 500 });
  }
}
