import { Link } from "react-router-dom";

// ---------------------------------------------------------------------
// Moldura das telas de quem ainda não entrou (login, cadastro, pedir o
// link e criar a senha nova): a marca, a frase do A Par com a cascata em
// miniatura à esquerda e o formulário no papel à direita. No celular, a
// frase fica em cima e o formulário embaixo.
// ---------------------------------------------------------------------

// A cascata do Início em miniatura: a renda, menos os gastos de cada grupo,
// vira a sobra. Mesmas cores dos gráficos do app (theme/tailwind.css).
const BARRAS = [
  { nome: "Renda", y: 8, altura: 112, cor: "--cor-grafico-total" },
  { nome: "Fixos", y: 8, altura: 40, cor: "--cor-grafico-fixo" },
  { nome: "Essenciais", y: 48, altura: 28, cor: "--cor-grafico-essencial" },
  { nome: "Supérfluos", y: 76, altura: 16, cor: "--cor-grafico-superfluo" },
  { nome: "Sobra", y: 92, altura: 28, cor: "--cor-grafico-total" },
];

function MiniCascata() {
  return (
    <svg
      viewBox="0 0 340 146"
      role="img"
      aria-label="Exemplo: a renda, menos os gastos fixos, essenciais e supérfluos, vira a sobra."
      className="w-full max-w-sm"
    >
      <line
        x1="0"
        x2="340"
        y1="120.5"
        y2="120.5"
        style={{ stroke: "rgb(var(--cor-borda))" }}
      />
      {BARRAS.map((b, i) => (
        <g key={b.nome}>
          <rect
            x={i * 68 + 10}
            y={b.y}
            width="48"
            height={b.altura}
            rx="4"
            style={{ fill: `rgb(var(${b.cor}))` }}
          />
          <text
            x={i * 68 + 34}
            y="140"
            textAnchor="middle"
            style={{ fill: "rgb(var(--cor-grafico-eixo))", fontSize: 12 }}
          >
            {b.nome}
          </text>
        </g>
      ))}
    </svg>
  );
}

// aviso: mensagem deixada por outra tela (ex.: "Senha alterada.")
export default function TelaDeEntrada({ aviso, children }) {
  return (
    <div className="flex min-h-screen flex-col px-4 py-6 sm:px-8 lg:px-16">
      <p className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-ardosia font-bold text-nevoa">
          A
        </span>
        <span className="text-lg font-bold text-ardosia">A Par</span>
      </p>

      <div className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 py-10 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
        <div className="flex flex-col gap-10">
          <p className="max-w-md text-balance font-titulo text-[1.75rem] font-semibold leading-tight tracking-tight text-ardosia sm:text-4xl lg:text-5xl">
            Quanto sobra no fim do mês, para você e para a casa.
          </p>
          <div className="hidden sm:block">
            <MiniCascata />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {aviso && (
            <p
              role="status"
              className="rounded-xl bg-salvia/60 px-4 py-3 text-sm text-grafite"
            >
              {aviso}
            </p>
          )}
          <div className="rounded-2xl bg-cartao p-6 sm:p-8">{children}</div>
        </div>
      </div>

      <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muda">
        <Link to="/termos" className="hover:text-ardosia hover:underline">
          Termos de Uso
        </Link>
        <Link to="/privacidade" className="hover:text-ardosia hover:underline">
          Política de Privacidade
        </Link>
      </nav>
    </div>
  );
}
