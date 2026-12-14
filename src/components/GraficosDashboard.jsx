import {
  ComposedChart,
  Bar,
  Scatter,
  Cell,
  LineChart,
  Line,
  ReferenceDot,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

// ---------------------------------------------------------------------
// Gráficos do Dashboard. Ficam num arquivo baixado à parte (veja
// pages/dashboard.jsx): a biblioteca de gráficos é a maior parte do código
// da página, e assim os números aparecem sem esperar por ela.
// ---------------------------------------------------------------------

// Quem pediu ao sistema para reduzir os movimentos vê os gráficos já
// desenhados (a animação do recharts é feita em JavaScript, e a regra de
// CSS de theme/tailwind.css não chega nela)
const animar = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const COR_CASCATA = {
  ok: "rgb(var(--cor-grafico-gasto))",
  meta_ok: "rgb(var(--cor-grafico-gasto))",
  atencao: "rgb(var(--cor-grafico-alerta))",
  estourou: "rgb(var(--cor-grafico-estouro))",
};

const marcaOrcado = ({ cx, cy }) =>
  cx == null || cy == null ? null : (
    <line
      x1={cx - 22}
      x2={cx + 22}
      y1={cy}
      y2={cy}
      stroke="rgb(var(--cor-grafite))"
      strokeWidth={2}
      strokeDasharray="4 2"
    />
  );

// "Da renda até a sobra". comOrcado: desenha a marca do orçado
// mostrar e eixo: formatam o valor e os números do eixo (ou escondem, com o
// olho do cabeçalho fechado; hooks/useMoeda.js)
export function GraficoCascata({ dados, comOrcado, mostrar, eixo }) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={dados}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="nome" tick={{ fontSize: 11 }} interval={0} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={eixo} width={44} />
          <Tooltip
            cursor={{ fill: "rgba(0,0,0,0.04)" }}
            content={({ active, payload }) => {
              const d = active && payload?.[0]?.payload;
              if (!d) return null;
              return (
                <div className="rounded-lg bg-cartao px-3 py-2 text-xs shadow-md ring-1 ring-borda/50">
                  <p className="font-semibold text-grafite">{d.nome}</p>
                  <p>
                    {d.tipo === "saida" ? "Gasto" : "Valor"}:{" "}
                    <strong>{mostrar(d.valor)}</strong>
                  </p>
                  {d.nome === "Sobra" && (
                    <p className="text-muda">antes de investir</p>
                  )}
                  {d.tipo === "aporte" && (
                    <p className="text-muda">
                      Sobra depois dos aportes: {mostrar(d.depois)}
                    </p>
                  )}
                  {d.orcado != null && (
                    <>
                      <p className="text-muda">
                        Orçado: {mostrar(d.orcado)} (
                        {Math.round((d.valor / d.orcado) * 100)}%)
                      </p>
                      {d.tipo === "saida" && (
                        <p
                          className={
                            d.situacao === "estourou"
                              ? "font-semibold text-erro"
                              : d.situacao === "atencao"
                                ? "text-amber-700 dark:text-amber-300"
                                : "text-muda"
                          }
                        >
                          {d.valor > d.orcado
                            ? `Passou ${mostrar(d.valor - d.orcado)}`
                            : `Resta ${mostrar(d.orcado - d.valor)}`}
                        </p>
                      )}
                    </>
                  )}
                </div>
              );
            }}
          />
          <Bar
            dataKey="base"
            stackId="a"
            fill="transparent"
            isAnimationActive={false}
          />
          <Bar
            dataKey="valor"
            stackId="a"
            radius={[4, 4, 0, 0]}
            isAnimationActive={animar}
          >
            {dados.map((d) => (
              <Cell
                key={d.nome}
                fill={
                  d.tipo === "total"
                    ? "rgb(var(--cor-grafico-total))"
                    : d.tipo === "aporte"
                      ? "rgb(var(--cor-ardosia))"
                      : COR_CASCATA[d.situacao]
                }
              />
            ))}
          </Bar>
          {comOrcado && (
            <Scatter
              dataKey="marca"
              shape={marcaOrcado}
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// "Ritmo de gastos": gasto acumulado do mês contra o mês típico.
// diaHoje e pontoHoje: marca de hoje sobre a linha do mês típico
export function GraficoRitmo({ pontos, diaHoje, pontoHoje, mostrar, eixo }) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={pontos}
          margin={{ top: 8, right: 8, left: 8, bottom: 16 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="dia"
            tick={{ fontSize: 11 }}
            label={{
              value: "Dia do mês",
              position: "insideBottom",
              offset: -10,
              fontSize: 11,
              fill: "rgb(var(--cor-grafico-eixo))",
            }}
          />
          <YAxis
            tick={{ fontSize: 11 }}
            tickFormatter={eixo}
            width={52}
            label={{
              value: "Gasto acumulado (R$)",
              angle: -90,
              position: "insideLeft",
              style: { textAnchor: "middle" },
              fontSize: 11,
              fill: "rgb(var(--cor-grafico-eixo))",
            }}
          />
          <Tooltip
            formatter={(v, nome) => [mostrar(v), nome]}
            labelFormatter={(d) => `Dia ${d}`}
          />
          <Legend
            verticalAlign="top"
            align="left"
            iconType="square"
            wrapperStyle={{ fontSize: 12, paddingBottom: 8 }}
            formatter={(nome) => <span className="text-muda">{nome}</span>}
          />
          <Line
            type="monotone"
            dataKey="tipico"
            name="Mês típico"
            stroke="rgb(var(--cor-grafico-apoio))"
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={animar}
          />
          <Line
            type="monotone"
            dataKey="gasto"
            name="Mês selecionado"
            stroke="rgb(var(--cor-grafico-linha))"
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={animar}
          />
          {/* Hoje sobre a linha do mês típico */}
          {diaHoje && pontoHoje?.tipico != null && (
            <ReferenceDot
              x={diaHoje}
              y={pontoHoje.tipico}
              r={4}
              fill="rgb(var(--cor-grafico-apoio))"
              stroke="rgb(var(--cor-cartao))"
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
