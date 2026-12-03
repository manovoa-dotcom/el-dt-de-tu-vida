export type CartaMaestro = {
  id: string;
  nombre: string;
  imagen: string;
  pdf: string;
};

export const CARTAS_MAESTROS: CartaMaestro[] = [
  {
    id: "basile",
    nombre: "Alfio Coco Basile",
    imagen: "/cards/dt-argentinos/Basile.png",
    pdf: "/cards/dt-argentinos/Basile.pdf",
  },
];

export function obtenerCartaMaestro(id: string | null | undefined) {
  return CARTAS_MAESTROS.find((carta) => carta.id === id) ?? CARTAS_MAESTROS[0];
}

export function obtenerSiguienteCartaMaestro(idActual: string) {
  const indiceActual = CARTAS_MAESTROS.findIndex((carta) => carta.id === idActual);
  const indiceSiguiente = indiceActual < 0 ? 0 : (indiceActual + 1) % CARTAS_MAESTROS.length;
  return CARTAS_MAESTROS[indiceSiguiente];
}
