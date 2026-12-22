export type CartaMaestro = {
  id: string;
  nombre: string;
  imagen: string;
  pdf: string;
};

export const CARTAS_MAESTROS: CartaMaestro[] = [
  {
    id: "alfaro-2",
    nombre: "Gustavo Alfaro",
    imagen: "/cards/maestros/Frases alfaro 2.png",
    pdf: "/cards/maestros/Frases alfaro 2.pdf",
  },
  {
    id: "alfaro-5",
    nombre: "Gustavo Alfaro",
    imagen: "/cards/maestros/Frases alfaro 5.png",
    pdf: "/cards/maestros/Frases alfaro 5.pdf",
  },
  {
    id: "bielsa-9",
    nombre: "Marcelo Bielsa",
    imagen: "/cards/maestros/Frases Bielsa 9.png",
    pdf: "/cards/maestros/Frases Bielsa 9.pdf",
  },
  {
    id: "bambino-1",
    nombre: "Bambino Veira",
    imagen: "/cards/maestros/Frases Bambino 1.png",
    pdf: "/cards/maestros/Frases Bambino 1.pdf",
  },
  {
    id: "bambino-6",
    nombre: "Bambino Veira",
    imagen: "/cards/maestros/Frases Bambino 6.png",
    pdf: "/cards/maestros/Frases Bambino 6.pdf",
  },
  {
    id: "cappa-3",
    nombre: "Ángel Cappa",
    imagen: "/cards/maestros/Frases Cappa 3.png",
    pdf: "/cards/maestros/Frases Cappa 3.pdf",
  },
  {
    id: "cappa-8",
    nombre: "Ángel Cappa",
    imagen: "/cards/maestros/Frases Cappa 8.png",
    pdf: "/cards/maestros/Frases Cappa 8.pdf",
  },
  {
    id: "caruso-4",
    nombre: "Ricardo Caruso Lombardi",
    imagen: "/cards/maestros/Frases Caruso 4.png",
    pdf: "/cards/maestros/Frases Caruso 4.pdf",
  },
  {
    id: "caruso-7",
    nombre: "Ricardo Caruso Lombardi",
    imagen: "/cards/maestros/Frases Caruso 7.png",
    pdf: "/cards/maestros/Frases Caruso 7.pdf",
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
