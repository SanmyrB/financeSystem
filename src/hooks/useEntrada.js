import { useLocation, useNavigate } from "react-router-dom";
import { ROTAS } from "../utils/rotas";

// A tela de entrada (pages/authPage.jsx) mostra o aviso que outra tela deixa
// ao mandar a pessoa para lá ("Senha alterada. Entre com a senha nova."). O
// aviso vai no state da navegação, e só estas duas funções o conhecem.

// irParaEntrada(aviso?, { replace }?)
export function useIrParaEntrada() {
  const navigate = useNavigate();
  return (aviso, { replace = false } = {}) =>
    navigate(ROTAS.entrada, { replace, state: aviso ? { aviso } : undefined });
}

export const useAvisoDaEntrada = () => useLocation().state?.aviso;
