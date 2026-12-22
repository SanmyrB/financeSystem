import { useCallback, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  CalendarCheck,
  Lock,
  Pencil,
  Settings2,
  Tags,
} from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import Esqueleto from "../components/Esqueleto";
import SeletorMes from "../components/selectMonth";
import ModalCategoria from "../components/ModalCategoria";
import JanelaCategorias from "../components/JanelaCategorias";
import Button from "../components/button";
import Aviso from "../components/Aviso";
import FaixaDeErro from "../components/FaixaDeErro";
import { COR_DA_BARRA } from "../components/corDaSituacao";
import useMoeda from "../hooks/useMoeda";
import useLeitura from "../hooks/useLeitura";
import { juntas, leituraFixa } from "../services/cache";
import { fontesDoEspaco } from "../services/fontesDoMes";
import {
  atualizarCategoria,
  buscarCategorias,
  criarCategoria,
  buscarBeneficios,
  buscarLigacoesBeneficios,
  desligarCategoria,
  ligarCategoria,
  salvarCreditoMensal,
  salvarOrcado,
} from "../services/searchCategory";
import { buscarMetasCalculadas } from "../services/investimentos";
import {
  buscarAportesDaFamilia,
  buscarMetasDaFamilia,
} from "../services/familia";
import {
  CLASSIFICACOES,
  camposDaClassificacao,
  classificacaoDe,
} from "../utils/categorias";
import { paraNumero, paraTexto } from "../utils/numero";
import { hojeISO, janelaHistorico, periodoDoMes } from "../utils/datas";
import { juntarNomes, maiuscula, plural } from "../utils/texto";
import { mensagemDoErro } from "../utils/erros";
import { ROTAS } from "../utils/rotas";
import { situacao } from "../utils/metricas";
import {
  mensagemDaCategoria,
  medianaPorCategoria,
  montarBeneficios,
  montarSecoes,
  orcadosComBeneficios,
  podeSerPagoPorBeneficio,
  mensalDoAnual,
  pendentes,
  totalPorCategoria,
  resumoOrcamento,
  incluirMetasNasSecoes,
} from "../utils/orcamento";
import {
  linhasInvestimentoOrcamento,
  montarMetasDaCasa,
} from "../utils/investimentos";
import { MESES_DO_HISTORICO, restaOuPassou } from "../utils/resumoDoMes";
import {
  SEM_BENEFICIOS,
  gruposDaCasa,
  mesDaCasa,
  soODivididoComVoce,
} from "../utils/orcamentoDaCasa";

// Nas linhas das categorias o campo parece texto até receber o clique
// (gravura, dez/2026: "clique no valor orçado para mudar")
const CAMPO_LEVE =
  "h-9 w-full rounded-lg border border-transparent bg-transparent px-3 text-sm text-grafite transition hover:border-borda/60 focus:border-ardosia focus:bg-cartao focus:outline-none focus:ring-2 focus:ring-ardosia/20 disabled:opacity-50";

const GRADE =
  "lg:grid lg:grid-cols-[minmax(0,1fr)_10rem_9rem_minmax(0,1.4fr)_2.25rem] lg:items-center lg:gap-x-4";

// Realizado | barra | quanto resta (dentro da coluna "Realizado")
const GRADE_ANDAMENTO =
  "grid grid-cols-[6.5rem_minmax(3rem,1fr)_8.5rem] items-center gap-x-4";

const VALOR_INVALIDO = "Valor inválido. Use, por exemplo, 1.250,00.";

// O verbo do resumo de cada grupo: "R$ X orçados · R$ Y gastos"
const VERBO_DO_GRUPO = {
  entrada: "recebidos",
  fixo: "pagos",
  investimento: "aportados",
};

// "VR", "VA"; com mais de uma palavra, as iniciais ("Vale Cultura" = "VC")
function siglaDe(nome) {
  const partes = nome.trim().split(/\s+/);
  const base = partes.length > 1 ? partes.map((p) => p[0]).join("") : partes[0];
  return base.slice(0, 3).toUpperCase();
}

// A cor do "resta/passou" do benefício, a que era da barra: vermelho
// passou (ou gastou sem crédito), amarelo perto do fim
const COR_DO_QUE_RESTA = {
  estourou: "font-semibold not-italic text-erro",
  sem_orcamento: "font-semibold not-italic text-erro",
  atencao: "font-semibold not-italic text-alerta",
};

// Vazios das leituras (constantes, para não mudarem a cada desenho)
const NENHUM = [];
const BASE_VAZIA = { categorias: NENHUM, beneficios: NENHUM, ligacoes: NENHUM };

// O que a página não precisa ler agora (as metas antes de saber o espaço,
// os aportes da casa no espaço pessoal)
const NADA = leituraFixa(undefined);

// A base da página, que não muda com o mês
const lerBase = juntas(
  [buscarCategorias, buscarBeneficios, buscarLigacoesBeneficios],
  ([categorias, beneficios, ligacoes]) => ({ categorias, beneficios, ligacoes }),
);

// Cópia dos dados lidos que a página muda na hora, antes de o banco
// responder (e desfaz, se ele recusar). Recomeça a cada leitura nova.
function useCopiaNaTela(lidos) {
  const [copia, setCopia] = useState(lidos);
  const [lidosAntes, setLidosAntes] = useState(lidos);
  if (lidos !== lidosAntes) {
    setLidosAntes(lidos);
    setCopia(lidos);
  }
  return [copia, setCopia];
}

// onSalvar(valor): o valor novo (null = sem orçado). onInvalido: o que foi
// digitado não é um valor válido.
// doAno: enquanto a pessoa digita, aparece "É do ano? Dividir por 12",
// para gasto que vence uma vez por ano (só nas categorias)
function ValorOrcado({
  valor,
  disabled,
  onSalvar,
  onInvalido,
  doAno = false,
  leve = false,
}) {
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
      return onInvalido();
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
        className={`${leve ? CAMPO_LEVE : "campo campo-pequeno"} pl-9 text-right tabular-nums`}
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
      restante === 0 ? "No limite" : maiuscula(restaOuPassou(restante, brl));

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
          className={`absolute inset-y-0 left-0 rounded-full transition-all ${COR_DA_BARRA[situacao]}`}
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

// Um número da faixa do topo: o realizado grande e, embaixo, as linhas em
// itálico (gravura, dez/2026). children: as linhas (<dd>)
function NumeroDoTopo({
  titulo,
  realizado,
  corRealizado = "text-grafite",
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
          {children}
        </>
      )}
    </div>
  );
}

// A linha do orçado embaixo do número, com o valor em destaque
function LinhaDoOrcado({ antes, orcado, depois = "" }) {
  const { brl } = useMoeda();
  return (
    <dd className="mt-0.5 truncate text-sm italic text-muda">
      {antes}{" "}
      <span className="font-semibold not-italic tabular-nums text-grafite">
        {brl(orcado)}
      </span>
      {depois && ` ${depois}`}
    </dd>
  );
}

// Entradas, Saídas e Investimentos: "de R$ X orçados" e uma nota opcional
function Indicador({ titulo, orcado, realizado, corRealizado, nota, esperando }) {
  return (
    <NumeroDoTopo
      titulo={titulo}
      realizado={realizado}
      corRealizado={corRealizado}
      esperando={esperando}
    >
      <LinhaDoOrcado antes="de" orcado={orcado} depois="orçados" />
      {nota && <dd className="text-sm italic text-muda">{nota}</dd>}
    </NumeroDoTopo>
  );
}

// Sobra do mês: mesma conta do Início e de Transações (sobraDoMes). O
// número principal é antes de investir; abaixo, depois dos aportes e, com
// benefícios, quanto dela está na conta e quanto nos benefícios
function IndicadorDaSobra({ resumo, esperando }) {
  const { brl } = useMoeda();
  const { sobra } = resumo;
  return (
    <NumeroDoTopo
      titulo="Sobra do mês"
      realizado={sobra.realizado}
      corRealizado={sobra.realizado < 0 ? "text-erro" : "text-entrada"}
      esperando={esperando}
    >
      <LinhaDoOrcado antes="prevista no orçado:" orcado={sobra.orcado} />
      <dd className="mt-1.5 border-t border-borda/40 pt-1.5 text-xs text-muda">
        Depois dos aportes:{" "}
        <span
          className={`font-semibold tabular-nums ${
            sobra.depoisRealizado < 0 ? "text-erro" : "text-grafite"
          }`}
        >
          {brl(sobra.depoisRealizado)}
        </span>{" "}
        <span className="whitespace-nowrap">
          (orçado {brl(sobra.depoisOrcado)})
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
    </NumeroDoTopo>
  );
}

function CardBeneficio({
  b,
  categorias,
  onCredito,
  onValorInvalido,
  onLigar,
  onTrocarEntrada,
}) {
  const { brl } = useMoeda();
  const [ajustando, setAjustando] = useState(false);

  // O que conta é o recebido; sem ele, o crédito previsto
  const base = b.recebido > 0 ? b.recebido : b.credito;
  const resta = base - b.usado;
  const situacaoDoUso = situacao(base, b.usado, "limite");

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
                <b className="font-semibold">{juntarNomes(pagas)}</b>: {credito} e{" "}
                {brl(b.orcadoCategorias)}{" "}
                {b.compartilhadas.length > 0 ? "da parte orçada" : "orçados"}.
              </>
            )}
          </p>
          <p className="text-sm italic text-muda">
            {planoTexto && <span className={planoCor}>{planoTexto} </span>}
            Usado {brl(b.usado)} de {brl(base)}
            {b.recebido > 0 ? "" : " previsto"}:{" "}
            <span className={COR_DO_QUE_RESTA[situacaoDoUso]}>
              {restaOuPassou(resta, brl)}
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
                onInvalido={onValorInvalido}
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
                className="campo campo-pequeno"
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

const Budget = ({ session }) => {
  // A Família cuida só dos gastos da casa: sem as entradas, a sobra e os
  // benefícios; o realizado vem da janela (pages/home.jsx passa os espaços
  // pelo Outlet; as regras estão em utils/orcamentoDaCasa.js)
  const espacos = useOutletContext();
  const naFamilia = !!espacos?.naFamilia;
  // Enquanto os espaços carregam, as leituras do espaço esperam
  // (services/fontesDoMes.js)
  const espacosProntos = !espacos?.carregando;
  const fontes = fontesDoEspaco(espacos);
  const familiaId = espacos?.familia?.id ?? null;
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl } = useMoeda();
  const hoje = new Date();
  const [periodo, setPeriodo] = useState(() => ({
    ano: hoje.getFullYear(),
    mes: hoje.getMonth() + 1,
  }));
  const [mostrarInativas, setMostrarInativas] = useState(false);
  const [editando, setEditando] = useState(null);
  const [aviso, setAviso] = useState(null); // { tipo: "ok" | "erro", texto }

  // versao muda a cada salvar no modal e força a busca de novo
  const [versao, setVersao] = useState(0);
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  const fecharEdicao = useCallback(() => setEditando(null), []);
  const [verCategorias, setVerCategorias] = useState(false);
  const fecharCategorias = useCallback(() => setVerCategorias(false), []);
  const avisarErro = (err) => {
    console.error(err);
    setAviso({ tipo: "erro", texto: mensagemDaCategoria(err) });
  };
  const avisarValorInvalido = () =>
    setAviso({ tipo: "erro", texto: VALOR_INVALIDO });

  // Categorias, benefícios e ligações. Voltando à página, o que já está no
  // cache aparece na hora, sem esqueleto (hooks/useLeitura.js)
  const { dados: baseLida, erro: erroDaBase } = useLeitura(lerBase, [], {
    versao,
  });
  const categoriasOk = baseLida !== undefined;
  const [base, setBase] = useCopiaNaTela(baseLida ?? BASE_VAZIA);
  const { categorias, beneficios: carteirasBeneficio, ligacoes } = base;
  // Muda uma das listas da cópia na tela: mudarNaTela("categorias", (cs) => ...)
  const mudarNaTela = (lista, mudar) =>
    setBase((b) => ({ ...b, [lista]: mudar(b[lista]) }));
  // A leitura da base que falha aparece no aviso, como os erros de salvar
  // (useLeitura já registrou o erro no console)
  const [erroAvisado, setErroAvisado] = useState(null);
  if (erroDaBase !== erroAvisado) {
    setErroAvisado(erroDaBase);
    if (erroDaBase)
      setAviso({
        tipo: "erro",
        texto: mensagemDaCategoria(erroDaBase, "carregar as categorias"),
      });
  }

  // O mês escolhido e os meses antes dele (para a mediana)
  const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
  const antes = janelaHistorico(periodo.ano, periodo.mes, MESES_DO_HISTORICO);
  const doMesLido = useLeitura(fontes.realizado, [inicio, fim], {
    versao,
    vazio: NENHUM,
  });
  const historicoLido = useLeitura(
    fontes.historico,
    [antes.inicio, antes.fim],
    { versao, vazio: NENHUM },
  );
  const lancamentos = doMesLido.dados;
  const historico = historicoLido.dados;
  const erroDoMes = doMesLido.erro ?? historicoLido.erro;
  // Sem o mês escolhido (ou sem as categorias) ainda: esqueleto, não R$ 0,00
  const esperando =
    !categoriasOk || doMesLido.esperando || historicoLido.esperando;

  // Metas (para o orçado e o realizado de Investimentos). Na Família, as
  // metas da casa somam só os aportes de cada pessoa (utils/investimentos.js).
  // Se falhar, a página segue só com as categorias.
  const { dados: metasLidas } = useLeitura(
    !espacosProntos
      ? NADA
      : naFamilia
        ? buscarMetasDaFamilia
        : buscarMetasCalculadas,
    naFamilia ? [familiaId] : [hojeISO(hoje)],
    { versao },
  );
  const { dados: aportesLidos } = useLeitura(
    espacosProntos && naFamilia ? buscarAportesDaFamilia : NADA,
    [],
    { versao },
  );
  // Aportes e metas da casa entram juntos: sem as metas, os aportes viravam
  // "Aportes sem meta"
  const aportesDaCasa = metasLidas && aportesLidos ? aportesLidos : NENHUM;
  const metas = useMemo(() => {
    if (!naFamilia) return metasLidas ?? NENHUM;
    return metasLidas && aportesLidos
      ? montarMetasDaCasa(metasLidas, aportesLidos, hojeISO())
      : NENHUM;
  }, [naFamilia, metasLidas, aportesLidos]);

  // Na Família, cada gasto entra na categoria da casa de mesmo nome; os de
  // nome que a casa não tem ficam fora dos grupos (foraDaCasa) e os aportes
  // do mês para as metas da casa entram em Investimentos
  const { doMes, anteriores, foraDaCasa } = useMemo(
    () =>
      naFamilia
        ? mesDaCasa({
            gastos: lancamentos,
            historico,
            categorias,
            aportes: aportesDaCasa,
            inicio,
            fim,
          })
        : { doMes: lancamentos, anteriores: historico, foraDaCasa: NENHUM },
    [naFamilia, lancamentos, historico, categorias, aportesDaCasa, inicio, fim],
  );
  const [criando, setCriando] = useState(null);

  const realizado = useMemo(() => totalPorCategoria(doMes), [doMes]);

  const beneficios = useMemo(
    () =>
      montarBeneficios(
        naFamilia ? SEM_BENEFICIOS : carteirasBeneficio,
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
    mudarNaTela("categorias", (cs) =>
      cs.map((c) => (c.id === id ? { ...c, ...campos } : c)),
    );
    try {
      await atualizarCategoria(id, campos);
    } catch (err) {
      mudarNaTela("categorias", () => anterior);
      avisarErro(err);
    }
  }

  async function mudarValor(categoriaId, valor) {
    const anterior = categorias;
    mudarNaTela("categorias", (cs) =>
      cs.map((c) => (c.id === categoriaId ? { ...c, valor_orcado: valor } : c)),
    );
    try {
      await salvarOrcado(categoriaId, valor);
    } catch (err) {
      mudarNaTela("categorias", () => anterior);
      avisarErro(err);
    }
  }

  async function mudarCredito(carteiraId, valor) {
    const anterior = carteirasBeneficio;
    mudarNaTela("beneficios", (bs) =>
      bs.map((b) =>
        b.id === carteiraId ? { ...b, credito_mensal: valor } : b,
      ),
    );
    try {
      await salvarCreditoMensal(carteiraId, valor);
    } catch (err) {
      mudarNaTela("beneficios", () => anterior);
      avisarErro(err);
    }
  }

  // Liga (ou desliga) categorias de um benefício: muda na tela na hora
  async function mudarLigacoes(carteiraId, ligar = [], desligar = []) {
    const anterior = ligacoes;
    mudarNaTela("ligacoes", (ls) => [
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
      mudarNaTela("ligacoes", () => anterior);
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
          to={ROTAS.investimentos}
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
                title={`Mediana do total mensal nos ${medianas[item.id].meses} mês(es) com lançamento, entre os ${MESES_DO_HISTORICO} anteriores`}
              >
                mediana {MESES_DO_HISTORICO}m: {brl(medianas[item.id].mediana)}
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
              onInvalido={avisarValorInvalido}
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

  function secao(s, i) {
    const aClassificar = s.chave === "a_classificar";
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
            {plural(s.itens.length, "categoria", "categorias")}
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
          {soODivididoComVoce(espacos?.familia) &&
            " Com três pessoas ou mais, entram só os gastos divididos com você."}
        </p>
      )}

      <FaixaDeErro>
        {erroDoMes && mensagemDoErro(erroDoMes, "carregar os dados do mês")}
      </FaixaDeErro>

      <Aviso aviso={aviso} onFechar={() => setAviso(null)} />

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
          <IndicadorDaSobra resumo={resumo} esperando={esperando} />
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
                onValorInvalido={avisarValorInvalido}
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
              {plural(
                qtdPendentes,
                "categoria a classificar",
                "categorias a classificar",
              )}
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
          {(naFamilia ? gruposDaCasa(secoes) : secoes).map(secao)}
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

      {/* condicoes: as chaves "se" dos passos do tutorial (utils/tutoriais.js) */}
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
