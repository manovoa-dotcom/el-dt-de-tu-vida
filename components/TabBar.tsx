"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import BotonAyuda from "@/components/BotonAyuda";
import BotonNotificaciones from "@/components/BotonNotificaciones";

const TABS = [
  { href: "/inicio", icon: "🏠", label: "Inicio" },
  { href: "/convocatoria", icon: "👥", label: "Convocatoria" },
  { href: "/resultados", icon: "📊", label: "Resultados" },
  { href: "/ranking", icon: "🏆", label: "Ranking" },
  { href: "/config", icon: "⚙️", label: "Config", adminOnly: true },
];

type Props = {
  isAdmin: boolean;
  badgeInicio?: number;
  badgeConfig?: number;
  badgeElecciones?: number;
};

export default function TabBar({
  isAdmin,
  badgeInicio = 0,
  badgeConfig = 0,
  badgeElecciones = 0,
}: Props) {

  const pathname = usePathname();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const tabs = [
    ...TABS.slice(0, 4),
    { href: "/elecciones", icon: "🗳️", label: "Elecciones" },
    ...TABS.slice(4),
  ].filter((t) => !("adminOnly" in t) || !t.adminOnly || isAdmin);

  return (
    <>
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 flex border-t lg:inset-y-0 lg:right-auto lg:h-screen lg:w-60 lg:flex-col lg:items-stretch lg:gap-1 lg:border-b-0 lg:border-r lg:px-4 lg:py-6"
id="onboarding-tabbar"
        style={{
          background: "#06120b",
          borderColor: "rgba(255,255,255,0.06)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div className="hidden border-b border-white/10 pb-5 lg:block">
          <div className="bebas text-2xl tracking-wide text-white">El DT de tu vida</div>
          <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--gold)" }}>
            Tu liga, cada fecha
          </div>
        </div>
        <div className="flex min-w-0 flex-1 lg:flex-col lg:gap-1">
          {tabs.map((t) => {
          const active = pathname.startsWith(t.href);
          const badge =
            t.href === "/inicio"
              ? badgeInicio
              : t.href === "/config"
              ? badgeConfig
              : 0;
          const mostrarBadge = badge > 0;
          return (
            <Link
              key={t.href}
              href={t.href}
              id={
                t.href === "/resultados"
                  ? "onboarding-tab-resultados"
                  : undefined
              }
              className={`relative min-w-0 flex-1 py-2 text-center no-underline transition lg:flex lg:flex-none lg:items-center lg:rounded-xl lg:px-3 lg:py-3 lg:text-left hover:lg:bg-white/5 ${t.href === "/elecciones" ? "hidden lg:flex" : ""}`}
              style={{
                color: active ? "var(--gold)" : "var(--dim)",
                background: active ? "linear-gradient(90deg, rgba(242,182,50,0.12), transparent)" : undefined,
                boxShadow: active ? "inset 3px 0 0 var(--gold)" : undefined,
              }}
            >
              <div className="relative inline-flex flex-col items-center lg:w-full lg:flex-1 lg:flex-row lg:items-center lg:gap-3">
                <div className="text-lg leading-none lg:text-base">{t.icon}</div>
                <div className="mt-1 text-[10px] font-medium lg:mt-0 lg:text-sm">{t.label}</div>
                {mostrarBadge && (
                  <span
                    className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold"
                    style={{
                      background: "var(--red)",
                      color: "#fff",
                      boxShadow: "0 0 0 2px #06120b",
                    }}
                  >
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </div>
              {t.href === "/elecciones" && badgeElecciones > 0 && (
                <span
                  className="ml-auto hidden rounded-full px-2 py-0.5 text-[10px] font-semibold lg:inline-flex"
                  style={{ background: "var(--red)", color: "#fff" }}
                >
                  abiertas
                </span>
              )}
            </Link>
          );
          })}
        </div>

        <div className="hidden flex-col gap-3 border-t border-white/10 pt-5 lg:mt-auto lg:flex">
          <Link href="/como-se-juega" className="flex items-center gap-3 px-3 text-sm no-underline" style={{ color: "var(--dim)" }}>
            <span aria-hidden="true">❓</span> Cómo se juega
          </Link>
          <Link href="/config/correcciones" className="flex items-center gap-3 px-3 text-sm no-underline" style={{ color: "var(--dim)" }}>
            <span aria-hidden="true">📋</span> Historial
          </Link>
          <div className="px-3 text-sm" style={{ color: "var(--dim)" }}>
            <BotonAyuda />
          </div>
          <div className="px-3 text-sm" style={{ color: "var(--dim)" }}>
            <BotonNotificaciones />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="w-12 flex-none py-2 text-center transition lg:mt-3 lg:w-auto lg:flex lg:flex-none lg:items-center lg:gap-3 lg:rounded-xl lg:px-3 lg:py-3 lg:text-left lg:hover:bg-white/5"
          style={{ color: "var(--dim)" }}
        >
          <div className="flex justify-center">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </div>
          <div className="mt-1 text-[10px] font-medium lg:mt-0 lg:text-sm">Salir</div>
        </button>
      </nav>

      {confirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-5"
          style={{ background: "rgba(0,0,0,0.7)" }}
          onClick={() => !loading && setConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl p-6 text-center"
            style={{
              background: "var(--g1)",
              border: "1px solid rgba(226,59,77,0.4)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-4xl">🚪</div>
            <h2 className="bebas mt-3 text-2xl">¿Cerrar sesión?</h2>
            <p className="mt-2 text-xs" style={{ color: "var(--dim)" }}>
              Vas a tener que volver a ingresar con tu email y clave.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirm(false)}
                disabled={loading}
                className="flex-1 rounded-xl border py-3 text-sm font-bold transition disabled:opacity-50"
                style={{
                  borderColor: "rgba(255,255,255,0.15)",
                  color: "var(--dim)",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loading}
                className="flex-1 rounded-xl py-3 text-sm font-bold transition disabled:opacity-50"
                style={{ background: "var(--red)", color: "#fff" }}
              >
                {loading ? "Saliendo..." : "Salir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
