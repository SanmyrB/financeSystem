import { ChevronLeft, ChevronRight } from "lucide-react";

const chave = (a, m) => a * 12 + (m - 1);

export default function SeletorMes({ ano, mes, onChange, min, max }) {
  const atual = chave(ano, mes);
  const [minA, minM] = (min ?? "").split("-").map(Number);
  const [maxA, maxM] = (max ?? "").split("-").map(Number);
  const podeVoltar = !min || atual > chave(minA, minM);
  const podeAvancar = !max || atual < chave(maxA, maxM);

  function mover(delta) {
    const n = atual + delta;
    onChange(Math.floor(n / 12), (n % 12) + 1);
  }

  // "Novembro de 2026" (o "capitalize" do CSS deixava "Novembro De 2026")
  const nomeMes = new Date(ano, mes - 1).toLocaleDateString("pt-BR", {
    month: "long",
  });
  const nome = `${nomeMes.charAt(0).toUpperCase()}${nomeMes.slice(1)} de ${ano}`;
  const seta =
    "rounded-full p-1.5 text-ardosia transition hover:bg-superficie disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="flex h-10 items-center gap-1 rounded-lg border border-borda bg-cartao px-1.5">
      <button
        type="button"
        onClick={() => mover(-1)}
        disabled={!podeVoltar}
        className={seta}
        aria-label="Mês anterior"
      >
        <ChevronLeft size={18} />
      </button>
      <span className="min-w-36 text-center text-sm font-medium text-grafite">
        {nome}
      </span>
      <button
        type="button"
        onClick={() => mover(1)}
        disabled={!podeAvancar}
        className={seta}
        aria-label="Próximo mês"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
