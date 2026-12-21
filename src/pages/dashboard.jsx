import { lazy, Suspense, useState, useEffect, useMemo } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  AlertTriangle,
  ChevronDown,
  CreditCard,
  HandCoins,
  Tag,
  Target,
} from "lucide-react";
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
import {
  buscarCartoes,
  buscarComprasNoCredito,
  buscarFaturasPagas,
} from "../services/searchCards";
import { inicioDaBusca, proximasFaturas } from "../utils/cartao";
import { avisosDoInicio } from "../utils/atencao";
import { periodoDoMes } from "../utils/data";
import { janelaHistorico, orcadosDasCategorias } from "../utils/orcamento";
import { mesesDaJanela, previsaoDaSobra } from "../utils/previsao";
import { orcadoDasMetas } from "../utils/investimentos";
import { orcadosPorNome } from "../utils/compartilhamentos";
import { fraseDoFechamento, mostrarFechamento } from "../utils/fechamento";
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
// página) vêm num arquivo à parte, e ficam recolhidos (dez/2026): o
// arquivo só baixa quando a pessoa abre os gráficos (ou passa o mouse no
// botão). Até ele chegar, fica o esqueleto no lugar do gráfico.
let graficos = null;
const carregarGraficos = () =>
  (graficos ??= import("../components/GraficosDashboard"));
const GraficoCascata = lazy(() =>
  carregarGraficos().then((m) => ({ default: m.GraficoCascata })),
);
const GraficoRitmo = lazy(() =>
  carregarGraficos().then((m) => ({ default: m.GraficoRitmo })),
);

// Gráficos abertos ou recolhidos: vale enquanto o app estiver aberto (só
// na memória, nada no navegador)
const lembrado = { graficosAbertos: false };
const lembrarGraficos = (abertos) => {
  lembrado.graficosAbertos = abertos;
};

// Faturas ainda não pagas, pelo que já está no cache (ou nenhuma)
function faturasDoCache() {
  const desde = inicioDaBusca();
  const cartoes = buscarCartoes.agora();
  const compras = buscarComprasNoCredito.agora(desde);
  const pagas = buscarFaturasPagas.agora(desde);
  return cartoes && compras && pagas
    ? proximasFaturas(cartoes, compras, pagas)
    : [];
}

const ICONE_DO_AVISO = {
  fatura: CreditCard,
  orcado: HandCoins,
  "sem-categoria": Tag,
  meta: Target,
};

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
// nivel: a tag do título (h3 dentro dos gráficos do mês)
function Secao({
  titulo,
  extra,
  children,
  className = "",
  nivel: Titulo = "h2",
  ...resto
}) {
  return (
    <section className={`flex min-w-0 flex-col ${className}`} {...resto}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <Titulo className="text-xl font-medium">{titulo}</Titulo>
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
    ? `Depois do que você guardou, ficam ${mostrar(r.sobraDepois)}.`
    : `Depois do que você guardou, faltam ${mostrar(-r.sobraDepois)}.`;
}

// O mês vai fechar no vermelho? Então a frase vem com uma ação, para a
// notícia ruim não afastar a pessoa do app
const previsaoNoVermelho = (p) =>
  !!p && (p.sobra < 0 || (p.comOrcado != null && p.comOrcado < 0));

// Um valor da faixa de baixo do resumo
function Valor({ rotulo, valor, esperando, mostrar, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-nevoa/75">{rotulo}</dt>
      <dd className="mt-1 font-titulo text-[1.375rem] font-medium tabular-nums">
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
          O esperado de cada categoria é o orçado ou, sem orçado, o normal dos
          últimos 6 meses (a mediana: metade dos meses gastou menos, metade
          mais). A compra no crédito conta no mês em que a fatura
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
  rotuloDoMes,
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
            <p className="mb-3 text-sm text-nevoa/75">{rotuloDoMes}</p>
            <h2
              id="titulo-sobra"
              className="max-w-3xl text-balance text-[2rem] font-light leading-[1.08] tracking-tight text-nevoa lg:text-[3.5rem] lg:leading-[1.04]"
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
                className="mt-4 max-w-2xl text-base text-nevoa/80"
              >
                {linhaDeBaixo}
              </p>
            )}
            {!naFamilia && previsaoNoVermelho(previsao) && (
              <Link
                to="/home/orçamento"
                className="mt-3 inline-block font-semibold text-nevoa underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nevoa focus-visible:ring-offset-2 focus-visible:ring-offset-ardosia"
              >
                Ver no Orçamento onde dá para ajustar
              </Link>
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

// "Precisa da sua atenção": até 3 avisos, cada um com uma ação
// (utils/atencao.js)
function PrecisaDaSuaAtencao({ avisos }) {
  return (
    <Secao
      titulo="Precisa da sua atenção"
      extra={<span className="text-sm text-muda">no máximo 3</span>}
      data-tour="atencao"
    >
      <ul className="divide-y divide-borda/40 rounded-xl border border-borda/60 bg-cartao">
        {avisos.map((a) => {
          const Icone = ICONE_DO_AVISO[a.tipo];
          return (
            <li key={a.id} className="flex items-center gap-4 px-5 py-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-borda text-ardosia">
                <Icone size={18} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-grafite">{a.titulo}</p>
                <p className="text-sm text-muda">{a.detalhe}</p>
              </div>
              <Link
                to={a.acao.para}
                className="shrink-0 rounded-lg border border-borda px-3 py-2 text-sm font-medium text-grafite transition hover:bg-latte/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
              >
                {a.acao.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </Secao>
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
  // Faturas para os avisos (só no espaço pessoal)
  const [faturas, setFaturas] = useState(() =>
    espacosProntos && !naFamilia ? faturasDoCache() : [],
  );
  const [graficosAbertos, setGraficosAbertos] = useState(
    () => lembrado.graficosAbertos,
  );
  function alternarGraficos() {
    lembrarGraficos(!graficosAbertos);
    setGraficosAbertos(!graficosAbertos);
  }

  const [versao, setVersao] = useState(0);

  // Fechamento do mês anterior (utils/fechamento.js): só no espaço pessoal,
  // vendo o mês atual, do dia 1 ao 7
  const comFechamento =
    espacosProntos &&
    !naFamilia &&
    periodo.ano === anoHoje &&
    periodo.mes === mesHoje &&
    mostrarFechamento(hoje);
  const [mesAnterior, setMesAnterior] = useState(null);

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

  // As faturas que ainda não foram pagas, para o aviso de vencimento
  useEffect(() => {
    if (!espacosProntos || naFamilia) return;
    let ativo = true;
    const desde = inicioDaBusca();
    Promise.all([
      buscarCartoes(),
      buscarComprasNoCredito(desde),
      buscarFaturasPagas(desde),
    ])
      .then(([cartoes, compras, pagas]) => {
        if (ativo) setFaturas(proximasFaturas(cartoes, compras, pagas));
      })
      .catch(console.error);
    return () => {
      ativo = false;
    };
  }, [versao, espacosProntos, naFamilia]);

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

  // Os lançamentos do mês anterior, pela mesma leitura (e cache) de quando
  // a pessoa volta um mês no seletor
  useEffect(() => {
    if (!comFechamento) return;
    let ativo = true;
    const ant = mesAntes(anoHoje, mesHoje, 1);
    const { inicio, fim } = periodoDoMes(ant.ano, ant.mes);
    fontes
      .doMes(inicio, fim)
      .then((d) => ativo && setMesAnterior({ ...ant, lista: d.lista }))
      .catch(console.error);
    return () => {
      ativo = false;
    };
  }, [comFechamento, versao, fontes, anoHoje, mesHoje]);

  const r = useMemo(() => resumo(lancamentos), [lancamentos]);
  // Conta pequena (um mês de lançamentos): sem useMemo
  const fraseFechamento =
    comFechamento && mesAnterior
      ? fraseDoFechamento(
          resumo(mesAnterior.lista),
          new Date(mesAnterior.ano, mesAnterior.mes - 1).toLocaleDateString(
            "pt-BR",
            { month: "long" },
          ),
          mostrar,
        )
      : null;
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
  // Os avisos olham para hoje: só no espaço pessoal, vendo o mês atual
  const avisos =
    !naFamilia && ehMesAtual && !esperando
      ? avisosDoInicio({ faturas, categorias, metas, mostrar })
      : [];

  const nomeMes = new Date(periodo.ano, periodo.mes - 1).toLocaleDateString(
    "pt-BR",
    { month: "long", year: "numeric" },
  );
  const mesDaFrase = periodo.ano === anoHoje ? soMes : nomeMes;
  // "Dezembro de 2026", em letra pequena acima da frase grande
  const rotuloDoMesTodo = nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);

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

      {fraseFechamento && (
        <p className="rounded-xl border border-borda/60 bg-cartao px-5 py-3 text-base text-grafite">
          {fraseFechamento}
        </p>
      )}

      <Resumo
        r={r}
        saldo={saldo}
        previsao={previsao}
        tempo={tempo}
        mes={mesDaFrase}
        rotuloDoMes={rotuloDoMesTodo}
        vazio={semDados}
        esperando={esperando}
        mostrar={mostrar}
        naFamilia={naFamilia}
      />

      {avisos.length > 0 && <PrecisaDaSuaAtencao avisos={avisos} />}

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

      {/* Gráficos do mês, recolhidos: só abrem quando a pessoa pede */}
      <section
        data-tour="graficos"
        aria-labelledby="titulo-graficos"
        className="flex flex-col gap-10 lg:gap-14"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-borda/60 bg-cartao px-6 py-4">
          <div className="min-w-0">
            <h2 id="titulo-graficos" className="text-lg font-medium">
              Gráficos do mês
            </h2>
            <p className="text-sm text-muda">
              {naFamilia
                ? "Gastos por categoria e ritmo de gastos"
                : "Da renda até a sobra, gastos por categoria e ritmo de gastos"}
              {qtdAlerta > 0 &&
                ` · ${qtdAlerta} ${qtdAlerta === 1 ? "categoria perto ou acima" : "categorias perto ou acima"} do orçado`}
            </p>
          </div>
          <button
            type="button"
            aria-expanded={graficosAbertos}
            aria-controls="graficos-do-mes"
            onClick={alternarGraficos}
            onPointerEnter={carregarGraficos}
            onFocus={carregarGraficos}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-borda px-3 py-2 text-sm font-medium text-grafite transition hover:bg-latte/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
          >
            {graficosAbertos ? "Esconder" : "Mostrar"}
            <ChevronDown
              size={16}
              aria-hidden
              className={`transition-transform ${graficosAbertos ? "rotate-180" : ""}`}
            />
          </button>
        </div>

        {graficosAbertos && (
          <div id="graficos-do-mes" className="flex flex-col gap-10 lg:gap-14">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-16">
            {/* Na Família não há renda: o gráfico fica só no espaço pessoal */}
            {!naFamilia && (
              <Secao
                nivel="h3"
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
              nivel="h3"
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

          <Secao nivel="h3" titulo="Ritmo de gastos">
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
          </div>
        )}
      </section>

      <TutorialDaPagina
        nome="dashboard"
        session={session}
        pronto={!esperando}
        condicoes={{ jogo }}
      />
    </div>
  );
}
