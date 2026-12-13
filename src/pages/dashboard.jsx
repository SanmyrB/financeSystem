import { lazy, Suspense, useState, useEffect, useMemo } from "react";
import {
  TrendingUp,
  TrendingDown,
  Eye,
  EyeOff,
  AlertTriangle,
} from "lucide-react";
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

// Os gráficos (e a biblioteca recharts, a maior parte do código desta
// página) vêm num arquivo à parte. O download começa junto com o da
// página, em paralelo com as consultas: os números aparecem sem esperar
// por ele e, até ele chegar, fica o esqueleto no lugar do gráfico.
const graficos = import("../components/GraficosDashboard");
const GraficoCascata = lazy(() =>
  graficos.then((m) => ({ default: m.GraficoCascata })),
);
const GraficoRitmo = lazy(() =>
  graficos.then((m) => ({ default: m.GraficoRitmo })),
);

const COR_BARRA = {
  ok: "bg-ardosia",
  meta_ok: "bg-green-600",
  atencao: "bg-amber-400",
  estourou: "bg-erro",
};

const brl = (v) =>
  (Number(v) || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

// Datas das leituras do mês: as mesmas no useEffect e na consulta ao cache
function datasDoMes({ ano, mes }) {
  const { inicio, fim } = periodoDoMes(ano, mes);
  const antes = mesAntes(ano, mes, MESES_TIPICO);
  return { inicio, fim, inicioAntes: periodoDoMes(antes.ano, antes.mes).inicio };
}

// O mês que já está no cache (services/cache.js), ou null se falta algo
function mesDoCache(periodo) {
  const { inicio, fim, inicioAntes } = datasDoMes(periodo);
  const lista = buscarLancamentos.agora(inicio, fim);
  const saldo = buscarSaldoAte.agora(fim);
  const anteriores = buscarGastosEntre.agora(inicioAntes, inicio);
  return lista && saldo && anteriores ? { lista, saldo, anteriores } : null;
}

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
  // Voltando à página, o que já está no cache aparece na hora, sem
  // esqueleto; as buscas abaixo atualizam se estiver velho (services/cache.js)
  const [doCache] = useState(() => mesDoCache(periodo));
  const [limites, setLimites] = useState(
    () => buscarLimitesDeData.agora() ?? {},
  );
  const [lancamentos, setLancamentos] = useState(doCache?.lista ?? []);
  const [saldo, setSaldo] = useState(
    doCache?.saldo ?? { total: 0, porCarteira: {} },
  );

  const [gastosAntes, setGastosAntes] = useState(doCache?.anteriores ?? []);
  const [categoriasBanco, setCategoriasBanco] = useState(
    () => buscarCategorias.agora() ?? [],
  );
  const [metas, setMetas] = useState(() => buscarMetasCalculadas.agora() ?? []);

  const [versao, setVersao] = useState(0);

  const chave = `${periodo.ano}-${periodo.mes}-${versao}`;
  const [carregado, setCarregado] = useState(doCache ? chave : null);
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
    const { inicio, fim, inicioAntes } = datasDoMes(periodo);
    Promise.all([
      buscarLancamentos(inicio, fim),
      buscarSaldoAte(fim),
      buscarGastosEntre(inicioAntes, inicio),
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
            <Suspense fallback={<Carregando altura="h-64" />}>
              <GraficoCascata
                dados={dadosCascata}
                comOrcado={!!orcGrupo}
                mostrar={mostrar}
              />
            </Suspense>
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
          <Suspense fallback={<Carregando altura="h-72" />}>
            <GraficoRitmo
              pontos={ritmo.pontos}
              diaHoje={diaHoje}
              pontoHoje={pontoHoje}
              mostrar={mostrar}
            />
          </Suspense>
        )}
      </Card>

      <TutorialDaPagina nome="dashboard" session={session} pronto={!esperando} />
    </div>
  );
}
