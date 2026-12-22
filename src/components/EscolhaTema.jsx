import { useState } from "react";
import { Monitor, Sun, Moon } from "lucide-react";
import { TEMAS, lerTema, salvarTema } from "../utils/tema";

const ICONES = {
  sistema: <Monitor className="size-5" aria-hidden />,
  claro: <Sun className="size-5" aria-hidden />,
  escuro: <Moon className="size-5" aria-hidden />,
};

// Tema claro, escuro ou o do navegador, em três botões lado a lado (menu
// da conta). Vale para este navegador.
export default function EscolhaTema() {
  const [tema, setTema] = useState(lerTema);

  function escolher(valor) {
    setTema(valor);
    salvarTema(valor);
  }

  return (
    <div
      role="radiogroup"
      aria-label="Tema"
      className="grid grid-cols-3 gap-1 rounded-xl bg-nevoa p-1"
    >
      {TEMAS.map((t) => {
        const marcado = tema === t.valor;
        return (
          <button
            key={t.valor}
            type="button"
            role="radio"
            aria-checked={marcado}
            onClick={() => escolher(t.valor)}
            title={t.dica}
            className={`flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-xs transition
              focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60
              ${marcado ? "bg-cartao font-semibold text-ardosia shadow-sm" : "text-muda hover:text-ardosia"}`}
          >
            {ICONES[t.valor]}
            {t.rotulo}
          </button>
        );
      })}
    </div>
  );
}
