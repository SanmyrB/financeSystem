import { Eye, EyeOff } from "lucide-react";
import useMoeda, { alternarValores } from "../hooks/useMoeda";

// O olho do cabeçalho: esconde ou mostra os valores em todas as telas
export default function BotaoOlho() {
  const { oculto } = useMoeda();
  return (
    <button
      type="button"
      onClick={alternarValores}
      aria-pressed={oculto}
      aria-label="Ocultar valores"
      title={oculto ? "Mostrar valores" : "Ocultar valores"}
      data-tour="ocultar"
      className="flex size-10 shrink-0 items-center justify-center rounded-full border border-borda/70 text-grafite transition hover:bg-cartao hover:text-ardosia focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste"
    >
      {oculto ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
    </button>
  );
}
