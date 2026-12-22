import { useEffect, useRef, useState } from "react";

// Caixa que abre por cima da página, presa ao botão que a abre (menu da
// conta, sino de avisos): fecha ao clicar fora dela ou apertar Esc.
// caixa: ref do elemento que envolve o botão e a caixa (clicar no botão de
// novo não conta como fora, e o próprio botão decide se fecha)
export default function usePopover() {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e) =>
      caixa.current && !caixa.current.contains(e.target) && setAberto(false);
    const esc = (e) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      window.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  return { aberto, setAberto, caixa };
}
