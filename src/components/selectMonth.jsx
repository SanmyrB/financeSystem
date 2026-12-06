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
    "rounded-full p-2 text-ardosia transition hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="flex items-center gap-1 rounded-xl bg-white px-2 py-1 shadow-sm">
      <button
        type="button"
        onClick={() => mover(-1)}
        disabled={!podeVoltar}
        className={seta}
        aria-label="Mês anterior"
      >
        <ChevronLeft size={18} />
      </button>
      <span className="min-w-36 text-center text-sm font-semibold text-ardosia">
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
