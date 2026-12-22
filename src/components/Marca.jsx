// O círculo com o "A" e o nome do app. No topo da barra lateral o círculo é
// um pouco menor e mais leve que nas telas de entrada (gravura, dez/2026).
const VARIANTES = {
  // Telas de quem ainda não entrou (TelaDeEntrada.jsx)
  entrada: { linha: "gap-2", circulo: "size-8 font-bold text-nevoa" },
  // Topo da barra lateral (sideBar.jsx)
  barra: {
    linha: "gap-2.5",
    circulo: "size-[1.875rem] text-sm font-semibold text-cartao",
  },
};

export default function Marca({ onde = "entrada" }) {
  const { linha, circulo } = VARIANTES[onde];
  return (
    <div className={`flex items-center ${linha}`}>
      <span
        className={`flex items-center justify-center rounded-full bg-ardosia ${circulo}`}
      >
        A
      </span>
      <span className="font-titulo text-[1.2rem] font-medium text-ardosia">
        A Par
      </span>
    </div>
  );
}
