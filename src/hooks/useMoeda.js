import { useMemo, useSyncExternalStore } from "react";
import { formatadores } from "../utils/moeda";

// ---------------------------------------------------------------------
// "Ocultar valores": o olho do cabeçalho (components/BotaoOlho.jsx) vale
// para o app todo. A escolha fica neste aparelho (só o liga/desliga, sem
// nenhum valor) e é a mesma chave que o Dashboard usava, para quem já
// tinha escondido continuar assim.
// ---------------------------------------------------------------------

const CHAVE = "saldoOculto";
const ouvintes = new Set();

function ler() {
  try {
    return localStorage.getItem(CHAVE) === "true";
  } catch {
    return false;
  }
}

let oculto = ler();

function avisar() {
  ouvintes.forEach((f) => f());
}

// Outra aba do mesmo navegador mudou: acompanha
function outraAba(e) {
  if (e.key !== CHAVE) return;
  oculto = ler();
  avisar();
}

function assinar(f) {
  if (ouvintes.size === 0) window.addEventListener("storage", outraAba);
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
    if (ouvintes.size === 0) window.removeEventListener("storage", outraAba);
  };
}

const agora = () => oculto;

export function alternarValores() {
  oculto = !oculto;
  try {
    localStorage.setItem(CHAVE, String(oculto));
  } catch {
    // navegador sem localStorage: vale até fechar a aba
  }
  avisar();
}

// { oculto, brl, preco, compacto }: formatam o valor, ou o escondem com o
// olho fechado. Toda tela que mostra dinheiro usa este hook, para mudar na
// hora em que o olho é tocado.
export default function useMoeda() {
  const fechado = useSyncExternalStore(assinar, agora);
  return useMemo(() => formatadores(fechado), [fechado]);
}
