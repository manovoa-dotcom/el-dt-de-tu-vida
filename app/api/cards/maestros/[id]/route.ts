import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { CARTAS_MAESTROS } from "@/lib/cartas-maestros";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: RouteContext<"/api/cards/maestros/[id]">,
) {
  const { id } = await context.params;
  const carta = CARTAS_MAESTROS.find((item) => item.id === id);
  if (!carta) {
    return NextResponse.json({ error: "No se encontró la carta" }, { status: 404 });
  }

  const formato = new URL(request.url).searchParams.get("formato") ?? "png";
  if (formato !== "png" && formato !== "pdf") {
    return NextResponse.json({ error: "Formato no válido" }, { status: 400 });
  }

  const archivo = formato === "png" ? carta.imagen : carta.pdf;
  const nombreArchivo = `${carta.id}.${formato}`;

  try {
    const contenido = await readFile(
      path.join(process.cwd(), "public", archivo.slice(1)),
    );

    return new Response(new Uint8Array(contenido), {
      headers: {
        "Content-Type": formato === "png" ? "image/png" : "application/pdf",
        "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
        "Content-Length": String(contenido.byteLength),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(`Error al leer la descarga de la carta ${carta.id}:`, error);
    return NextResponse.json(
      { error: "No se pudo descargar la carta" },
      { status: 500 },
    );
  }
}
