import { useState } from "react";
import { Monitor, Sun, Moon } from "lucide-react";
import { TEMAS, lerTema, salvarTema } from "../utils/tema";

const ICONES = {
  sistema: <Monitor className="size-5" aria-hidden />,
  claro: <Sun className="size-5" aria-hidden />,
  escuro: <Moon className="size-5" aria-hidden />,
};

const DESCRICOES = {
  sistema: "Segue o tema do navegador e troca sozinho.",
  claro: "Sempre claro.",
  escuro: "Sempre escuro.",
};

// Escolha do tema (claro, escuro ou o do sistema). Vale para este navegador.
// compacto: três botões lado a lado (menu da conta)
export default function EscolhaTema({ compacto = false }) {
  const [tema, setTema] = useState(lerTema);

  function escolher(valor) {
    setTema(valor);
    salvarTema(valor);
  }

  if (compacto)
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
              title={t.rotulo}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-xs transition
                focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60
                ${marcado ? "bg-cartao font-semibold text-ardosia shadow-sm" : "text-muda hover:text-ardosia"}`}
            >
              {ICONES[t.valor]}
              {t.valor === "sistema" ? "Navegador" : t.rotulo}
            </button>
          );
        })}
      </div>
    );

  return (
    <fieldset>
      <legend className="sr-only">Tema</legend>
      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
        {TEMAS.map((t) => {
          const marcado = tema === t.valor;
          return (
            <label
              key={t.valor}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition
                focus-within:ring-4 focus-within:ring-celeste/40
                ${marcado ? "border-ardosia bg-celeste/20" : "border-borda hover:border-ardosia"}`}
            >
              <input
                type="radio"
                name="tema"
                value={t.valor}
                checked={marcado}
                onChange={() => escolher(t.valor)}
                className="sr-only"
              />
              <span className={marcado ? "text-ardosia" : "text-muda"}>
                {ICONES[t.valor]}
              </span>
              <span>
                <span className="block font-medium text-grafite">
                  {t.rotulo}
                </span>
                <span className="block text-sm text-muda">
                  {DESCRICOES[t.valor]}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muda">
        A escolha fica guardada neste navegador. Em outro aparelho, escolha de
        novo.
      </p>
    </fieldset>
  );
}
