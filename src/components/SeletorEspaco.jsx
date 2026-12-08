import { User, Users } from "lucide-react";

// "Eu / Família" na barra lateral. Só aparece para quem tem Família.
// espacos = retorno de useEspacos()
export default function SeletorEspaco({ espacos }) {
  const { familia, individual, ativo, escolher } = espacos;
  if (!familia || !individual) return null;

  const opcoes = [
    { id: individual, rotulo: "Eu", dica: "Suas finanças pessoais", Icone: User },
    { id: familia.id, rotulo: "Família", dica: familia.nome, Icone: Users },
  ];

  return (
    <div className="mb-6 px-2" data-tour="espaco">
      <p className="mb-2 px-2 text-xs text-muda" id="rotulo-espaco">
        Vendo as finanças de
      </p>
      <div
        role="radiogroup"
        aria-labelledby="rotulo-espaco"
        className="grid grid-cols-2 gap-1 rounded-xl bg-nevoa p-1"
      >
        {opcoes.map(({ id, rotulo, dica, Icone }) => {
          const marcado = ativo === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={marcado}
              onClick={() => !marcado && escolher(id)}
              title={dica}
              className={`flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-sm transition
                focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60
                ${
                  marcado
                    ? "bg-cartao font-semibold text-ardosia shadow-sm"
                    : "text-muda hover:text-ardosia"
                }`}
            >
              <Icone size={16} className="shrink-0" aria-hidden />
              <span className="truncate">{rotulo}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
