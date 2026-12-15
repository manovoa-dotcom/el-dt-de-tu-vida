import webpush from "web-push";
import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";

// ⚠️ Valores hardcodeados para evitar problemas con la carga de env vars en Vercel
const VAPID_PUBLIC_KEY =
  "BCXuQyvlUFx8LkX3EW1F6BAVdnKysPQ-SekSFc6ItZwKkKMp474RMll4chooH-F5ZJwJGUsE59YoSrBwvsBt_eM";

const VAPID_PRIVATE_KEY =
  "MOP6QkVwC7xPp8YgGLdw_Sb0yXE2KsCITobWtlZks4E";

const VAPID_SUBJECT = "mailto:manovoa@gmail.com";

type PushPayload = {
  title: string;
  body: string;
  url?: string;
};

async function enviarNotificacionPorCorreo(
  userIds: string[],
  payload: PushPayload
) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return;

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    console.error(
      "[EMAIL] No se enviaron notificaciones: faltan RESEND_API_KEY o RESEND_FROM_EMAIL"
    );
    return;
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error(
      "[EMAIL] No se enviaron notificaciones: faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY"
    );
    return;
  }

  const resend = new Resend(apiKey);
  const admin = createAdminClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://el-dt-de-tu-vida.vercel.app";
  const path = payload.url?.startsWith("/") ? payload.url : "/inicio";
  const link = new URL(path, appUrl).toString();

  const deliveries = await Promise.allSettled(
    ids.map(async (userId) => {
      const { data, error } = await admin.auth.admin.getUserById(userId);
      if (error) {
        throw new Error(`No se pudo obtener la cuenta: ${error.message}`);
      }

      const email = data.user?.email;
      if (!email) {
        console.warn(`[EMAIL] La cuenta ${userId} no tiene correo; se omite`);
        return;
      }

      const { error: sendError } = await resend.emails.send({
        from,
        to: email,
        subject: payload.title,
        text: `${payload.body}\n\nAbrir en El DT de tu vida: ${link}`,
      });
      if (sendError) {
        throw new Error(sendError.message);
      }
    })
  );

  deliveries.forEach((delivery, index) => {
    if (delivery.status === "rejected") {
      console.error(
        `[EMAIL] Error enviando notificación a la cuenta ${ids[index]}:`,
        delivery.reason
      );
    }
  });
}

export async function enviarNotificacion(
  userIds: string[],
  payload: PushPayload
) {
  if (process.env.NODE_ENV !== "production") {
    console.info("[PUSH] Notificaciones desactivadas fuera de producción");
    return;
  }

  console.log("[PUSH] Iniciando envío a", userIds.length, "usuarios");
  console.log("[PUSH] userIds:", userIds);

  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  if (userIds.length === 0) {
    console.log("[PUSH] No hay usuarios para enviar");
    return;
  }

  const supabase = await createClient();
  await enviarNotificacionConCliente(supabase, userIds, payload);
}

export async function enviarNotificacionConCliente(
  supabase: SupabaseClient,
  userIds: string[],
  payload: PushPayload
) {
  if (process.env.NODE_ENV !== "production") return;
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  if (userIds.length === 0) return;

  const emailDelivery = enviarNotificacionPorCorreo(userIds, payload).catch((error) => {
    console.error("[EMAIL] Error general enviando notificaciones:", error);
  });

  const { data: subs, error: errSubs } = await supabase.rpc(
    "get_push_subs_for_users",
    { p_user_ids: userIds }
  );

  if (errSubs) {
    console.error("[PUSH] Error leyendo suscripciones:", errSubs);
    await emailDelivery;
    return;
  }

  console.log("[PUSH] Suscripciones encontradas:", subs?.length ?? 0);

  if (!subs || subs.length === 0) {
    console.log("[PUSH] No hay suscripciones para esos usuarios");
    await emailDelivery;
    return;
  }

  const subsTyped = subs as { endpoint: string; keys: unknown }[];

  const promesas = subsTyped.map(
    (sub: { endpoint: string; keys: unknown }, idx: number) =>
      webpush
        .sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys as { p256dh: string; auth: string },
          },
          JSON.stringify(payload)
        )
        .then(() => {
          console.log(`[PUSH] ✅ Enviado a suscripción ${idx + 1}`);
        })
        .catch((err) => {
          console.error(
            `[PUSH] ❌ Error en suscripción ${idx + 1}:`,
            err.statusCode,
            err.body
          );
          if (err.statusCode === 410) {
            supabase
              .from("push_subscriptions")
              .delete()
              .eq("endpoint", sub.endpoint);
          }
        })
  );

  await Promise.all([Promise.allSettled(promesas), emailDelivery]);
  console.log("[PUSH] Envío terminado");
}

// ────────────────────────────────────────────────────────────────
// Helper: obtener los user_ids de todos los miembros activos del grupo
// ────────────────────────────────────────────────────────────────
export async function getUserIdDeMiembros(
  groupId: string
): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("group_members")
    .select("user_id")
    .eq("group_id", groupId)
    .eq("status", "activo")
    .not("user_id", "is", null);

  return (data ?? [])
    .map((m) => m.user_id)
    .filter((x): x is string => !!x);
}

// ────────────────────────────────────────────────────────────────
// Helper: obtener los user_ids de una lista de member_ids
// ────────────────────────────────────────────────────────────────
export async function getUserIdsDeMembers(
  memberIds: string[]
): Promise<string[]> {
  if (memberIds.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("group_members")
    .select("user_id")
    .in("id", memberIds)
    .not("user_id", "is", null);

  return (data ?? [])
    .map((m) => m.user_id)
    .filter((x): x is string => !!x);
}
