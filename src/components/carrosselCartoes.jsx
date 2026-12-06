import { ChevronLeft, ChevronRight, Nfc, Pencil } from "lucide-react";

// Cada cartão ganha uma cor, na ordem. Cores fixas (não seguem o tema
// claro/escuro): o desenho imita o cartão de plástico.
const CORES = [
  "from-[#5B7690] to-[#2B3138]",
  "from-[#7FA3C0] to-[#5B7690]",
  "from-[#2B3138] to-[#46525E]",
  "from-[#9C8B76] to-[#6E604F]",
];

function CartaoVisual({ cartao, cor, onEditar }) {
  return (
    <div
      className={`relative flex aspect-[1.586] w-full flex-col justify-between overflow-hidden
        rounded-2xl bg-gradient-to-br ${cor} p-5 text-white shadow-lg`}
    >
      <span className="pointer-events-none absolute -right-16 -top-10 size-56 rounded-full bg-white/10" />

      <div className="relative flex items-start justify-between">
        <span className="text-sm text-white/80">Finanças</span>
        <span className="text-sm font-semibold">Crédito</span>
      </div>

      <div className="relative flex items-center gap-3">
        <span className="h-8 w-11 rounded-md bg-gradient-to-br from-[#E7D9C7] to-[#C9B79F]" />
        <Nfc size={22} className="text-white/80" />
      </div>

      <p className="relative truncate text-xl font-semibold tracking-wide">
        {cartao.nome}
      </p>

      <div className="relative flex items-end justify-between gap-2">
        <p className="text-xs text-white/80">
          {cartao.dia_fechamento && cartao.dia_vencimento
            ? `Fecha dia ${cartao.dia_fechamento} · vence dia ${cartao.dia_vencimento}`
            : "Datas da fatura não informadas"}
        </p>
        {onEditar && (
          <button
            type="button"
            onClick={() => onEditar(cartao)}
            aria-label={`Editar ${cartao.nome}`}
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/30"
          >
            <Pencil size={16} />
          </button>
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
            className={`absolute inset-0 translate-x-3 -translate-y-3 rounded-2xl bg-gradient-to-br
              ${CORES[(selecionado + 1) % CORES.length]} opacity-40`}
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
