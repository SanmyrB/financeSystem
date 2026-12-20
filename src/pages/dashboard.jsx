import { lazy, Suspense, useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import ModalTransacao from "../components/ModalTransacao";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import NinhoDoRenato from "../components/NinhoDoRenato";
import RevisaoDaSemana from "../components/RevisaoDaSemana";
import SaldoDaCasa from "../components/SaldoDaCasa";
import { jogoLigado } from "../utils/ninho";
import Esqueleto from "../components/Esqueleto";
import useMoeda from "../hooks/useMoeda";
import SeletorMes from "../components/selectMonth";
import {
  buscarLancamentosDoMes,
  buscarLimitesDeData,
  buscarSaldoAte,
  buscarGastosEntre,
} from "../services/searchData";
import {
  buscarJanelaDoMes,
  buscarJanelaEntre,
  buscarJanelaPorData,
  buscarLimitesDaJanela,
} from "../services/familia";
import { buscarCategorias, buscarHistorico } from "../services/searchCategory";
import { buscarMetasCalculadas } from "../services/investimentos";
import { periodoDoMes } from "../utils/data";
import { janelaHistorico, orcadosDasCategorias } from "../utils/orcamento";
import { mesesDaJanela, previsaoDaSobra } from "../utils/previsao";
import { orcadoDasMetas } from "../utils/investimentos";
import { orcadosPorNome } from "../utils/compartilhamentos";
import {
  resumo,
  cascata,
  ritmoComparado,
  porCategoria,
  orcadoPorGrupo,
  mesAntes,
} from "../utils/metricas";

const MESES_TIPICO = 6;
// Meses anteriores usados na previsão da sobra (mesma janela do Orçamento)
const MESES_PREVISAO = 6;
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
  meta_ok: "bg-entrada",
  atencao: "bg-alerta",
  estourou: "bg-erro",
};

// Datas das leituras do mês: as mesmas no useEffect e na consulta ao cache
function datasDoMes({ ano, mes }) {
  const { inicio, fim } = periodoDoMes(ano, mes);
  const antes = mesAntes(ano, mes, MESES_TIPICO);
  return {
    inicio,
    fim,
    inicioAntes: periodoDoMes(antes.ano, antes.mes).inicio,
  };
}

// Janela da mediana da previsão: os meses antes do mês atual
function janelaDaPrevisao() {
  const hoje = new Date();
  return janelaHistorico(
    hoje.getFullYear(),
    hoje.getMonth() + 1,
    MESES_PREVISAO,
  );
}

// De onde vêm os números. No espaço pessoal, dos lançamentos; na Família,
// da janela: os gastos que cada pessoa divide (services/familia.js), sem
// saldo de contas
const SEM_SALDO = { total: 0, porCarteira: {} };
const semSaldo = Object.assign(async () => SEM_SALDO, { agora: () => SEM_SALDO });
const PESSOAL = {
  doMes: buscarLancamentosDoMes,
  saldo: buscarSaldoAte,
  entre: buscarGastosEntre,
  limites: buscarLimitesDeData,
};
const DA_FAMILIA = {
  doMes: buscarJanelaDoMes,
  saldo: semSaldo,
  entre: buscarJanelaEntre,
  limites: buscarLimitesDaJanela,
};

// O mês que já está no cache (services/cache.js), ou null se falta algo
function mesDoCache(periodo, fontes) {
  const { inicio, fim, inicioAntes } = datasDoMes(periodo);
  const doMes = fontes.doMes.agora(inicio, fim);
  const saldo = fontes.saldo.agora(fim);
  const anteriores = fontes.entre.agora(inicioAntes, inicio);
  return doMes && saldo && anteriores ? { doMes, saldo, anteriores } : null;
}

// Seção direto no amarelo, sem caixa: só o título e o conteúdo
function Secao({ titulo, extra, children, className = "", ...resto }) {
  return (
    <section className={`flex min-w-0 flex-col ${className}`} {...resto}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold">{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

// O mês em relação a hoje: muda o tempo do verbo da frase do resumo
function tempoDoMes({ ano, mes }, anoHoje, mesHoje) {
  const a = ano * 12 + mes;
  const b = anoHoje * 12 + mesHoje;
  if (a < b) return "passado";
  return a > b ? "futuro" : "atual";
}

const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// A frase principal do Início: quanto sobra (ou falta) no mês
function fraseDaSobra({ r, tempo, mes, vazio, mostrar }) {
  if (vazio)
    return tempo === "passado"
      ? `Nenhum lançamento em ${mes}.`
      : `Nenhum lançamento em ${mes} ainda.`;
  if (tempo === "futuro")
    return r.saidas > 0
      ? `${maiuscula(mes)} já tem ${mostrar(r.saidas)} em saídas.`
      : `${maiuscula(mes)} já tem ${mostrar(r.entradas)} em entradas.`;
  if (r.sobra > 0)
    return `${tempo === "passado" ? "Sobraram" : "Sobram"} ${mostrar(r.sobra)} em ${mes}.`;
  if (r.sobra < 0)
    return `Em ${mes}, saiu ${mostrar(-r.sobra)} a mais do que entrou.`;
  return `Em ${mes}, entrou o mesmo que saiu.`;
}

// Na Família, que cuida só dos gastos da casa (sem entradas): quanto
// saiu no mês, no lugar da sobra
function fraseDosGastos({ r, tempo, mes, vazio, mostrar }) {
  if (vazio || r.saidas <= 0)
    return tempo === "passado"
      ? `Nenhum gasto da casa em ${mes}.`
      : `Nenhum gasto da casa em ${mes} ainda.`;
  if (tempo === "futuro")
    return `${maiuscula(mes)} já tem ${mostrar(r.saidas)} em gastos da casa.`;
  return tempo === "passado"
    ? `Os gastos da casa somaram ${mostrar(r.saidas)} em ${mes}.`
    : `Os gastos da casa somam ${mostrar(r.saidas)} em ${mes} até agora.`;
}

// Como o mês deve fechar (só no mês atual; utils/previsao.js)
function fraseDaPrevisao(p, mostrar) {
  const fecha = (v) =>
    v >= 0 ? `fecha com ${mostrar(v)}` : `fecha ${mostrar(-v)} no vermelho`;
  let texto = `Pagando só os fixos que faltam, o mês ${fecha(p.sobra)}.`;
  if (p.comOrcado != null)
    texto += ` Com os gastos variáveis até o orçado, ${fecha(p.comOrcado)}.`;
  return texto;
}

function fraseDosAportes(r, mostrar) {
  return r.sobraDepois >= 0
    ? `Depois dos aportes, ficam ${mostrar(r.sobraDepois)}.`
    : `Depois dos aportes, faltam ${mostrar(-r.sobraDepois)}.`;
}

// Um valor da faixa de baixo do resumo
function Valor({ rotulo, valor, esperando, mostrar, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-nevoa/75">{rotulo}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums">
        {esperando ? <Esqueleto className="h-7 w-28" /> : mostrar(valor)}
      </dd>
      {children}
    </div>
  );
}

// A conta da previsão, aberta só para quem quer ver
function ComoChegamos({ previsao: p, mostrar }) {
  const linha = "flex justify-between gap-4";
  const nomes = (lista) =>
    lista.map((x) => `${x.nome} ${mostrar(x.valor)}`).join(", ");
  return (
    <details className="mt-6 max-w-xl text-sm text-nevoa/80 lg:col-start-1 lg:row-start-2">
      <summary className="w-fit cursor-pointer rounded font-semibold text-nevoa underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nevoa focus-visible:ring-offset-2 focus-visible:ring-offset-ardosia">
        Como chegamos na previsão
      </summary>
      <div className="mt-3 flex flex-col gap-1.5">
        <p className={linha}>
          <span>Entradas esperadas</span>
          <strong className="tabular-nums text-nevoa">
            {mostrar(p.entradas)}
          </strong>
        </p>
        {p.faltaEntrar.length > 0 && (
          <p className="pl-3">Ainda vão entrar: {nomes(p.faltaEntrar)}.</p>
        )}
        <p className={linha}>
          <span>Já saiu no mês</span>
          <strong className="tabular-nums text-nevoa">
            − {mostrar(p.gastos)}
          </strong>
        </p>
        <p className={linha}>
          <span>Fixos que faltam</span>
          <strong className="tabular-nums text-nevoa">
            − {mostrar(p.fixos)}
          </strong>
        </p>
        {p.fixosQueFaltam.length > 0 && (
          <p className="pl-3">{nomes(p.fixosQueFaltam)}.</p>
        )}
        <p className="mt-2">
          O esperado de cada categoria é o orçado ou, sem orçado, a mediana dos
          últimos 6 meses. A compra no crédito conta no mês em que a fatura
          vence.
        </p>
      </div>
    </details>
  );
}

// O resumo do mês: o único bloco que chama atenção na página
// naFamilia: só os gastos (a Família não cuida das entradas), sem a sobra,
// a previsão e o saldo das contas
function Resumo({
  r,
  saldo,
  previsao,
  tempo,
  mes,
  vazio,
  esperando,
  mostrar,
  naFamilia = false,
}) {
  const carteiras = Object.entries(saldo.porCarteira);
  const aportes =
    !naFamilia && !vazio && r.investiu > 0 ? fraseDosAportes(r, mostrar) : "";
  const linhaDeBaixo = [
    aportes,
    previsao ? fraseDaPrevisao(previsao, mostrar) : "",
    naFamilia
      ? "São os gastos que cada pessoa divide com a casa, sem a descrição."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <section
      data-tour="resumo"
      aria-labelledby="titulo-sobra"
      className="grid rounded-2xl bg-ardosia p-6 text-nevoa sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-16 lg:p-10"
    >
      <div className="lg:col-start-1 lg:row-start-1">
        {esperando ? (
          <div className="flex flex-col gap-3" aria-label="Carregando">
            <Esqueleto className="h-9 w-full max-w-xl" />
            <Esqueleto className="h-5 w-full max-w-md" />
          </div>
        ) : (
          <>
            <h2
              id="titulo-sobra"
              className="max-w-3xl text-balance text-[1.75rem] font-semibold leading-tight tracking-tight text-nevoa lg:text-4xl"
            >
              {(naFamilia ? fraseDosGastos : fraseDaSobra)({
                r,
                tempo,
                mes,
                vazio,
                mostrar,
              })}
            </h2>
            {linhaDeBaixo && (
              <p
                data-tour="previsao"
                className="mt-3 max-w-2xl text-base text-nevoa/80"
              >
                {linhaDeBaixo}
              </p>
            )}
          </>
        )}
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 sm:flex sm:flex-wrap sm:gap-x-12 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:grid lg:gap-x-12 lg:gap-y-6 lg:self-start lg:border-l lg:border-nevoa/20 lg:pl-12">
        {!naFamilia && (
          <Valor
            rotulo="Entrou"
            valor={r.entradas}
            esperando={esperando}
            mostrar={mostrar}
          />
        )}
        <Valor
          rotulo={naFamilia ? "Gastos" : "Saiu"}
          valor={r.saidas}
          esperando={esperando}
          mostrar={mostrar}
        />
        {!esperando && r.investiu > 0 && (
          <Valor rotulo="Investido" valor={r.investiu} mostrar={mostrar} />
        )}
        {!naFamilia && (
          <Valor
            rotulo="Nas contas"
            valor={saldo.total}
            esperando={esperando}
            mostrar={mostrar}
          >
            {!esperando && carteiras.length > 1 && (
              <ul className="mt-1 text-sm text-nevoa/75">
                {carteiras.map(([carteira, valor]) => (
                  <li key={carteira} className="tabular-nums">
                    {carteira}: {mostrar(valor)}
                  </li>
                ))}
              </ul>
            )}
          </Valor>
        )}
      </dl>

      {!esperando && previsao && (
        <ComoChegamos previsao={previsao} mostrar={mostrar} />
      )}
    </section>
  );
}

function Carregando({ altura = "h-52" }) {
  return <Esqueleto className={`block w-full ${altura} rounded-xl`} />;
}

// Mês sem lançamento: diz o que fazer, não só que está vazio
function Vazio({ altura = "h-52", texto }) {
  return (
    <div
      className={`flex ${altura} items-center justify-center rounded-xl border border-dashed border-borda px-6 text-center text-sm text-muda`}
    >
      {texto}
    </div>
  );
}

export default function DashboardPage({ session }) {
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl: mostrar, compacto } = useMoeda();
  const jogo = jogoLigado(session);
  // Espaço ativo e Família (home.jsx passa useEspacos pelo Outlet)
  const espacos = useOutletContext();
  // A Família cuida só dos gastos da casa: sem renda, sobra e previsão
  const naFamilia = !!espacos?.naFamilia;
  // Enquanto os espaços carregam, ainda não se sabe de onde ler
  const espacosProntos = !espacos?.carregando;
  const fontes = naFamilia ? DA_FAMILIA : PESSOAL;

  const hoje = new Date();
  const anoHoje = hoje.getFullYear();
  const mesHoje = hoje.getMonth() + 1;
  const [periodo, setPeriodo] = useState({ ano: anoHoje, mes: mesHoje });
  // Voltando à página, o que já está no cache aparece na hora, sem
  // esqueleto; as buscas abaixo atualizam se estiver velho (services/cache.js)
  const [doCache] = useState(() =>
    espacosProntos ? mesDoCache(periodo, fontes) : null,
  );
  const [limites, setLimites] = useState(
    () => (espacosProntos && fontes.limites.agora()) || {},
  );
  // A previsão espera a data do primeiro lançamento (a mediana só conta os
  // meses desde ela), para não aparecer com outro valor por um instante
  const [limitesOk, setLimitesOk] = useState(
    () => espacosProntos && fontes.limites.agora() !== undefined,
  );
  // O que conta no mês: a compra no crédito pelo mês em que a fatura vence
  // (utils/competencia.js), inclusive no ritmo de gastos
  const [lancamentos, setLancamentos] = useState(doCache?.doMes.lista ?? []);
  const [saldo, setSaldo] = useState(
    doCache?.saldo ?? { total: 0, porCarteira: {} },
  );

  const [gastosAntes, setGastosAntes] = useState(doCache?.anteriores ?? []);
  const [categoriasBanco, setCategoriasBanco] = useState(
    () => buscarCategorias.agora() ?? [],
  );
  const [categoriasOk, setCategoriasOk] = useState(
    () => buscarCategorias.agora() !== undefined,
  );
  // Lançamentos dos meses antes do atual, para o esperado da previsão
  const [historico, setHistorico] = useState(() => {
    const j = janelaDaPrevisao();
    return buscarHistorico.agora(j.inicio, j.fim) ?? null;
  });
  const [metas, setMetas] = useState(() => buscarMetasCalculadas.agora() ?? []);

  const [versao, setVersao] = useState(0);

  const chave = `${periodo.ano}-${periodo.mes}-${versao}-${naFamilia}`;
  const [carregado, setCarregado] = useState(doCache ? chave : null);
  const esperando = !(carregado ?? "").startsWith(
    `${periodo.ano}-${periodo.mes}-`,
  );

  useEffect(() => {
    if (!espacosProntos) return;
    fontes.limites()
      .then((l) => {
        setLimites(l);
        setLimitesOk(true);
      })
      .catch(console.error);
    buscarCategorias()
      .then((cats) => {
        setCategoriasBanco(cats);
        setCategoriasOk(true);
      })
      .catch(console.error);
    const j = janelaDaPrevisao();
    buscarHistorico(j.inicio, j.fim).then(setHistorico).catch(console.error);
    buscarMetasCalculadas().then(setMetas).catch(console.error);
  }, [versao, espacosProntos, fontes]);

  useEffect(() => {
    if (!espacosProntos) return;
    let ativo = true;
    const { inicio, fim, inicioAntes } = datasDoMes(periodo);
    Promise.all([
      fontes.doMes(inicio, fim),
      fontes.saldo(fim),
      fontes.entre(inicioAntes, inicio),
    ])
      .then(([doMes, saldoAte, anteriores]) => {
        if (!ativo) return;
        setLancamentos(doMes.lista);
        setSaldo(saldoAte);
        setGastosAntes(anteriores ?? []);
      })
      .catch(console.error)
      .finally(() => ativo && setCarregado(chave));
    return () => {
      ativo = false;
    };
  }, [periodo, versao, chave, espacosProntos, fontes]);

  const r = useMemo(() => resumo(lancamentos), [lancamentos]);
  // Na Família, o orçado de cada categoria da casa vale para os gastos de
  // mesmo nome de todos (utils/compartilhamentos.js)
  const orcamentos = useMemo(
    () =>
      naFamilia
        ? orcadosPorNome(categoriasBanco)
        : orcadosDasCategorias(categoriasBanco),
    [naFamilia, categoriasBanco],
  );
  const orcGrupo = useMemo(() => {
    const doMetas = orcadoDasMetas(metas);
    return orcamentos.length || doMetas
      ? orcadoPorGrupo(orcamentos, categoriasBanco, doMetas)
      : null;
  }, [orcamentos, categoriasBanco, metas]);
  const dadosCascata = useMemo(() => cascata(r, orcGrupo), [r, orcGrupo]);

  const ehMesAtual = periodo.ano === anoHoje && periodo.mes === mesHoje;
  const tempo = tempoDoMes(periodo, anoHoje, mesHoje);
  // Na frase do resumo, o ano só aparece quando não é o atual
  const soMes = new Date(periodo.ano, periodo.mes - 1).toLocaleDateString(
    "pt-BR",
    { month: "long" },
  );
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
  // Só no mês atual: quanto deve sobrar no fim dele (utils/previsao.js)
  const previsao = useMemo(() => {
    if (naFamilia || !ehMesAtual || !categoriasOk || !limitesOk || !historico)
      return null;
    const j = janelaDaPrevisao();
    return previsaoDaSobra({
      lancamentos,
      categorias: categoriasBanco,
      historico,
      meses: mesesDaJanela(j.inicio, j.fim, limites.min),
    });
  }, [
    naFamilia,
    ehMesAtual,
    categoriasOk,
    limitesOk,
    historico,
    lancamentos,
    categoriasBanco,
    limites.min,
  ]);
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
  const mesDaFrase = periodo.ano === anoHoje ? soMes : nomeMes;

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-10 p-4 md:p-6 lg:gap-14 lg:p-8 2xl:p-12">
      <Cabecalho
        titulo="Início"
        saudacao
        session={session}
        // A Família não recebe lançamentos: cada um lança no próprio espaço
        rotuloAcao={naFamilia ? undefined : "Nova transação"}
        Modal={naFamilia ? undefined : ModalTransacao}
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

      <Resumo
        r={r}
        saldo={saldo}
        previsao={previsao}
        tempo={tempo}
        mes={mesDaFrase}
        vazio={semDados}
        esperando={esperando}
        mostrar={mostrar}
        naFamilia={naFamilia}
      />

      {/* Só na Família: quem deve a quem nos gastos da casa (acumulado, não
          muda com o mês escolhido) */}
      {naFamilia && (
        <Secao titulo="Acerto da casa">
          <SaldoDaCasa familia={espacos.familia} versao={versao} />
        </Secao>
      )}

      {/* Faixa de baixo, com menos peso: o hábito e a semana. Abrir o Início
          é a olhada do dia (gamificação, utils/ninho.js); o jogo pode ser
          desligado em Configurações */}
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-16">
        {jogo && <NinhoDoRenato session={session} />}
        <RevisaoDaSemana
          desde={limites.min}
          versao={versao}
          ler={naFamilia ? buscarJanelaPorData : undefined}
          soGastos={naFamilia}
          largo={!jogo}
          className={jogo ? "" : "lg:col-span-2"}
        />
      </div>

      <div
        data-tour="graficos"
        className="grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-16"
      >
        {/* Na Família não há renda: o gráfico fica só no espaço pessoal */}
        {!naFamilia && (
          <Secao
            titulo="Da renda até a sobra"
            extra={
              orcGrupo && (
                <span className="flex items-center gap-1.5 text-sm text-muda">
                  <span className="inline-block w-4 border-t-2 border-dashed border-grafite" />
                  orçado
                </span>
              )
            }
          >
            {esperando ? (
              <Carregando altura="h-64" />
            ) : semDados ? (
              <Vazio
                altura="h-64"
                texto="O caminho da renda até a sobra aparece aqui. Registre o primeiro lançamento do mês em “Nova transação”."
              />
            ) : (
              // No computador, o gráfico acompanha a altura da lista de
              // categorias ao lado (mínimo de 16rem)
              <div className="relative h-64 lg:h-auto lg:min-h-64 lg:flex-1">
                <Suspense fallback={<Carregando altura="h-full" />}>
                  <GraficoCascata
                    className="absolute inset-0"
                    dados={dadosCascata}
                    comOrcado={!!orcGrupo}
                    mostrar={mostrar}
                    eixo={compacto}
                  />
                </Suspense>
              </div>
            )}
          </Secao>
        )}

        <Secao
          titulo="Gastos por categoria"
          className={naFamilia ? "lg:col-span-2" : ""}
          extra={
            qtdAlerta > 0 && (
              <span className="rounded-full bg-alerta/15 px-2.5 py-0.5 text-sm font-medium text-alerta">
                {qtdAlerta} perto ou acima do orçado
              </span>
            )
          }
        >
          {esperando ? (
            <Carregando altura="h-64" />
          ) : semDados ? (
            <Vazio
              altura="h-64"
              texto={
                naFamilia
                  ? "Os gastos que cada pessoa divide com a casa aparecem aqui. Cada um escolhe o que divide em Configurações › Família."
                  : "Os gastos por categoria aparecem aqui a partir do primeiro lançamento do mês."
              }
            />
          ) : (
            <ul className="flex flex-col gap-3.5 text-sm">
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
                    className="group relative flex flex-col gap-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-celeste focus-visible:ring-offset-4 focus-visible:ring-offset-nevoa"
                  >
                    {c.alerta && (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute -top-8 left-0 z-10 hidden whitespace-nowrap rounded-lg bg-grafite px-2.5 py-1 text-xs text-cartao shadow-md group-hover:block group-focus:block"
                      >
                        {Math.round(c.pct * 100)}% do orçado,{" "}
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
                                : "text-alerta"
                            }`}
                          />
                        )}
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        <span className="font-semibold text-grafite">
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
                    <div className="h-1.5 rounded-full bg-ardosia/15">
                      <div
                        className={`h-1.5 rounded-full ${
                          c.orcado ? COR_BARRA[c.situacao] : "bg-ardosia/60"
                        }`}
                        style={{ width: `${largura}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>
      </div>

      <Secao titulo="Ritmo de gastos">
        {!esperando && !semDados && ritmo.diferenca != null && (
          <p className="-mt-2 mb-4 text-sm text-muda">
            <strong
              className={ritmo.diferenca > 0 ? "text-saida" : "text-entrada"}
            >
              {mostrar(Math.abs(ritmo.diferenca))}
            </strong>{" "}
            {ritmo.diferenca > 0 ? "acima" : "abaixo"} do normal no dia{" "}
            {ritmo.diaRef}. O normal é a mediana de {ritmo.qtdMeses}{" "}
            {ritmo.qtdMeses === 1 ? "mês anterior" : "meses anteriores"}.
          </p>
        )}
        {!esperando && !semDados && ritmo.diferenca == null && (
          <p className="-mt-2 mb-4 text-sm text-muda">
            Ainda não há meses anteriores para comparar.
          </p>
        )}
        {esperando ? (
          <Carregando altura="h-72" />
        ) : semDados ? (
          <Vazio
            texto={
              naFamilia
                ? "O ritmo aparece aqui a partir do primeiro gasto da casa no mês."
                : "O ritmo aparece aqui a partir do primeiro gasto do mês."
            }
          />
        ) : (
          <Suspense fallback={<Carregando altura="h-72" />}>
            <GraficoRitmo
              pontos={ritmo.pontos}
              diaHoje={diaHoje}
              pontoHoje={pontoHoje}
              mostrar={mostrar}
              eixo={compacto}
            />
          </Suspense>
        )}
      </Secao>

      <TutorialDaPagina
        nome="dashboard"
        session={session}
        pronto={!esperando}
        condicoes={{ jogo }}
      />
    </div>
  );
}
