import { ChevronLeft, ChevronRight, Nfc, Pencil } from "lucide-react";

// Cada cartão ganha uma cor, na ordem. Cores fixas (não seguem o tema
// claro/escuro): o desenho imita o cartão de plástico. Desde a gravura
// (dez/2026), cor lisa com linhas finas de gravura, como numa cédula.
const CORES = ["bg-[#3A2318]", "bg-[#245BFF]", "bg-[#2B3138]", "bg-[#6E604F]"];

// Linhas da cédula (guilhochê): ondas cruzadas e elipses num canto. Conta
// feita uma vez só, ao carregar o arquivo.
const ONDAS = Array.from({ length: 22 }, (_, k) => {
  const pontos = [];
  for (let x = -10; x <= 330; x += 6) {
    const y =
      128 +
      k * 2.9 +
      26 * Math.sin(x / 38 + k * 0.28) +
      9 * Math.sin(x / 13 - k * 0.5);
    pontos.push(`${x} ${y.toFixed(1)}`);
  }
  return `M ${pontos.join(" L ")}`;
});
const ELIPSES = Array.from({ length: 14 }, (_, k) => ({
  r: 60 + k * 7,
  giro: k * 6,
}));

function LinhasDaCedula() {
  return (
    <svg
      viewBox="0 0 320 204"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute inset-0 size-full"
      fill="none"
      stroke="rgb(251 227 142 / 0.16)"
      strokeWidth=".7"
    >
      {ONDAS.map((d) => (
        <path key={d} d={d} />
      ))}
      {ELIPSES.map(({ r, giro }) => (
        <ellipse
          key={r}
          cx="285"
          cy="36"
          rx={r}
          ry={r * 0.72}
          transform={`rotate(${giro} 285 36)`}
        />
      ))}
    </svg>
  );
}

function CartaoVisual({ cartao, cor, onEditar }) {
  const temDatas = cartao.dia_fechamento && cartao.dia_vencimento;
  return (
    <div
      className={`relative flex aspect-[1.586] w-full flex-col justify-between overflow-hidden
        rounded-2xl ${cor} p-5 text-[#FDF2CC] shadow-lg`}
    >
      <LinhasDaCedula />

      <div className="relative flex items-start justify-between gap-3">
        <p className="min-w-0 truncate font-titulo text-[1.375rem] font-medium tracking-tight">
          {cartao.nome}
        </p>
        <Nfc size={22} className="shrink-0 opacity-80" aria-hidden />
      </div>

      {/* chip só em contorno */}
      <span
        aria-hidden="true"
        className="relative grid h-8 w-11 grid-cols-3 rounded-md border border-[#FDF2CC]/75"
      >
        <span className="col-start-2 border-x border-[#FDF2CC]/60" />
        <span className="absolute inset-x-0 top-1/2 border-t border-[#FDF2CC]/60" />
      </span>

      <div className="relative flex items-end justify-between gap-2 text-sm">
        {temDatas ? (
          <div className="flex gap-8">
            <p>
              <span className="block text-xs opacity-75">fecha</span>
              dia {cartao.dia_fechamento}
            </p>
            <p>
              <span className="block text-xs opacity-75">vence</span>
              dia {cartao.dia_vencimento}
            </p>
          </div>
        ) : (
          <p className="text-xs opacity-80">Datas da fatura não informadas</p>
        )}
        {onEditar ? (
          <button
            type="button"
            onClick={() => onEditar(cartao)}
            aria-label={`Editar ${cartao.nome}`}
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#FDF2CC]/40 transition hover:bg-[#FDF2CC]/15"
          >
            <Pencil size={16} />
          </button>
        ) : (
          <span className="text-xs opacity-80">crédito</span>
        )}
      </div>
    </div>
  );
}

// onEditar (opcional): mostra o lápis no cartão e recebe o cartão clicado
export default function CarrosselCartoes({
  cartoes,
  selecionado,
  onChange,
  onEditar,
}) {
  const total = cartoes.length;
  if (total === 0) return null;

  const atual = cartoes[selecionado];
  const mover = (d) => onChange((selecionado + d + total) % total);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-full max-w-sm">
        {/* cartão "empilhado" atrás quando existe mais de um */}
        {total > 1 && (
          <div
            className={`absolute inset-0 translate-x-4 -translate-y-3 rounded-2xl shadow-md
              ${CORES[(selecionado + 1) % CORES.length]} opacity-80`}
          />
        )}
        <div className="relative">
          <CartaoVisual
            cartao={atual}
            cor={CORES[selecionado % CORES.length]}
            onEditar={onEditar}
          />
        </div>
      </div>

      {total > 1 && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => mover(-1)}
            aria-label="Cartão anterior"
            className="rounded-full p-1.5 text-ardosia transition hover:bg-celeste/25"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex gap-1.5">
            {cartoes.map((c, i) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onChange(i)}
                aria-label={`Ver ${c.nome}`}
                aria-current={i === selecionado}
                className={`h-2 rounded-full transition-all
                  ${i === selecionado ? "w-5 bg-ardosia" : "w-2 bg-borda hover:bg-muda"}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => mover(1)}
            aria-label="Próximo cartão"
            className="rounded-full p-1.5 text-ardosia transition hover:bg-celeste/25"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
