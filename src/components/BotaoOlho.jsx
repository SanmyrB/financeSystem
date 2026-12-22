import { Eye, EyeOff } from "lucide-react";
import useMoeda, { alternarValores } from "../hooks/useMoeda";
import BotaoRedondo from "./BotaoRedondo";

// O olho do cabeçalho: esconde ou mostra os valores em todas as telas
export default function BotaoOlho() {
  const { oculto } = useMoeda();
  return (
    <BotaoRedondo
      onClick={alternarValores}
      aria-pressed={oculto}
      aria-label="Ocultar valores"
      title={oculto ? "Mostrar valores" : "Ocultar valores"}
    >
      {oculto ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
    </BotaoRedondo>
  );
}
