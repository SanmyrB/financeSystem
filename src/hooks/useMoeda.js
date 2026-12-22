import { useMemo, useSyncExternalStore } from "react";
import { formatadores } from "../utils/moeda";
import { CHAVES, gravarLocal, lerLocal } from "../utils/armazenamento";

// ---------------------------------------------------------------------
// "Ocultar valores": o olho do cabeçalho (components/BotaoOlho.jsx) vale
// para o app todo. A escolha fica neste aparelho (só o liga/desliga, sem
// nenhum valor) e é a mesma chave que o Dashboard usava (CHAVES.olho), para
// quem já tinha escondido continuar assim.
// ---------------------------------------------------------------------

const ouvintes = new Set();

const ler = () => lerLocal(CHAVES.olho) === "true";

let oculto = ler();

function avisar() {
  ouvintes.forEach((f) => f());
}

// Outra aba do mesmo navegador mudou: acompanha
function outraAba(e) {
  if (e.key !== CHAVES.olho) return;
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
  // Sem localStorage, vale até fechar a aba
  gravarLocal(CHAVES.olho, String(oculto));
  avisar();
}

// { oculto, brl, preco, compacto }: formatam o valor, ou o escondem com o
// olho fechado. Toda tela que mostra dinheiro usa este hook, para mudar na
// hora em que o olho é tocado.
export default function useMoeda() {
  const fechado = useSyncExternalStore(assinar, agora);
  return useMemo(() => formatadores(fechado), [fechado]);
}
