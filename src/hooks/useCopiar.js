import { useEffect, useState } from "react";

// Quanto tempo o botão diz "Copiado" antes de voltar ao normal
const COPIADO_MS = 2000;

// Copiar um texto para a área de transferência. copiado fica true por
// COPIADO_MS e volta sozinho; se a tela fechar antes, o tempo é cancelado.
// copiar(texto) rejeita quando o navegador não deixa copiar (sem permissão
// ou fora de https): quem chama diz à pessoa como copiar à mão.
export default function useCopiar() {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return;
    const timer = setTimeout(() => setCopiado(false), COPIADO_MS);
    return () => clearTimeout(timer);
  }, [copiado]);

  async function copiar(texto) {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
  }

  return { copiado, copiar };
}
