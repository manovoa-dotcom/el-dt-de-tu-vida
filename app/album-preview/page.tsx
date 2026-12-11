"use client";

import { useState } from "react";

type AlbumSection = "album" | "pendientes" | "ediciones";

const albumSize = 12;

const sections: { id: AlbumSection; label: string; count?: number }[] = [
  { id: "album", label: "Mi álbum" },
  { id: "pendientes", label: "Por conseguir", count: albumSize },
  { id: "ediciones", label: "Ediciones" },
];

export default function AlbumPreviewPage() {
  const [section, setSection] = useState<AlbumSection>("album");

  return (
    <main
      className="min-h-screen px-4 pb-12 pt-6 text-white sm:px-7 sm:pt-10"
      style={{
        backgroundColor: "#08190f",
        backgroundImage:
          "radial-gradient(ellipse at 82% 0%, rgba(35, 112, 71, 0.42), transparent 38%)",
      }}
    >
      <div className="mx-auto max-w-5xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="bebas text-sm tracking-[0.2em] text-[#f2b632]">
              EL DT DE TU VIDA
            </p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9fb8a8]">
              Propuesta visual · Álbum de cartas
            </p>
          </div>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] text-[#c7d7cc]">
            Vista de prueba
          </span>
        </header>

        <section
          className="relative overflow-hidden rounded-[26px] border border-[#f2b632]/40 p-5 shadow-2xl sm:p-8"
          style={{
            background:
              "linear-gradient(125deg, rgba(27,79,57,0.98), rgba(8,25,15,0.98) 72%)",
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/[0.06]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 -top-12 h-48 w-48 rounded-full border border-white/[0.06]"
          />

          <div className="relative grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f2b632]">
                Tu colección personal
              </p>
              <h1 className="bebas mt-1 text-4xl leading-none sm:text-5xl">
                Álbum de cartas
              </h1>
              <p className="mt-3 max-w-lg text-xs leading-relaxed text-[#c3d3c8] sm:text-sm">
                Cada carta tiene su lugar. Descargá las que aparecen en Inicio
                para agregarlas a tu álbum.
              </p>
            </div>

            <div className="min-w-44 rounded-2xl border border-white/10 bg-black/15 p-4 sm:min-w-52">
              <div className="flex items-end justify-between gap-4">
                <span className="bebas text-3xl text-[#f2b632]">
                    0
                  <span className="text-lg text-white/55"> / {albumSize}</span>
                </span>
                <span className="pb-1 text-[10px] text-[#c3d3c8]">cartas reunidas</span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-label="Progreso del álbum"
                aria-valuenow={0}
                aria-valuemin={0}
                aria-valuemax={albumSize}
              >
                <div
                  className="h-full rounded-full bg-[#f2b632]"
                  style={{ width: "0%" }}
                />
              </div>
              <p className="mt-2 text-[10px] text-[#9fb8a8]">
                Volumen 01 · Maestros argentinos
              </p>
            </div>
          </div>
        </section>

        <nav
          aria-label="Secciones del álbum"
          className="mt-5 flex gap-2 overflow-x-auto pb-1"
        >
          {sections.map((item) => {
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSection(item.id)}
                className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-bold transition ${
                  isActive
                    ? "border-[#f2b632] bg-[#f2b632] text-[#12261c]"
                    : "border-white/10 bg-white/[0.04] text-[#c3d3c8] hover:bg-white/10"
                }`}
              >
                {item.label}
                {item.count !== undefined && (
                  <span className="ml-1.5 opacity-70">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        {section === "album" && (
          <section className="mt-6">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#9fb8a8]">
                  Volumen 01
                </p>
                <h2 className="bebas mt-0.5 text-2xl text-[#f2b632]">
                  Maestros argentinos
                </h2>
              </div>
              <span className="pb-1 text-[10px] text-[#9fb8a8]">
                0 de {albumSize}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-6">
              {Array.from({ length: albumSize }, (_, index) => {
                return (
                  <article key={`empty-${index}`} className="min-w-0">
                    <div className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl border border-dashed border-white/15 bg-[#10251a]">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-20"
                        style={{
                          backgroundImage:
                            "repeating-linear-gradient(135deg, transparent, transparent 10px, rgba(255,255,255,.07) 10px, rgba(255,255,255,.07) 11px)",
                        }}
                      />
                      <div className="relative text-center">
                        <span className="block text-xl text-white/25">?</span>
                        <span className="mt-1 block text-[8px] uppercase tracking-wider text-[#81998a]">
                          Vacía
                        </span>
                      </div>
                      <span className="absolute left-1.5 top-1.5 text-[9px] text-[#81998a]">
                        {index + 1}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-5 flex gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-4">
              <span aria-hidden="true" className="text-xl">
                📅
              </span>
              <p className="text-[11px] leading-relaxed text-[#c3d3c8]">
                <span className="font-bold text-white">3 cartas nuevas por semana.</span>{" "}
                Aparecen en Inicio: descargalas antes de que roten para sumarlas
                a su espacio. Si no, queda vacío.
              </p>
            </div>
          </section>
        )}

        {section === "pendientes" && (
          <section className="mt-6">
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#9fb8a8]">
                Te esperan
              </p>
              <h2 className="bebas mt-0.5 text-2xl text-[#f2b632]">
                Espacios por completar
              </h2>
              <p className="mt-1 text-xs text-[#9fb8a8]">
                Estas cartas todavía no están en tu álbum.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-6">
              {Array.from({ length: albumSize }, (_, index) => (
                <article
                  key={`pending-${index}`}
                  className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl border border-dashed border-white/15 bg-[#10251a]"
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(135deg, transparent, transparent 10px, rgba(255,255,255,.07) 10px, rgba(255,255,255,.07) 11px)",
                    }}
                  />
                  <div className="relative text-center">
                    <span className="block text-2xl text-white/25">?</span>
                    <span className="mt-1 block text-[8px] uppercase tracking-wider text-[#81998a]">
                      Por descubrir
                    </span>
                  </div>
                  <span className="absolute left-1.5 top-1.5 text-[9px] text-[#81998a]">
                    {index + 1}
                  </span>
                </article>
              ))}
            </div>
            <div className="mt-5 rounded-2xl border border-[#f2b632]/20 bg-[#f2b632]/[0.07] p-4">
              <p className="text-xs font-bold text-[#f2b632]">
                ¿Cómo sumás una carta?
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#c3d3c8]">
                Cuando una carta esté activa, descargala desde Inicio para
                agregarla a tu álbum. Si ya rotó y no la descargaste, su espacio
                seguirá vacío hasta que vuelva a aparecer o exista una opción
                para conseguirla.
              </p>
            </div>
          </section>
        )}

        {section === "ediciones" && (
          <section className="mt-6 space-y-3">
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#9fb8a8]">
                Colecciones temáticas
              </p>
              <h2 className="bebas mt-0.5 text-2xl text-[#f2b632]">
                Ediciones del álbum
              </h2>
            </div>
            <article className="flex items-center gap-4 rounded-2xl border border-[#f2b632]/35 bg-gradient-to-r from-[#1b4f39] to-[#10251a] p-4">
              <div className="grid h-16 w-12 shrink-0 place-items-center rounded-lg border border-[#f2b632]/50 bg-[#08190f]">
                <span className="bebas text-2xl text-[#f2b632]">01</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="bebas text-xl">Maestros argentinos</p>
                <p className="mt-0.5 text-[10px] text-[#9fb8a8]">
                  Volumen 01 · 0 de {albumSize} cartas
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/25">
                  <div
                    className="h-full rounded-full bg-[#f2b632]"
                    style={{ width: "0%" }}
                  />
                </div>
              </div>
              <span className="text-xl text-[#f2b632]" aria-hidden="true">
                →
              </span>
            </article>
            <article className="flex items-center gap-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.025] p-4 opacity-70">
              <div className="grid h-16 w-12 shrink-0 place-items-center rounded-lg border border-white/10 bg-[#10251a] text-xl text-white/35">
                🔒
              </div>
              <div className="min-w-0 flex-1">
                <p className="bebas text-xl text-[#c3d3c8]">Nueva edición</p>
                <p className="mt-0.5 text-[10px] text-[#81998a]">
                  Más colecciones próximamente
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[8px] font-bold uppercase tracking-wider text-[#9fb8a8]">
                Próxima
              </span>
            </article>
          </section>
        )}

        <footer className="mt-10 border-t border-white/[0.08] pt-4 text-center text-[9px] text-[#81998a]">
          Maqueta de diseño · El álbum todavía no guarda cartas
        </footer>
      </div>
    </main>
  );
}
