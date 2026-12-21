import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  CalendarCheck,
  Lock,
  Pencil,
  Settings2,
  Tags,
  X,
} from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import Esqueleto from "../components/Esqueleto";
import SeletorMes from "../components/selectMonth";
import ModalCategoria from "../components/ModalCategoria";
import JanelaCategorias from "../components/JanelaCategorias";
import Button from "../components/button";
import useMoeda from "../hooks/useMoeda";
import {
  atualizarCategoria,
  buscarCategorias,
  criarCategoria,
  buscarHistorico,
  buscarRealizado,
  buscarBeneficios,
  buscarLigacoesBeneficios,
  desligarCategoria,
  ligarCategoria,
  salvarCreditoMensal,
  salvarOrcado,
} from "../services/searchCategory";
import { periodoDoMes } from "../utils/data";
import {
  CLASSIFICACOES,
  camposDaClassificacao,
  classificacaoDe,
  mensagemDeErro,
  janelaHistorico,
  LIMITE_ATENCAO,
  medianaPorCategoria,
  montarBeneficios,
  montarSecoes,
  orcadosComBeneficios,
  podeSerPagoPorBeneficio,
  paraNumero,
  paraTexto,
  mensalDoAnual,
  pendentes,
  realizadoPorCategoria,
  resumoOrcamento,
  incluirMetasNasSecoes,
} from "../utils/orcamento";
import { buscarMetasCalculadas } from "../services/investimentos";
import {
  buscarAportesDaFamilia,
  buscarJanelaDoMes,
  buscarJanelaEntre,
  buscarMetasDaFamilia,
} from "../services/familia";
import {
  naCategoriaDaCasa,
  semCategoriaDaCasa,
} from "../utils/compartilhamentos";
import {
  hojeISO,
  linhasInvestimentoOrcamento,
  montarMetasDaCasa,
} from "../utils/investimentos";

const CAMPO =
  "h-10 w-full rounded-lg border border-borda bg-superficie px-3 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60 disabled:opacity-50";

// Nas linhas das categorias o campo parece texto até receber o clique
// (gravura, dez/2026: "clique no valor orçado para mudar")
const CAMPO_LEVE =
  "h-9 w-full rounded-lg border border-transparent bg-transparent px-3 text-sm text-grafite transition hover:border-borda/60 focus:border-ardosia focus:bg-cartao focus:outline-none focus:ring-2 focus:ring-ardosia/20 disabled:opacity-50";

const GRADE =
  "lg:grid lg:grid-cols-[minmax(0,1fr)_10rem_9rem_minmax(0,1.4fr)_2.25rem] lg:items-center lg:gap-x-4";

// Realizado | barra | quanto resta (dentro da coluna "Realizado")
const GRADE_ANDAMENTO =
  "grid grid-cols-[6.5rem_minmax(3rem,1fr)_8.5rem] items-center gap-x-4";

const juntar = (itens) =>
  new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" }).format(
    itens,
  );

// "VR", "VA"; com mais de uma palavra, as iniciais ("Vale Cultura" = "VC")
function siglaDe(nome) {
  const partes = nome.trim().split(/\s+/);
  const base = partes.length > 1 ? partes.map((p) => p[0]).join("") : partes[0];
  return base.slice(0, 3).toUpperCase();
}

const MESES_HISTORICO = 6;

const COR_BARRA = {
  ok: "bg-ardosia",
  meta_ok: "bg-entrada",
  atencao: "bg-alerta",
  estourou: "bg-erro",
  sem_orcamento: "bg-erro",
};

// doAno: enquanto a pessoa digita, aparece "É do ano? Dividir por 12",
// para gasto que vence uma vez por ano (só nas categorias)
function ValorOrcado({ valor, disabled, onSalvar, doAno = false, leve = false }) {
  const [texto, setTexto] = useState(paraTexto(valor));
  const [valorAntes, setValorAntes] = useState(valor);
  const [digitando, setDigitando] = useState(false);
  const campo = useRef(null);
  const botao = useRef(null);
  if (valor !== valorAntes) {
    setValorAntes(valor);
    setTexto(paraTexto(valor));
  }

  function sair() {
    const n = paraNumero(texto);
    if (Number.isNaN(n) || n < 0) {
      setTexto(paraTexto(valor));
      return onSalvar(undefined);
    }
    if (n !== (valor ?? null)) onSalvar(n);
    else setTexto(paraTexto(valor));
  }

  // Sair do campo salva, menos quando o foco vai do campo para o botão do
  // ano (ou volta dele para o campo)
  function saiuDe(e, outro) {
    if (e.relatedTarget && e.relatedTarget === outro.current) return;
    setDigitando(false);
    sair();
  }

  function dividirPorDoze() {
    const n = paraNumero(texto);
    if (n != null && !Number.isNaN(n) && n > 0)
      setTexto(paraTexto(mensalDoAnual(n)));
    campo.current?.focus();
  }

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muda">
        R$
      </span>
      <input
        ref={campo}
        inputMode="decimal"
        aria-label="Valor orçado no mês"
        placeholder="0,00"
        value={texto}
        disabled={disabled}
        onChange={(e) => setTexto(e.target.value)}
        onFocus={() => setDigitando(true)}
        onBlur={(e) => saiuDe(e, botao)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={`${leve ? CAMPO_LEVE : CAMPO} pl-9 text-right tabular-nums`}
      />
      {doAno && digitando && !disabled && (
        <button
          ref={botao}
          type="button"
          // o clique não tira o foco do campo
          onMouseDown={(e) => e.preventDefault()}
          onClick={dividirPorDoze}
          onBlur={(e) => saiuDe(e, campo)}
          className="absolute right-0 top-full z-10 mt-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-borda bg-cartao px-2.5 py-1 text-xs font-semibold text-ardosia shadow-md transition hover:bg-superficie focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60"
        >
          <CalendarCheck size={14} aria-hidden="true" />
          É do ano? Dividir por 12
        </button>
      )}
    </div>
  );
}

// Realizado, barra fina e quanto resta. Quando passa, a barra fica cheia e
// um risco mostra onde estava o orçado (gravura, dez/2026)
function Andamento({ item, modo }) {
  const { brl } = useMoeda();
  const { orcado, realizado, restante, pct, situacao } = item;

  if (situacao === "sem_orcamento")
    return (
      <p className="text-sm text-erro">
        {brl(realizado)} <span className="text-xs">gasto sem orçamento</span>
      </p>
    );
  if (!orcado)
    return (
      <p className="text-sm text-muda">
        {realizado > 0 ? `${brl(realizado)} no mês` : "Sem orçamento"}
      </p>
    );

  const passou = situacao === "estourou";
  const largura = `${Math.min(pct, 1) * 100}%`;
  const marca = passou && realizado > 0 ? `${(orcado / realizado) * 100}%` : null;
  let direita;
  if (modo === "meta")
    direita = restante > 0 ? `Falta ${brl(restante)}` : "Meta batida";
  else
    direita =
      restante > 0
        ? `Resta ${brl(restante)}`
        : restante === 0
          ? "No limite"
          : `Passou ${brl(-restante)}`;

  return (
    <div className={GRADE_ANDAMENTO}>
      <span
        className={`text-right text-sm tabular-nums ${
          passou ? "font-semibold text-erro" : "text-grafite"
        }`}
      >
        {brl(realizado)}
        <span className="sr-only"> de {brl(orcado)}</span>
      </span>
      <div className="relative h-1 rounded-full bg-borda/30">
        <div
          className={`absolute inset-y-0 left-0 rounded-full transition-all ${COR_BARRA[situacao]}`}
          style={{ width: largura }}
        />
        {marca && (
          <i
            aria-hidden="true"
            title={`Orçado: ${brl(orcado)}`}
            className="absolute -top-1 h-3 w-px bg-ardosia"
            style={{ left: marca }}
          />
        )}
      </div>
      <span
        className={`whitespace-nowrap text-right text-sm tabular-nums ${
          passou
            ? "font-semibold text-erro"
            : situacao === "meta_ok"
              ? "font-semibold text-entrada"
              : "text-muda"
        }`}
      >
        {direita}
      </span>
    </div>
  );
}

// Um número da faixa do topo: o realizado grande e o orçado embaixo, em
// itálico (gravura, dez/2026)
function Indicador({
  titulo,
  orcado,
  realizado,
  corRealizado = "text-grafite",
  antesDoOrcado = "de",
  depoisDoOrcado = "orçados",
  nota,
  esperando = false,
  children,
}) {
  const { brl } = useMoeda();
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muda">{titulo}</dt>
      {esperando ? (
        <dd className="flex flex-col gap-1.5 sm:mt-1">
          <Esqueleto className="h-6 w-28 md:h-7" />
          <Esqueleto className="h-3 w-32" />
        </dd>
      ) : (
        <>
          <dd
            className={`mt-0.5 truncate font-titulo text-2xl font-medium tabular-nums ${corRealizado}`}
          >
            {brl(realizado)}
          </dd>
          <dd className="mt-0.5 truncate text-sm italic text-muda">
            {antesDoOrcado}{" "}
            <span className="font-semibold not-italic tabular-nums text-grafite">
              {brl(orcado)}
            </span>
            {depoisDoOrcado && ` ${depoisDoOrcado}`}
          </dd>
          {nota && <dd className="text-sm italic text-muda">{nota}</dd>}
          {children}
        </>
      )}
    </div>
  );
}

function CardBeneficio({ b, categorias, onCredito, onLigar, onTrocarEntrada }) {
  const { brl } = useMoeda();
  const [ajustando, setAjustando] = useState(false);

  const base = b.recebido > 0 ? b.recebido : b.credito;
  const pct = base ? b.usado / base : null;
  const resta = base - b.usado;
  const situacao =
    !base && b.usado > 0
      ? "estourou"
      : pct > 1
        ? "estourou"
        : pct >= LIMITE_ATENCAO
          ? "atencao"
          : "ok";

  const entradas = categorias.filter((c) => c.tipo === "entrada" && c.ativa);
  const pagaveis = categorias
    .filter((c) => c.ativa && podeSerPagoPorBeneficio(c))
    .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  const ligadas = new Set(b.saidas.map((c) => c.id));
  const entradaAtual = b.entradas[0]?.id ?? "";

  // O que acontece com o plano: sai da sobra livre, sobra no benefício...
  let planoTexto, planoCor;
  if (b.saidas.length === 0) {
    planoTexto = "";
    planoCor = "";
  } else if (b.falta > 0) {
    planoTexto = `${brl(b.falta)} saem da sobra livre.`;
    planoCor = "font-semibold not-italic text-erro";
  } else if (b.sobraOrcada > 0) {
    planoTexto = `Sobram ${brl(b.sobraOrcada)} do ${b.nome} neste mês.`;
    planoCor = "font-semibold not-italic text-entrada";
  } else {
    planoTexto = "Cabe no crédito.";
    planoCor = "";
  }

  // "Restaurante" ou, se dividida com outro benefício, "Restaurante (60%)"
  const pagas = b.saidas.map((c) => {
    const dividida = b.compartilhadas.find((x) => x.id === c.id);
    return dividida ? `${c.nome} (${Math.round(dividida.parte * 100)}%)` : c.nome;
  });
  const credito = b.credito
    ? `${brl(b.credito)} de crédito`
    : "crédito não informado";

  // Benefício em frase, sem tabela (gravura, dez/2026)
  return (
    <div className="flex flex-col gap-3 py-3.5">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-lg border border-borda font-titulo text-[0.9375rem] font-medium text-ardosia"
        >
          {siglaDe(b.nome)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-grafite">
            {b.saidas.length === 0 ? (
              <>
                O {b.nome} ainda não paga nenhuma categoria ({credito}).
              </>
            ) : (
              <>
                O {b.nome} paga{" "}
                <b className="font-semibold">{juntar(pagas)}</b>: {credito} e{" "}
                {brl(b.orcadoCategorias)}{" "}
                {b.compartilhadas.length > 0 ? "da parte orçada" : "orçados"}.
              </>
            )}
          </p>
          <p className="text-sm italic text-muda">
            {planoTexto && <span className={planoCor}>{planoTexto} </span>}
            Usado {brl(b.usado)} de {brl(base)}
            {b.recebido > 0 ? "" : " previsto"}:{" "}
            {/* A cor que era da barra: vermelho passou, amarelo perto do fim */}
            <span
              className={
                situacao === "estourou"
                  ? "font-semibold not-italic text-erro"
                  : situacao === "atencao"
                    ? "font-semibold not-italic text-alerta"
                    : undefined
              }
            >
              {resta >= 0 ? `resta ${brl(resta)}` : `passou ${brl(-resta)}`}
            </span>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAjustando((a) => !a)}
          aria-expanded={ajustando}
          className="flex shrink-0 items-center gap-1 text-xs font-medium text-secundaria hover:underline"
        >
          <Settings2 size={14} /> Ajustar
        </button>
      </div>

      {b.compartilhadas.length > 0 && (
        <p className="pl-[3.75rem] text-xs text-muda">
          {b.compartilhadas.map((c) => c.nome).join(", ")}{" "}
          {b.compartilhadas.length === 1 ? "também está" : "também estão"} em{" "}
          {[...new Set(b.compartilhadas.flatMap((c) => c.com))].join(", ")}. O
          orçado foi dividido pelo crédito de cada um. Se cada benefício paga
          uma coisa, deixe a categoria ligada só a um.
        </p>
      )}

      {ajustando && (
        <div className="flex flex-col gap-3 rounded-xl bg-nevoa p-3 text-xs text-muda">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              Crédito por mês
              <ValorOrcado
                valor={
                  b.credito_mensal == null ? null : Number(b.credito_mensal)
                }
                onSalvar={onCredito}
              />
            </label>
            <label className="flex flex-col gap-1">
              Crédito cai em
              <select
                value={entradaAtual}
                onChange={(e) =>
                  onTrocarEntrada(
                    b.entradas.map((c) => c.id),
                    e.target.value ? Number(e.target.value) : null,
                  )
                }
                className={CAMPO}
              >
                <option value="">Nenhuma</option>
                {entradas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-col gap-1">
            Pode pagar
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {pagaveis.map((c) => (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center gap-1.5 text-sm text-grafite"
                >
                  <input
                    type="checkbox"
                    checked={ligadas.has(c.id)}
                    onChange={(e) => onLigar(c.id, e.target.checked)}
                    className="size-4 accent-ardosia"
                  />
                  {c.nome}
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Leituras da página já no cache (services/cache.js), ou null se falta algo.
// base: categorias, benefícios e ligações; mes: realizado e histórico
function baseDoCache() {
  const lidas = [
    buscarCategorias.agora(),
    buscarBeneficios.agora(),
    buscarLigacoesBeneficios.agora(),
  ];
  return lidas.every((l) => l !== undefined) ? lidas : null;
}

// De onde vem o realizado. No espaço pessoal, dos lançamentos; na Família,
// da janela: os gastos que cada pessoa divide (services/familia.js)
const PESSOAL = { realizado: buscarRealizado, historico: buscarHistorico };
const realizadoDaJanela = Object.assign(
  async (inicio, fim) => (await buscarJanelaDoMes(inicio, fim)).lista,
  { agora: (inicio, fim) => buscarJanelaDoMes.agora(inicio, fim)?.lista },
);
const DA_FAMILIA = {
  realizado: realizadoDaJanela,
  historico: buscarJanelaEntre,
};

function mesDoCache({ ano, mes }, fontes) {
  const { inicio, fim } = periodoDoMes(ano, mes);
  const antes = janelaHistorico(ano, mes, MESES_HISTORICO);
  const lidas = [
    fontes.realizado.agora(inicio, fim),
    fontes.historico.agora(antes.inicio, antes.fim),
  ];
  return lidas.every((l) => l !== undefined) ? lidas : null;
}

const Budget = ({ session }) => {
  // A Família cuida só dos gastos da casa: sem as entradas, a sobra e os
  // benefícios; o realizado vem da janela (pages/home.jsx passa os espaços
  // pelo Outlet)
  const espacos = useOutletContext();
  const naFamilia = !!espacos?.naFamilia;
  // Enquanto os espaços carregam, ainda não se sabe de onde ler
  const espacosProntos = !espacos?.carregando;
  const fontes = naFamilia ? DA_FAMILIA : PESSOAL;
  // Com 3 pessoas ou mais, cada um só vê os gastos divididos com ele
  const tresOuMais = (espacos?.familia?.membros?.length ?? 0) >= 3;
  const familiaId = espacos?.familia?.id ?? null;
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl } = useMoeda();
  const hoje = new Date();
  const [periodo, setPeriodo] = useState({
    ano: hoje.getFullYear(),
    mes: hoje.getMonth() + 1,
  });
  // Voltando à página, o que já está no cache aparece na hora, sem
  // esqueleto; as buscas abaixo atualizam se estiver velho (services/cache.js)
  const [doCache] = useState(() => ({
    base: baseDoCache(),
    mes: espacosProntos ? mesDoCache(periodo, fontes) : null,
  }));
  const [categorias, setCategorias] = useState(doCache.base?.[0] ?? []);
  const [lancamentos, setLancamentos] = useState(doCache.mes?.[0] ?? []);
  const [historico, setHistorico] = useState(doCache.mes?.[1] ?? []);
  const [carteirasBeneficio, setCarteirasBeneficio] = useState(
    doCache.base?.[1] ?? [],
  );
  const [ligacoes, setLigacoes] = useState(doCache.base?.[2] ?? []);
  const [metas, setMetas] = useState(() =>
    espacosProntos && !naFamilia ? (buscarMetasCalculadas.agora() ?? []) : [],
  );
  // Família: os aportes de cada pessoa para as metas da casa
  const [aportesDaCasa, setAportesDaCasa] = useState([]);
  const [mostrarInativas, setMostrarInativas] = useState(false);
  const [editando, setEditando] = useState(null);
  const [aviso, setAviso] = useState(null); // { tipo: "ok" | "erro", texto }

  // versao muda a cada salvar no modal e força a busca de novo
  const [versao, setVersao] = useState(0);
  const chave = `${periodo.ano}-${periodo.mes}-${versao}-${naFamilia}`;
  const [carregado, setCarregado] = useState(doCache.mes ? chave : null);
  const [categoriasOk, setCategoriasOk] = useState(!!doCache.base);
  // Sem o mês escolhido (ou sem as categorias) ainda: esqueleto, não R$ 0,00
  const esperando =
    !espacosProntos ||
    !categoriasOk ||
    !(carregado ?? "").startsWith(`${periodo.ano}-${periodo.mes}-`);
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  const fecharEdicao = useCallback(() => setEditando(null), []);
  const [verCategorias, setVerCategorias] = useState(false);
  const fecharCategorias = useCallback(() => setVerCategorias(false), []);
  const avisarErro = (err) =>
    setAviso({ tipo: "erro", texto: mensagemDeErro(err) });

  useEffect(() => {
    Promise.all([
      buscarCategorias(),
      buscarBeneficios(),
      buscarLigacoesBeneficios(),
    ])
      .then(([cats, bens, ligs]) => {
        setCategorias(cats);
        setCarteirasBeneficio(bens);
        setLigacoes(ligs);
        setCategoriasOk(true);
      })
      .catch((err) => setAviso({ tipo: "erro", texto: mensagemDeErro(err) }));
  }, [versao]);

  // Metas (para o orçado e o realizado de Investimentos). Na Família, as
  // metas da casa somam só os aportes (utils/investimentos.js). Se falhar,
  // a página segue só com as categorias.
  useEffect(() => {
    if (!espacosProntos) return;
    let ativo = true;
    const ler = naFamilia
      ? Promise.all([
          buscarMetasDaFamilia(familiaId),
          buscarAportesDaFamilia(),
        ]).then(([ms, aps]) => [montarMetasDaCasa(ms, aps, hojeISO()), aps])
      : buscarMetasCalculadas().then((ms) => [ms, []]);
    ler
      .then(([ms, aps]) => {
        if (!ativo) return;
        setMetas(ms);
        setAportesDaCasa(aps);
      })
      .catch(console.error);
    return () => {
      ativo = false;
    };
  }, [versao, espacosProntos, naFamilia, familiaId]);

  useEffect(() => {
    if (!espacosProntos) return;
    let ativo = true;
    const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
    const antes = janelaHistorico(periodo.ano, periodo.mes, MESES_HISTORICO);
    Promise.all([
      fontes.realizado(inicio, fim),
      fontes.historico(antes.inicio, antes.fim),
    ])
      .then(([lanc, hist]) => {
        if (!ativo) return;
        setLancamentos(lanc);
        setHistorico(hist);
      })
      .catch(console.error)
      .finally(() => ativo && setCarregado(chave));
    return () => {
      ativo = false;
    };
  }, [periodo, chave, espacosProntos, fontes]);

  // Na Família, cada gasto entra na categoria da casa de mesmo nome; os de
  // nome que a casa não tem ficam fora dos grupos (foraDaCasa)
  // e os aportes do mês para as metas da casa entram em Investimentos
  const doMes = useMemo(() => {
    if (!naFamilia) return lancamentos;
    const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
    const aportes = aportesDaCasa
      .filter((a) => a.data >= inicio && a.data < fim)
      .map((a) => ({
        id: `aporte-${a.id}`,
        tipo: a.tipo,
        valor: Number(a.valor),
        meta_id: a.meta_id,
        data: a.data,
      }));
    return [...naCategoriaDaCasa(lancamentos, categorias), ...aportes];
  }, [naFamilia, lancamentos, categorias, aportesDaCasa, periodo]);
  const anteriores = useMemo(
    () => (naFamilia ? naCategoriaDaCasa(historico, categorias) : historico),
    [naFamilia, historico, categorias],
  );
  const foraDaCasa = useMemo(
    () => (naFamilia ? semCategoriaDaCasa(doMes) : []),
    [naFamilia, doMes],
  );
  const [criando, setCriando] = useState(null);

  const realizado = useMemo(() => realizadoPorCategoria(doMes), [doMes]);

  const beneficios = useMemo(
    () =>
      montarBeneficios(
        naFamilia ? [] : carteirasBeneficio,
        ligacoes,
        categorias,
        doMes,
      ),
    [naFamilia, carteirasBeneficio, ligacoes, categorias, doMes],
  );

  const orcamentos = useMemo(
    () => orcadosComBeneficios(categorias, beneficios.creditoPorCategoria),
    [categorias, beneficios],
  );
  const medianas = useMemo(
    () => medianaPorCategoria(anteriores),
    [anteriores],
  );
  const secoes = useMemo(
    () =>
      incluirMetasNasSecoes(
        montarSecoes(categorias, orcamentos, realizado, mostrarInativas),
        linhasInvestimentoOrcamento(metas, doMes),
      ),
    [categorias, orcamentos, realizado, mostrarInativas, metas, doMes],
  );
  const resumo = useMemo(
    () => resumoOrcamento(secoes, realizado, beneficios, doMes, categorias),
    [secoes, realizado, beneficios, doMes, categorias],
  );

  const qtdPendentes = pendentes(categorias);
  const temInativas = categorias.some((c) => !c.ativa);

  // ---------- Ações ----------

  // Família: cria na casa a categoria de um gasto que ficou de fora, com o
  // mesmo nome, para ele entrar no orçamento (a classificação fica para depois)
  async function criarNaCasa(item) {
    setCriando(item.chave);
    try {
      await criarCategoria({
        nome: item.nome,
        privada: false,
        ...camposDaClassificacao("a_classificar"),
      });
      recarregar();
    } catch (err) {
      avisarErro(err);
    } finally {
      setCriando(null);
    }
  }

  // Classificação: muda na tela na hora; se o banco recusar, volta
  async function mudarClassificacao(id, valor) {
    const anterior = categorias;
    const campos = camposDaClassificacao(valor);
    setCategorias((cs) =>
      cs.map((c) => (c.id === id ? { ...c, ...campos } : c)),
    );
    try {
      await atualizarCategoria(id, campos);
    } catch (err) {
      setCategorias(anterior);
      avisarErro(err);
    }
  }

  // Valor orçado (undefined = o que foi digitado não é um valor válido)
  async function mudarValor(categoriaId, valor) {
    if (valor === undefined)
      return setAviso({
        tipo: "erro",
        texto: "Valor inválido. Use, por exemplo, 1.250,00.",
      });
    const anterior = categorias;
    setCategorias((cs) =>
      cs.map((c) => (c.id === categoriaId ? { ...c, valor_orcado: valor } : c)),
    );
    try {
      await salvarOrcado(categoriaId, valor);
    } catch (err) {
      setCategorias(anterior);
      avisarErro(err);
    }
  }

  async function mudarCredito(carteiraId, valor) {
    if (valor === undefined)
      return setAviso({
        tipo: "erro",
        texto: "Valor inválido. Use, por exemplo, 1.250,00.",
      });
    const anterior = carteirasBeneficio;
    setCarteirasBeneficio((bs) =>
      bs.map((b) =>
        b.id === carteiraId ? { ...b, credito_mensal: valor } : b,
      ),
    );
    try {
      await salvarCreditoMensal(carteiraId, valor);
    } catch (err) {
      setCarteirasBeneficio(anterior);
      avisarErro(err);
    }
  }

  // Liga (ou desliga) categorias de um benefício: muda na tela na hora
  async function mudarLigacoes(carteiraId, ligar = [], desligar = []) {
    const anterior = ligacoes;
    setLigacoes((ls) => [
      ...ls.filter(
        (l) =>
          !(l.carteira_id === carteiraId && desligar.includes(l.categoria_id)),
      ),
      ...ligar.map((categoria_id) => ({
        carteira_id: carteiraId,
        categoria_id,
      })),
    ]);
    try {
      for (const id of desligar) await desligarCategoria(carteiraId, id);
      for (const id of ligar) await ligarCategoria(carteiraId, id);
    } catch (err) {
      setLigacoes(anterior);
      avisarErro(err);
    }
  }

  // Meta ou "Aportes sem meta": o orçado vem do prazo da meta e se edita
  // na página Metas e investimentos
  function linhaSintetica(item, modo) {
    return (
      <div key={item.id} className={`flex flex-col gap-2 py-3 ${GRADE}`}>
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-grafite">{item.nome}</span>
          <span className="truncate text-xs text-muda">{item.dica}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:contents">
          <p className="flex h-9 items-center px-3 text-sm text-muda">
            {item.rotulo}
          </p>
          <p
            className="flex h-9 items-center justify-end px-3 text-sm tabular-nums text-grafite"
            title="Calculado pelo prazo da meta. Ajuste em Metas e investimentos."
          >
            {item.orcado != null ? brl(item.orcado) : "—"}
          </p>
        </div>
        <Andamento item={item} modo={modo} />
        <Link
          to="/home/investimentos"
          aria-label={`Abrir ${item.nome} em Metas e investimentos`}
          className="hidden size-9 items-center justify-center rounded-full text-ardosia transition hover:bg-celeste/25 lg:flex"
        >
          <ArrowUpRight size={16} />
        </Link>
      </div>
    );
  }

  function linha(item, modo) {
    if (item.sintetico) return linhaSintetica(item, modo);
    const inativa = !item.ativa;
    return (
      <div
        key={item.id}
        className={`flex flex-col gap-2 py-3 ${GRADE} ${inativa ? "opacity-60" : ""}`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-grafite">
              {item.nome}
            </span>
            {medianas[item.id] && (
              <span
                className="truncate text-xs text-muda"
                title={`Mediana do total mensal nos ${medianas[item.id].meses} mês(es) com lançamento, entre os ${MESES_HISTORICO} anteriores`}
              >
                mediana {MESES_HISTORICO}m: {brl(medianas[item.id].mediana)}
              </span>
            )}
          </div>
          {item.privada && (
            <Lock
              size={14}
              className="shrink-0 text-muda"
              aria-label="Privada"
            />
          )}
          {inativa && (
            <span className="shrink-0 text-xs text-muda">(desativada)</span>
          )}
          <button
            type="button"
            onClick={() => setEditando(item)}
            aria-label={`Editar ${item.nome}`}
            className="ml-auto rounded-full p-2 text-ardosia transition hover:bg-celeste/25 lg:hidden"
          >
            <Pencil size={16} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 lg:contents">
          <select
            aria-label="Classificação"
            value={classificacaoDe(item)}
            onChange={(e) => mudarClassificacao(item.id, e.target.value)}
            className={CAMPO_LEVE}
          >
            {CLASSIFICACOES.map((c) => (
              <option key={c.valor} value={c.valor}>
                {c.rotulo}
              </option>
            ))}
          </select>
          {beneficios.idsCredito.has(item.id) ? (
            <p
              className="flex h-9 items-center justify-end px-3 text-sm tabular-nums text-grafite"
              title="Soma do crédito por mês dos benefícios. Ajuste em Ajustar, no benefício."
            >
              {brl(item.orcado)}
            </p>
          ) : (
            <ValorOrcado
              valor={item.orcado}
              disabled={inativa}
              onSalvar={(v) => mudarValor(item.id, v)}
              doAno
              leve
            />
          )}
        </div>

        <Andamento item={item} modo={modo} />

        <button
          type="button"
          onClick={() => setEditando(item)}
          aria-label={`Editar ${item.nome}`}
          className="hidden size-9 items-center justify-center rounded-full text-ardosia transition hover:bg-celeste/25 lg:flex"
        >
          <Pencil size={16} />
        </button>
      </div>
    );
  }

  // O verbo do resumo de cada grupo: "R$ X orçados · R$ Y gastos"
  const VERBO_DO_GRUPO = {
    entrada: "recebidos",
    fixo: "pagos",
    investimento: "aportados",
  };

  function secao(s, i) {
    const aClassificar = s.chave === "a_classificar";
    const n = s.itens.length;
    return (
      <section
        key={s.chave}
        data-tour={i === 0 ? "grupos" : undefined}
        className={
          aClassificar ? "-mx-3 rounded-xl bg-latte/40 px-3 py-3" : ""
        }
      >
        {/* Grupo com resumo em itálico (gravura, dez/2026) */}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-borda pb-2">
          <h2 className="text-lg font-medium">{s.titulo}</h2>
          <span className="text-sm italic tabular-nums text-muda">
            {!aClassificar &&
              `${brl(s.orcado)} orçados · ${brl(s.realizado)} ${
                VERBO_DO_GRUPO[s.chave] ?? "gastos"
              } · `}
            {n} {n === 1 ? "categoria" : "categorias"}
          </span>
        </div>
        {aClassificar && (
          <p className="mt-2 text-sm text-muda">
            Escolha a classificação de cada uma para ela ir para o grupo certo.
          </p>
        )}
        <div className="divide-y divide-borda/30">
          {s.itens.map((item) => linha(item, s.modo))}
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho
        titulo="Orçamento"
        session={session}
      >
        <SeletorMes
          ano={periodo.ano}
          mes={periodo.mes}
          onChange={(ano, mes) => setPeriodo({ ano, mes })}
        />
        <Button
          type="button"
          variante="secundario"
          onClick={() => setVerCategorias(true)}
          icon={<Tags size={18} />}
          className="!w-auto"
          data-tour="categorias"
        >
          Categorias
        </Button>
      </Cabecalho>

      {naFamilia && (
        <p className="-mt-4 max-w-3xl text-sm text-muda">
          Quanto a casa quer gastar em cada categoria. O realizado soma os
          gastos que cada pessoa divide com a casa, juntando pelo nome da
          categoria: "Mercado" no espaço pessoal entra em "Mercado" aqui.
          {tresOuMais &&
            " Com três pessoas ou mais, entram só os gastos divididos com você."}
        </p>
      )}

      {aviso && (
        <div
          className={`flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm ${
            aviso.tipo === "erro"
              ? "bg-erro-fundo text-erro"
              : "bg-salvia/60 text-grafite"
          }`}
        >
          <span>{aviso.texto}</span>
          <button
            type="button"
            onClick={() => setAviso(null)}
            aria-label="Fechar aviso"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Sobra: mesma conta do Dashboard e de Transações (sobraDoMes).
          Número principal = antes de investir; abaixo, depois dos aportes. */}
      <dl
        data-tour="indicadores"
        className={`grid grid-cols-2 gap-x-6 gap-y-6 rounded-xl border border-borda/60 bg-cartao px-6 py-5 md:px-7 lg:gap-x-0 lg:[&>div+div]:border-l lg:[&>div+div]:border-borda/45 lg:[&>div+div]:pl-6 lg:[&>div]:pr-6 ${
          naFamilia ? "lg:max-w-2xl" : "lg:grid-cols-4"
        }`}
      >
        {!naFamilia && (
          <Indicador
            titulo="Entradas"
            orcado={resumo.entradas.orcado}
            realizado={resumo.entradas.realizado}
            corRealizado="text-entrada"
            esperando={esperando}
            nota={
              resumo.temBeneficios
                ? `inclui ${brl(beneficios.totais.credito)} de benefícios`
                : null
            }
          />
        )}
        <Indicador
          titulo="Saídas"
          orcado={resumo.saidas.orcado}
          realizado={resumo.saidas.realizado}
          esperando={esperando}
          corRealizado={
            resumo.saidas.orcado &&
            resumo.saidas.realizado > resumo.saidas.orcado
              ? "text-erro"
              : "text-grafite"
          }
          nota={
            resumo.temBeneficios
              ? `${brl(beneficios.totais.usado)} pagos com benefícios`
              : null
          }
        />
        <Indicador
          titulo="Investimentos"
          orcado={resumo.investimentos.orcado}
          realizado={resumo.investimentos.realizado}
          esperando={esperando}
          nota="não é gasto"
        />
        {!naFamilia && (
          <Indicador
            titulo="Sobra do mês"
            orcado={resumo.sobra.orcado}
            realizado={resumo.sobra.realizado}
            antesDoOrcado="prevista no orçado:"
            depoisDoOrcado=""
            esperando={esperando}
            corRealizado={
              resumo.sobra.realizado < 0 ? "text-erro" : "text-entrada"
            }
          >
            <dd className="mt-1.5 border-t border-borda/40 pt-1.5 text-xs text-muda">
              Depois dos aportes:{" "}
              <span
                className={`font-semibold tabular-nums ${
                  resumo.sobra.depoisRealizado < 0 ? "text-erro" : "text-grafite"
                }`}
              >
                {brl(resumo.sobra.depoisRealizado)}
              </span>{" "}
              <span className="whitespace-nowrap">
                (orçado {brl(resumo.sobra.depoisOrcado)})
              </span>
            </dd>
            {resumo.temBeneficios && (
              <dd
                className="mt-0.5 text-xs text-muda"
                title="Na conta dá para usar em qualquer coisa. Nos benefícios só vale nas categorias ligadas a eles."
              >
                Na conta{" "}
                <span className="font-semibold tabular-nums text-grafite">
                  {brl(resumo.sobraLivre.realizado)}
                </span>{" "}
                · nos benefícios{" "}
                <span className="font-semibold tabular-nums text-grafite">
                  {brl(resumo.sobraBeneficios.realizado)}
                </span>
              </dd>
            )}
          </Indicador>
        )}
      </dl>

      {resumo.semCategoria > 0 && (
        <p className="-mt-3 text-sm text-muda">
          {brl(resumo.semCategoria)} em saídas sem categoria entram nas Saídas,
          mas em nenhum grupo. Dá para categorizar na página Transações.
        </p>
      )}

      {foraDaCasa.length > 0 && (
        <section className="-mt-3 flex flex-col gap-2 text-sm">
          <p className="max-w-3xl text-muda">
            {brl(foraDaCasa.reduce((s, x) => s + x.valor, 0))} em gastos
            divididos estão em categorias que a casa não tem. Eles entram nas
            Saídas, mas em nenhum grupo. Criando a categoria aqui, com o mesmo
            nome, eles entram no orçamento.
          </p>
          <ul className="flex flex-wrap gap-2">
            {foraDaCasa.map((x) => (
              <li
                key={x.chave}
                className="flex items-center gap-3 rounded-full bg-cartao py-1 pl-3 pr-1"
              >
                <span className="font-medium text-grafite">{x.nome}</span>
                <span className="tabular-nums text-muda">{brl(x.valor)}</span>
                <button
                  type="button"
                  onClick={() => criarNaCasa(x)}
                  disabled={criando !== null}
                  className="rounded-full bg-ardosia px-3 py-1 text-xs font-semibold text-cartao transition hover:bg-ardosia-forte disabled:opacity-60"
                >
                  {criando === x.chave ? "Criando…" : "Criar na casa"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {beneficios.lista.length > 0 && (
        <section data-tour="beneficios">
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="text-xl font-medium">Benefícios</h2>
            <span className="text-sm text-muda">
              Cada benefício só paga as categorias ligadas a ele
            </span>
          </div>
          <div className="divide-y divide-borda/35 rounded-xl border border-borda/60 bg-cartao px-6 py-1">
            {beneficios.lista.map((b) => (
              <CardBeneficio
                key={b.id}
                b={b}
                categorias={categorias}
                onCredito={(v) => mudarCredito(b.id, v)}
                onLigar={(categoriaId, ligar) =>
                  ligar
                    ? mudarLigacoes(b.id, [categoriaId])
                    : mudarLigacoes(b.id, [], [categoriaId])
                }
                onTrocarEntrada={(atuais, nova) =>
                  mudarLigacoes(
                    b.id,
                    nova && !atuais.includes(nova) ? [nova] : [],
                    atuais.filter((id) => id !== nova),
                  )
                }
              />
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          {qtdPendentes > 0 && (
            <span className="rounded-full bg-latte px-3 py-1 font-medium text-grafite">
              {qtdPendentes}{" "}
              {qtdPendentes === 1
                ? "categoria a classificar"
                : "categorias a classificar"}
            </span>
          )}
          {temInativas && (
            <label className="flex cursor-pointer items-center gap-2 text-grafite">
              <input
                type="checkbox"
                checked={mostrarInativas}
                onChange={(e) => setMostrarInativas(e.target.checked)}
                className="size-4 accent-ardosia"
              />
              Mostrar desativadas
            </label>
          )}
        </div>
        {categoriasOk && secoes.length > 0 && (
          <span className="text-sm italic text-muda">
            Clique no valor orçado para mudar.
          </span>
        )}
      </div>

      {!categoriasOk ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Esqueleto key={i} className="block h-32 w-full rounded-2xl" />
          ))}
        </div>
      ) : secoes.length === 0 ? (
        <p
          data-tour="grupos"
          className="rounded-2xl border border-dashed border-borda p-6 text-sm text-muda"
        >
          {naFamilia
            ? 'A casa ainda não tem categorias. Crie em "Categorias", com os mesmos nomes que vocês usam no espaço pessoal.'
            : 'Nenhuma categoria ainda. Crie a primeira em "Categorias".'}
        </p>
      ) : (
        // Uma folha só para todos os grupos: são o formulário do orçamento
        <div className="flex flex-col gap-7 rounded-xl border border-borda/60 bg-cartao px-6 pb-3 pt-5 md:px-7">
          <div
            aria-hidden="true"
            className={`-mb-5 hidden text-xs text-muda ${GRADE}`}
          >
            <span>Categoria</span>
            <span className="px-3">Classificação</span>
            <span className="px-3 text-right">Orçado por mês</span>
            <span className={GRADE_ANDAMENTO}>
              <span className="text-right">Realizado</span>
            </span>
            <span />
          </div>
          {(naFamilia
            ? secoes.filter((s) => s.chave !== "entrada")
            : secoes
          ).map(secao)}
        </div>
      )}

      <JanelaCategorias
        aberto={verCategorias}
        onFechar={fecharCategorias}
        onMudou={recarregar}
      />

      <ModalCategoria
        aberto={!!editando}
        categoria={editando}
        onFechar={fecharEdicao}
        onSalvo={recarregar}
      />

      <TutorialDaPagina
        nome="orcamento"
        session={session}
        pronto={!esperando}
        condicoes={{ temBeneficios: beneficios.lista.length > 0 }}
      />
    </div>
  );
};

export default Budget;
