import { useState, useEffect, useMemo } from "react";
import {
  TrendingUp,
  TrendingDown,
  Eye,
  EyeOff,
  AlertTriangle,
} from "lucide-react";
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
import ModalTransacao from "../components/ModalTransacao";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import Esqueleto from "../components/Esqueleto";
import SeletorMes from "../components/selectMonth";
import {
  buscarLancamentos,
  buscarLimitesDeData,
  buscarSaldoAte,
  buscarGastosEntre,
} from "../services/searchData";
import { buscarCategorias } from "../services/searchCategory";
import { buscarMetasCalculadas } from "../services/investimentos";
import { periodoDoMes } from "../utils/data";
import { orcadosDasCategorias } from "../utils/orcamento";
import { orcadoDasMetas } from "../utils/investimentos";
import {
  resumo,
  cascata,
  ritmoComparado,
  porCategoria,
  orcadoPorGrupo,
  mesAntes,
} from "../utils/metricas";

const MESES_TIPICO = 6;
const MAX_CATEGORIAS = 7;

const COR_BARRA = {
  ok: "bg-ardosia",
  meta_ok: "bg-green-600",
  atencao: "bg-amber-400",
  estourou: "bg-erro",
};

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

const brl = (v) =>
  (Number(v) || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

const eixo = (v) =>
  (Number(v) || 0).toLocaleString("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  });

function Card({ titulo, children, className = "" }) {
  return (
    <section
      className={`min-w-0 rounded-2xl bg-cartao p-6 shadow-sm ${className}`}
    >
      {titulo && (
        <h2 className="mb-4 text-sm font-semibold text-grafite">{titulo}</h2>
      )}
      {children}
    </section>
  );
}

function Carregando({ altura = "h-52" }) {
  return <Esqueleto className={`block w-full ${altura} rounded-xl`} />;
}

function Vazio({ altura = "h-52", texto = "Sem lançamentos neste mês" }) {
  return (
    <div
      className={`flex ${altura} items-center justify-center rounded-xl bg-superficie text-sm text-muda`}
    >
      {texto}
    </div>
  );
}

export default function DashboardPage({ session }) {
  const [oculto, setOculto] = useState(
    () => localStorage.getItem("saldoOculto") === "true",
  );

  const hoje = new Date();
  const [periodo, setPeriodo] = useState({
    ano: hoje.getFullYear(),
    mes: hoje.getMonth() + 1,
  });
  const [limites, setLimites] = useState({});
  const [lancamentos, setLancamentos] = useState([]);
  const [saldo, setSaldo] = useState({ total: 0, porCarteira: {} });

  const [gastosAntes, setGastosAntes] = useState([]);
  const [categoriasBanco, setCategoriasBanco] = useState([]);
  const [metas, setMetas] = useState([]);

  const [versao, setVersao] = useState(0);

  const chave = `${periodo.ano}-${periodo.mes}-${versao}`;
  const [carregado, setCarregado] = useState(null);
  const esperando = !(carregado ?? "").startsWith(
    `${periodo.ano}-${periodo.mes}-`,
  );

  function alternar() {
    setOculto((v) => {
      localStorage.setItem("saldoOculto", !v);
      return !v;
    });
  }

  const mostrar = (v) => (oculto ? "R$ ••••••" : brl(v));

  useEffect(() => {
    buscarLimitesDeData().then(setLimites).catch(console.error);
    buscarCategorias().then(setCategoriasBanco).catch(console.error);
    buscarMetasCalculadas().then(setMetas).catch(console.error);
  }, [versao]);

  useEffect(() => {
    let ativo = true;
    const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
    const antes = mesAntes(periodo.ano, periodo.mes, MESES_TIPICO);
    Promise.all([
      buscarLancamentos(inicio, fim),
      buscarSaldoAte(fim),
      buscarGastosEntre(periodoDoMes(antes.ano, antes.mes).inicio, inicio),
    ])
      .then(([lista, saldoAte, anteriores]) => {
        if (!ativo) return;
        setLancamentos(lista ?? []);
        setSaldo(saldoAte);
        setGastosAntes(anteriores ?? []);
      })
      .catch(console.error)
      .finally(() => ativo && setCarregado(chave));
    return () => {
      ativo = false;
    };
  }, [periodo, versao, chave]);

  const r = useMemo(() => resumo(lancamentos), [lancamentos]);
  const orcamentos = useMemo(
    () => orcadosDasCategorias(categoriasBanco),
    [categoriasBanco],
  );
  const orcGrupo = useMemo(() => {
    const doMetas = orcadoDasMetas(metas);
    return orcamentos.length || doMetas
      ? orcadoPorGrupo(orcamentos, categoriasBanco, doMetas)
      : null;
  }, [orcamentos, categoriasBanco, metas]);
  const dadosCascata = useMemo(() => cascata(r, orcGrupo), [r, orcGrupo]);

  const ehMesAtual =
    periodo.ano === hoje.getFullYear() && periodo.mes === hoje.getMonth() + 1;
  const diaHoje = ehMesAtual ? hoje.getDate() : null;
  const ritmo = useMemo(
    () =>
      ritmoComparado(
        lancamentos,
        gastosAntes,
        periodo.ano,
        periodo.mes,
        MESES_TIPICO,
        diaHoje,
      ),
    [lancamentos, gastosAntes, periodo, diaHoje],
  );
  const pontoHoje = ritmo.pontos[ritmo.diaRef - 1];
  const categorias = useMemo(
    () => porCategoria(lancamentos, orcamentos),
    [lancamentos, orcamentos],
  );
  // Todas as que estão em alerta + as maiores do resto
  const qtdAlerta = categorias.filter((c) => c.alerta).length;
  const categoriasCard = categorias.slice(0, qtdAlerta + MAX_CATEGORIAS);
  const semDados = !esperando && lancamentos.length === 0;

  const nomeMes = new Date(periodo.ano, periodo.mes - 1).toLocaleDateString(
    "pt-BR",
    { month: "long", year: "numeric" },
  );

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho
        titulo="Dashboard"
        session={session}
        rotuloAcao="Nova transação"
        Modal={ModalTransacao}
        onSalvo={() => setVersao((v) => v + 1)}
      >
        {/* data-tour: elementos que o tutorial destaca (utils/tutoriais.js) */}
        <div data-tour="mes">
          <SeletorMes
            ano={periodo.ano}
            mes={periodo.mes}
            min={limites.min}
            max={limites.max}
            onChange={(ano, mes) => setPeriodo({ ano, mes })}
          />
        </div>
      </Cabecalho>

      <div
        data-tour="resumo"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 2xl:grid-cols-4"
      >
        <Card className="sm:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-grafite">Saldo total</h2>
            <button
              type="button"
              onClick={alternar}
              aria-label={oculto ? "Mostrar valores" : "Ocultar valores"}
              data-tour="ocultar"
              className="rounded-full p-2 text-muda transition hover:bg-nevoa hover:text-ardosia"
            >
              {oculto ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          <p className="text-3xl font-bold text-ardosia lg:text-4xl">
            {esperando ? (
              <Esqueleto className="h-9 w-56 lg:h-10" />
            ) : (
              mostrar(saldo.total)
            )}
          </p>
          <p className="mt-2 text-sm text-muda">
            Sobra de {nomeMes}:{" "}
            {esperando ? (
              <Esqueleto className="h-4 w-24" />
            ) : (
              <span
                className={`font-semibold ${r.sobra < 0 ? "text-red-500 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}
              >
                {mostrar(r.sobra)}
              </span>
            )}
          </p>
          {!esperando && r.investiu > 0 && (
            <p className="text-xs text-muda">
              depois dos aportes:{" "}
              <strong
                className={r.sobraDepois < 0 ? "text-red-400" : "text-muda"}
              >
                {mostrar(r.sobraDepois)}
              </strong>
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muda">
            {esperando ? (
              <Esqueleto className="h-3 w-64" />
            ) : (
              Object.entries(saldo.porCarteira).map(([carteira, valor]) => (
                <span key={carteira}>
                  {carteira}:{" "}
                  <strong className="text-muda">{mostrar(valor)}</strong>
                </span>
              ))
            )}
          </div>
        </Card>

        <Card titulo="Entradas do mês">
          <p className="flex items-center gap-2 text-2xl font-bold text-green-600 dark:text-green-400 lg:text-3xl">
            <TrendingUp className="size-5 shrink-0 lg:size-6" />
            {esperando ? (
              <Esqueleto className="h-8 w-40" />
            ) : (
              <span className="truncate" title={mostrar(r.entradas)}>
                {mostrar(r.entradas)}
              </span>
            )}
          </p>
        </Card>

        <Card titulo="Saídas do mês">
          <p className="flex items-center gap-2 text-2xl font-bold text-red-500 dark:text-red-400 lg:text-3xl">
            <TrendingDown className="size-5 shrink-0 lg:size-6" />
            {esperando ? (
              <Esqueleto className="h-8 w-40" />
            ) : (
              <span className="truncate" title={mostrar(r.saidas)}>
                {mostrar(r.saidas)}
              </span>
            )}
          </p>
          {!esperando && r.investiu > 0 && (
            <p className="mt-2 text-xs text-muda">
              + {mostrar(r.investiu)} investidos (não é gasto)
            </p>
          )}
        </Card>
      </div>

      <div data-tour="graficos" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-grafite">
              Da renda até a sobra
            </h2>
            {orcGrupo && (
              <span className="flex items-center gap-1.5 text-xs text-muda">
                <span className="inline-block w-4 border-t-2 border-dashed border-grafite" />
                orçado
              </span>
            )}
          </div>
          {esperando ? (
            <Carregando altura="h-64" />
          ) : semDados ? (
            <Vazio altura="h-64" />
          ) : (
            <>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={dadosCascata}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="nome"
                      tick={{ fontSize: 11 }}
                      interval={0}
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickFormatter={eixo}
                      width={44}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(0,0,0,0.04)" }}
                      content={({ active, payload }) => {
                        const d = active && payload?.[0]?.payload;
                        if (!d) return null;
                        return (
                          <div className="rounded-lg bg-cartao px-3 py-2 text-xs shadow-md ring-1 ring-borda/50">
                            <p className="font-semibold text-grafite">
                              {d.nome}
                            </p>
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
                    <Bar dataKey="valor" stackId="a" radius={[4, 4, 0, 0]}>
                      {dadosCascata.map((d) => (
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
                    {orcGrupo && (
                      <Scatter
                        dataKey="marca"
                        shape={marcaOrcado}
                        isAnimationActive={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-grafite">
              Gastos por categoria
            </h2>
            {qtdAlerta > 0 && (
              <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-200">
                {qtdAlerta} perto ou acima do orçado
              </span>
            )}
          </div>
          {esperando ? (
            <Carregando altura="h-64" />
          ) : semDados ? (
            <Vazio altura="h-64" />
          ) : (
            <ul className="flex flex-col gap-3 text-sm">
              {categoriasCard.map((c) => {
                const largura = c.orcado
                  ? Math.min(c.pct, 1) * 100
                  : r.saidas
                    ? Math.min((c.gasto / r.saidas) * 100, 100)
                    : 0;
                return (
                  <li
                    key={c.id}
                    tabIndex={c.alerta ? 0 : undefined}
                    className="group relative flex flex-col gap-1 rounded-md outline-none"
                  >
                    {c.alerta && (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute -top-8 left-0 z-10 hidden whitespace-nowrap rounded-lg bg-grafite px-2.5 py-1 text-xs text-cartao shadow-md group-hover:block group-focus:block"
                      >
                        {Math.round(c.pct * 100)}% do orçado ·{" "}
                        {c.restante < 0
                          ? `passou ${mostrar(-c.restante)}`
                          : `resta ${mostrar(c.restante)}`}
                      </span>
                    )}
                    <div className="flex justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-grafite">
                        <span className="truncate">{c.categoria}</span>
                        {c.alerta && (
                          <AlertTriangle
                            size={14}
                            aria-label="Perto ou acima do orçado"
                            className={`shrink-0 ${
                              c.situacao === "estourou"
                                ? "text-erro"
                                : "text-amber-500"
                            }`}
                          />
                        )}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="font-semibold text-red-500 dark:text-red-400">
                          {mostrar(c.gasto)}
                        </span>
                        {c.orcado ? (
                          <span className="text-muda">
                            {" "}
                            de {mostrar(c.orcado)}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-nevoa">
                      <div
                        className={`h-1.5 rounded-full ${
                          c.orcado ? COR_BARRA[c.situacao] : "bg-ardosia/40"
                        }`}
                        style={{ width: `${largura}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="text-sm font-semibold text-grafite">Ritmo de gastos</h2>
        {!esperando && !semDados && ritmo.diferenca != null && (
          <p className="mb-4 mt-1 text-sm text-muda">
            <strong
              className={
                ritmo.diferenca > 0 ? "text-red-500 dark:text-red-400" : "text-green-600 dark:text-green-400"
              }
            >
              {mostrar(Math.abs(ritmo.diferenca))}
            </strong>{" "}
            {ritmo.diferenca > 0 ? "acima" : "abaixo"} do normal no dia{" "}
            {ritmo.diaRef}
            <span className="text-xs text-muda">
              {" "}
              · normal = mediana de {ritmo.qtdMeses}{" "}
              {ritmo.qtdMeses === 1 ? "mês anterior" : "meses anteriores"}
            </span>
          </p>
        )}
        {!esperando && !semDados && ritmo.diferenca == null && (
          <p className="mb-4 mt-1 text-xs text-muda">
            Ainda não há meses anteriores para comparar.
          </p>
        )}
        {esperando ? (
          <Carregando altura="mt-4 h-72" />
        ) : semDados ? (
          <Vazio />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={ritmo.pontos}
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
                  formatter={(nome) => (
                    <span className="text-muda">{nome}</span>
                  )}
                />
                <Line
                  type="monotone"
                  dataKey="tipico"
                  name="Mês típico"
                  stroke="rgb(var(--cor-grafico-apoio))"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="gasto"
                  name="Mês selecionado"
                  stroke="rgb(var(--cor-grafico-linha))"
                  strokeWidth={2.5}
                  dot={false}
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
        )}
      </Card>

      <TutorialDaPagina nome="dashboard" session={session} pronto={!esperando} />
    </div>
  );
}
