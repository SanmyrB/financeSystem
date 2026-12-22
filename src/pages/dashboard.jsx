import { lazy, Suspense, useMemo, useState } from "react";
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
import FaixaDeErro from "../components/FaixaDeErro";
import Esqueleto from "../components/Esqueleto";
import SeletorMes from "../components/selectMonth";
import { COR_DA_BARRA } from "../components/corDaSituacao";
import useMoeda from "../hooks/useMoeda";
import useLeitura from "../hooks/useLeitura";
import { juntas, leituraFixa } from "../services/cache";
import { fontesDoEspaco } from "../services/fontesDoMes";
import { buscarCategorias, buscarHistorico } from "../services/searchCategory";
import { buscarMetasCalculadas } from "../services/investimentos";
import {
  buscarCartoes,
  buscarComprasNoCredito,
  buscarFaturasPagas,
} from "../services/searchCards";
import { jogoLigado } from "../utils/ninho";
import { inicioDaBusca, proximasFaturas } from "../utils/cartao";
import { avisosDoInicio } from "../utils/atencao";
import {
  hojeISO,
  janelaHistorico,
  nomeDoMes,
  periodoDoMes,
  somarMes,
} from "../utils/datas";
import { plural } from "../utils/texto";
import { mensagemDoErro } from "../utils/erros";
import { ROTAS } from "../utils/rotas";
import { orcadosDasCategorias } from "../utils/orcamento";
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
} from "../utils/metricas";
import {
  MESES_DO_HISTORICO,
  mesDaFrase,
  restaOuPassou,
  rotuloDoMes,
  tempoDoMes,
  textoDoResumo,
} from "../utils/resumoDoMes";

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

// Um ícone para cada tipo de aviso de avisosDoInicio (utils/atencao.js)
const ICONE_DO_AVISO = {
  fatura: CreditCard,
  orcado: HandCoins,
  "sem-categoria": Tag,
  meta: Target,
};

// Vazios das leituras (constantes, para não mudarem a cada desenho)
const NENHUM = [];
const MES_VAZIO = { lista: NENHUM };
const SEM_SALDO = { total: 0, porCarteira: {} };
const SEM_LIMITES = {};

// O que a página não precisa ler agora (as faturas na Família, o mês
// anterior fora do fechamento)
const NADA = leituraFixa(undefined);

// As compras no crédito e as faturas pagas desde a mesma data, para as
// faturas ainda não pagas
const lerComprasEPagas = juntas(
  [buscarComprasNoCredito, buscarFaturasPagas],
  ([compras, pagas]) => ({ compras, pagas }),
);

// A Família não recebe lançamentos: cada um lança no próprio espaço
const NOVA_TRANSACAO = { rotuloAcao: "Nova transação", Modal: ModalTransacao };

// Seção direto no amarelo, sem caixa: só o título e o conteúdo
// nivel: a tag do título (h3 dentro dos gráficos do mês)
function Secao({
  titulo,
  extra,
  children,
  className = "",
  nivel: Titulo = "h2",
}) {
  return (
    <section className={`flex min-w-0 flex-col ${className}`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <Titulo className="text-xl font-medium">{titulo}</Titulo>
        {extra}
      </div>
      {children}
    </section>
  );
}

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
          últimos {MESES_DO_HISTORICO} meses (a mediana: metade dos meses
          gastou menos, metade mais). A compra no crédito conta no mês em que a fatura
          vence.
        </p>
      </div>
    </details>
  );
}

// O resumo do mês: o único bloco que chama atenção na página. As frases
// vêm de utils/resumoDoMes.js.
// naFamilia: só os gastos (a Família não cuida das entradas), sem a sobra,
// a previsão e o saldo das contas
function Resumo({
  r,
  saldo,
  previsao,
  tempo,
  mes,
  rotulo,
  vazio,
  esperando,
  mostrar,
  naFamilia = false,
}) {
  const carteiras = Object.entries(saldo.porCarteira);
  const texto = textoDoResumo({
    r,
    previsao,
    tempo,
    mes,
    vazio,
    mostrar,
    naFamilia,
  });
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
            <p className="mb-3 text-sm text-nevoa/75">{rotulo}</p>
            <h2
              id="titulo-sobra"
              className="max-w-3xl text-balance text-[2rem] font-light leading-[1.08] tracking-tight text-nevoa lg:text-[3.5rem] lg:leading-[1.04]"
            >
              {texto.frase}
            </h2>
            {texto.linhaDeBaixo && (
              <p className="mt-4 max-w-2xl text-base text-nevoa/80">
                {texto.linhaDeBaixo}
              </p>
            )}
            {texto.ajustarNoOrcamento && (
              <Link
                to={ROTAS.orcamento}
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

// Lugar do gráfico (ou da lista) enquanto os dados ou o gráfico não chegam
function EsqueletoDoGrafico({ altura = "h-52" }) {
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
  // Enquanto os espaços carregam, as leituras do espaço esperam
  // (services/fontesDoMes.js)
  const espacosProntos = !espacos?.carregando;
  const fontes = fontesDoEspaco(espacos);

  const hoje = new Date();
  const [periodo, setPeriodo] = useState(() => ({
    ano: hoje.getFullYear(),
    mes: hoje.getMonth() + 1,
  }));
  const tempo = tempoDoMes(periodo, hoje);
  const ehMesAtual = tempo === "atual";
  const [graficosAbertos, setGraficosAbertos] = useState(
    () => lembrado.graficosAbertos,
  );
  function alternarGraficos() {
    lembrarGraficos(!graficosAbertos);
    setGraficosAbertos(!graficosAbertos);
  }

  // versao muda a cada lançamento salvo e faz as leituras irem ao banco de
  // novo, sem esqueleto
  const [versao, setVersao] = useState(0);

  // O mês escolhido. Voltando à página, o que já está no cache aparece na
  // hora, sem esqueleto (hooks/useLeitura.js). O que conta no mês: a compra
  // no crédito pelo mês em que a fatura vence (utils/competencia.js),
  // inclusive no ritmo de gastos, que compara com os meses antes
  const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
  const antes = janelaHistorico(periodo.ano, periodo.mes, MESES_DO_HISTORICO);
  const doMes = useLeitura(fontes.doMes, [inicio, fim], {
    versao,
    vazio: MES_VAZIO,
  });
  const saldoLido = useLeitura(fontes.saldo, [fim], {
    versao,
    vazio: SEM_SALDO,
  });
  const anteriores = useLeitura(fontes.gastosEntre, [antes.inicio, antes.fim], {
    versao,
    vazio: NENHUM,
  });
  const esperando =
    doMes.esperando || saldoLido.esperando || anteriores.esperando;
  const erroDoMes = doMes.erro ?? saldoLido.erro ?? anteriores.erro;
  const lancamentos = doMes.dados.lista;
  const saldo = saldoLido.dados;
  const gastosAntes = anteriores.dados;

  // A previsão espera a data do primeiro lançamento (a mediana só conta os
  // meses desde ela), para não aparecer com outro valor por um instante
  const { dados: limitesLidos } = useLeitura(fontes.limites, [], { versao });
  const limites = limitesLidos ?? SEM_LIMITES;
  const limitesOk = limitesLidos !== undefined;
  const { dados: categoriasLidas } = useLeitura(buscarCategorias, [], {
    versao,
  });
  const categoriasBanco = categoriasLidas ?? NENHUM;
  const categoriasOk = categoriasLidas !== undefined;
  // Lançamentos dos meses antes do atual, para o esperado da previsão
  const janela = janelaHistorico(
    hoje.getFullYear(),
    hoje.getMonth() + 1,
    MESES_DO_HISTORICO,
  );
  const { dados: historico } = useLeitura(
    buscarHistorico,
    [janela.inicio, janela.fim],
    { versao },
  );
  const { dados: metas } = useLeitura(buscarMetasCalculadas, [hojeISO(hoje)], {
    versao,
    vazio: NENHUM,
  });

  // As faturas que ainda não foram pagas, para o aviso de vencimento (só no
  // espaço pessoal)
  const comFaturas = espacosProntos && !naFamilia;
  const { dados: cartoes } = useLeitura(comFaturas ? buscarCartoes : NADA, [], {
    versao,
  });
  const { dados: comprasEPagas } = useLeitura(
    comFaturas ? lerComprasEPagas : NADA,
    [inicioDaBusca()],
    { versao },
  );
  const faturas = useMemo(
    () =>
      cartoes && comprasEPagas
        ? proximasFaturas(cartoes, comprasEPagas.compras, comprasEPagas.pagas)
        : NENHUM,
    [cartoes, comprasEPagas],
  );

  // Fechamento do mês anterior (utils/fechamento.js): só no espaço pessoal,
  // vendo o mês atual, do dia 1 ao 7. Os lançamentos dele vêm pela mesma
  // leitura (e cache) de quando a pessoa volta um mês no seletor
  const comFechamento =
    espacosProntos && !naFamilia && ehMesAtual && mostrarFechamento(hoje);
  const anterior = somarMes(hoje.getFullYear(), hoje.getMonth() + 1, -1);
  const doAnterior = periodoDoMes(anterior.ano, anterior.mes);
  const { dados: mesAnterior } = useLeitura(
    comFechamento ? fontes.doMes : NADA,
    [doAnterior.inicio, doAnterior.fim],
    { versao },
  );

  const r = useMemo(() => resumo(lancamentos), [lancamentos]);
  // Conta pequena (um mês de lançamentos): sem useMemo
  const fraseFechamento =
    comFechamento && mesAnterior
      ? fraseDoFechamento(
          resumo(mesAnterior.lista),
          nomeDoMes(doAnterior.inicio.slice(0, 7)),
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

  const diaHoje = ehMesAtual ? hoje.getDate() : null;
  const ritmo = useMemo(
    () =>
      ritmoComparado(
        lancamentos,
        gastosAntes,
        periodo.ano,
        periodo.mes,
        MESES_DO_HISTORICO,
        diaHoje,
      ),
    [lancamentos, gastosAntes, periodo, diaHoje],
  );
  const pontoHoje = ritmo.pontos[ritmo.diaRef - 1];
  // Só no mês atual: quanto deve sobrar no fim dele (utils/previsao.js)
  const previsao = useMemo(() => {
    if (naFamilia || !ehMesAtual || !categoriasOk || !limitesOk || !historico)
      return null;
    return previsaoDaSobra({
      lancamentos,
      categorias: categoriasBanco,
      historico,
      meses: mesesDaJanela(janela.inicio, janela.fim, limites.min),
    });
  }, [
    naFamilia,
    ehMesAtual,
    categoriasOk,
    limitesOk,
    historico,
    lancamentos,
    categoriasBanco,
    janela.inicio,
    janela.fim,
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

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-10 p-4 md:p-6 lg:gap-14 lg:p-8 2xl:p-12">
      <Cabecalho
        titulo="Início"
        saudacao
        session={session}
        {...(naFamilia ? {} : NOVA_TRANSACAO)}
        onSalvo={() => setVersao((v) => v + 1)}
      >
        <SeletorMes
          ano={periodo.ano}
          mes={periodo.mes}
          min={limites.min}
          max={limites.max}
          onChange={(ano, mes) => setPeriodo({ ano, mes })}
        />
      </Cabecalho>

      <FaixaDeErro>
        {erroDoMes && mensagemDoErro(erroDoMes, "carregar os dados do mês")}
      </FaixaDeErro>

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
        mes={mesDaFrase(periodo, hoje)}
        rotulo={rotuloDoMes(periodo)}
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
          fontes={fontes}
          desde={limites.min}
          versao={versao}
          largo={!jogo}
        />
      </div>

      {/* Gráficos do mês, recolhidos: só abrem quando a pessoa pede */}
      <section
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
                ` · ${plural(qtdAlerta, "categoria perto ou acima", "categorias perto ou acima")} do orçado`}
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
                  <EsqueletoDoGrafico altura="h-64" />
                ) : semDados ? (
                  <Vazio
                    altura="h-64"
                    texto="O caminho da renda até a sobra aparece aqui. Registre o primeiro lançamento do mês em “Nova transação”."
                  />
                ) : (
                  // No computador, o gráfico acompanha a altura da lista de
                  // categorias ao lado (mínimo de 16rem)
                  <div className="relative h-64 lg:h-auto lg:min-h-64 lg:flex-1">
                    <Suspense fallback={<EsqueletoDoGrafico altura="h-full" />}>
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
                <EsqueletoDoGrafico altura="h-64" />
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
                            {restaOuPassou(c.restante, mostrar)}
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
                              c.orcado ? COR_DA_BARRA[c.situacao] : "bg-ardosia/60"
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
                {ritmo.diaRef}. O normal é a mediana de{" "}
                {plural(ritmo.qtdMeses, "mês anterior", "meses anteriores")}.
              </p>
            )}
            {!esperando && !semDados && ritmo.diferenca == null && (
              <p className="-mt-2 mb-4 text-sm text-muda">
                Ainda não há meses anteriores para comparar.
              </p>
            )}
            {esperando ? (
              <EsqueletoDoGrafico altura="h-72" />
            ) : semDados ? (
              <Vazio
                texto={
                  naFamilia
                    ? "O ritmo aparece aqui a partir do primeiro gasto da casa no mês."
                    : "O ritmo aparece aqui a partir do primeiro gasto do mês."
                }
              />
            ) : (
              <Suspense fallback={<EsqueletoDoGrafico altura="h-72" />}>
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

      {/* condicoes: as chaves "se" dos passos do tutorial (utils/tutoriais.js) */}
      <TutorialDaPagina
        nome="dashboard"
        session={session}
        pronto={!esperando}
        condicoes={{ jogo }}
      />
    </div>
  );
}
