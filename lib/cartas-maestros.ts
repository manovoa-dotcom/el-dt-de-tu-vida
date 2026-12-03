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
  {
    id: "lombardi",
    nombre: "Ricardo Caruso Lombardi",
    imagen: "/cards/dt-argentinos/Lombardi.png",
    pdf: "/cards/dt-argentinos/Lombardi.pdf",
  },
  {
    id: "menotti",
    nombre: "César Luis Menotti",
    imagen: "/cards/dt-argentinos/menotti.png",
    pdf: "/cards/dt-argentinos/menotti.pdf",
  },
  {
    id: "veira",
    nombre: "Bambino Veira",
    imagen: "/cards/dt-argentinos/veira.png",
    pdf: "/cards/dt-argentinos/Veira.pdf",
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
