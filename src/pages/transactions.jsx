import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Search,
  ChevronDown,
  Lock,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
  Download,
  X,
  CalendarClock,
  Users,
} from "lucide-react";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import Esqueleto from "../components/Esqueleto";
import SeletorMes from "../components/selectMonth";
import ModalTransacao from "../components/ModalTransacao";
import JanelaExportar from "../components/JanelaExportar";
import JanelaLixeira from "../components/JanelaLixeira";
import Button from "../components/button";
import TransacoesDaFamilia from "../components/TransacoesDaFamilia";
import { buscarCompartilhamentos } from "../services/familia";
import { divididoNaFamilia, juntarNomes } from "../utils/compartilhamentos";
import useMoeda from "../hooks/useMoeda";
import {
  buscarTransacoes,
  buscarContas,
  buscarCategoriasAtivas,
  buscarLimitesDeData,
  atualizarLancamento,
  excluirLancamento,
  excluirCompraParcelada,
  atualizarVariosLancamentos,
  excluirVariosLancamentos,
  restaurarDaLixeira,
  restaurarCompra,
} from "../services/searchData";
import { periodoDoMes } from "../utils/data";
import { nomeDoMes, paraFaturasSeguintes } from "../utils/competencia";
import {
  FORMAS,
  diaMes,
  ehEditavel,
  motivoBloqueio,
  textoParcela,
  nomeDaConta,
  sinal,
  categoriasDoMes,
  filtrar,
  totais,
  formasDoTipo,
  paraRascunho,
  ajustarRascunho,
  validarRascunho,
  paraBanco,
  contasDoMes,
  formasDoMes,
  ordenar,
  proximaOrdem,
  selecionaveis,
  tipoDaSelecao,
  gerarCSV,
  baixarArquivo,
  nomesDosMembros,
  autorDe,
  autoresDoMes,
  AUTOR_SAIU,
  ehReflexo,
  quemPagou,
  podeMudarValor,
  TIPOS,
} from "../utils/transacoes";
import { CONTAS_DA_FAMILIA, quemPagouQuanto } from "../utils/divisao";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

const CAMPO =
  "h-11 rounded-lg border border-borda bg-superficie px-3.5 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

// Campos do lançamento aberto (travado: gasto da casa que só quem pagou muda)
const CAMPO_EDICAO =
  "h-10 w-full rounded-lg border border-borda bg-cartao px-3 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60 disabled:cursor-not-allowed disabled:bg-superficie disabled:text-muda";

// Colunas: seleção | data | descrição | categoria (xl) | conta (lg) | valor | seta
const GRADE =
  "grid items-center gap-x-3 px-3 grid-cols-[1rem_2.75rem_minmax(0,1fr)_auto_1.25rem] lg:grid-cols-[1rem_2.75rem_minmax(0,1fr)_10rem_8rem_1.25rem] xl:grid-cols-[1rem_2.75rem_minmax(0,1fr)_10rem_10rem_8rem_1.25rem]";

// Na Família entra "lançado por" (lg) logo depois da descrição
const GRADE_FAMILIA =
  "grid items-center gap-x-3 px-3 grid-cols-[1rem_2.75rem_minmax(0,1fr)_auto_1.25rem] lg:grid-cols-[1rem_2.75rem_minmax(0,1fr)_7rem_10rem_8rem_1.25rem] xl:grid-cols-[1rem_2.75rem_minmax(0,1fr)_7rem_10rem_10rem_8rem_1.25rem]";

const CAIXA = "size-4 cursor-pointer accent-ardosia disabled:cursor-default";

const FILTROS_VAZIOS = {
  busca: "",
  tipo: "todos",
  categoria: "",
  conta: "",
  forma: "",
  autor: "",
};

const ORDEM_INICIAL = { campo: "data", dir: "desc" };

const corDoValor = (l) =>
  sinal(l) > 0 ? "text-entrada" : sinal(l) < 0 ? "text-saida" : "text-muda";

// brl: de useMoeda (esconde o valor com o olho fechado)
const valorComSinal = (l, brl) =>
  `${sinal(l) > 0 ? "+ " : sinal(l) < 0 ? "− " : ""}${brl(l.valor)}`;

// Nome da categoria, ou o que o lançamento é quando não tem categoria. A
// saída pessoal de um gasto da casa não tem categoria: ela fica na Família.
const nomeCategoria = (l) =>
  l.categorias?.nome ??
  (l.tipo === "pagamento_fatura"
    ? "Pagamento de fatura"
    : l.tipo === "transferencia"
      ? "Transferência"
      : ehReflexo(l)
        ? "Gasto da casa"
        : "—");

// Compra no crédito de um mês anterior que conta neste, porque a fatura
// vence neste mês (utils/competencia.js)
const deOutroMes = (l) => l.mes && l.mes !== l.data.slice(0, 7);

const SEM_DADOS = { lista: [], porData: [] };

function Campo({ label, children, className = "" }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="text-xs font-medium text-muda">{label}</span>
      {children}
    </div>
  );
}

const Transactions = ({ session }) => {
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl } = useMoeda();
  // Na Família, cada lançamento mostra quem lançou (pages/home.jsx passa
  // os espaços já carregados). Fora dela, autores fica null.
  const espacos = useOutletContext();
  const membros = espacos?.naFamilia ? espacos.familia.membros : null;
  // A Família cuida só dos gastos da casa: sem os totais de entradas e de
  // sobra, e sem a troca para entrada (só uma entrada antiga ainda troca)
  const naFamilia = !!membros;
  const autores = useMemo(
    () => (membros ? nomesDosMembros(membros) : null),
    [membros],
  );
  const grade = autores ? GRADE_FAMILIA : GRADE;
  // Saída pessoal de um gasto da casa: valor, data e descrição mudam pela
  // Família. Quem não está mais na Família edita como um lançamento comum
  // (o banco libera quando o gasto da Família deixa de ser visível).
  const reflexoTravado = (l) => ehReflexo(l) && !!espacos?.familia;
  // No espaço pessoal, com Família: o que você divide com ela (modelo 2).
  // Os lançamentos dessas categorias ganham a marca "dividido".
  const familiaId = !naFamilia ? (espacos?.familia?.id ?? null) : null;
  const [compartilhamentos, setCompartilhamentos] = useState(
    () => (familiaId && buscarCompartilhamentos.agora(familiaId)) || null,
  );
  const divididos = useMemo(
    () =>
      compartilhamentos
        ? new Map(compartilhamentos.map((c) => [c.categoria_id, c]))
        : null,
    [compartilhamentos],
  );
  const membrosDaFamilia = espacos?.familia?.membros ?? null;
  const nomesDaFamilia = useMemo(
    () => (membrosDaFamilia ? nomesDosMembros(membrosDaFamilia) : null),
    [membrosDaFamilia],
  );
  // "Ana" ou "Ana e Bia": quem vê o lançamento na Família
  const comQuemVe = (c) =>
    juntarNomes(
      c.com_quem
        .filter((id) => nomesDaFamilia?.has(id))
        .map((id) => nomesDaFamilia.get(id).nome),
    ) || "a Família";
  const hoje = new Date();
  const [periodo, setPeriodo] = useState({
    ano: hoje.getFullYear(),
    mes: hoje.getMonth() + 1,
  });
  // Voltando à página, o que já está no cache aparece na hora, sem
  // esqueleto; as buscas abaixo atualizam se estiver velho (services/cache.js)
  const [doCache] = useState(() => {
    const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
    return buscarTransacoes.agora(inicio, fim);
  });
  const [limites, setLimites] = useState(
    () => buscarLimitesDeData.agora() ?? {},
  );
  // lista: o que conta no mês (a compra no crédito pelo mês em que a fatura
  // vence); porData: o que tem data no mês (services/searchData.js)
  const [dados, setDados] = useState(doCache ?? SEM_DADOS);
  const lista = dados.lista;
  const [contas, setContas] = useState(
    () => buscarContas.agora() ?? { carteiras: [], cartoes: [] },
  );
  const [categoriasAtivas, setCategoriasAtivas] = useState(
    () => buscarCategoriasAtivas.agora() ?? [],
  );
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
  const [ordem, setOrdem] = useState(ORDEM_INICIAL);

  // Seleção em lote: ids marcados + o que fazer com eles
  const [marcados, setMarcados] = useState(() => new Set());
  const [categoriaLote, setCategoriaLote] = useState("");
  const [confirmarLote, setConfirmarLote] = useState(false);
  const [erroLote, setErroLote] = useState("");

  // Linha expandida (uma por vez) e o rascunho da edição
  const [abertoId, setAbertoId] = useState(null);
  const [rascunho, setRascunho] = useState(null);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [vendoLixeira, setVendoLixeira] = useState(false);

  const [versao, setVersao] = useState(0);
  const chave = `${periodo.ano}-${periodo.mes}-${versao}`;
  const [carregado, setCarregado] = useState(doCache ? chave : null);
  const carregando = carregado !== chave;

  const esperando = !(carregado ?? "").startsWith(
    `${periodo.ano}-${periodo.mes}-`,
  );

  useEffect(() => {
    buscarLimitesDeData().then(setLimites).catch(console.error);
    buscarContas().then(setContas).catch(console.error);
    buscarCategoriasAtivas().then(setCategoriasAtivas).catch(console.error);
  }, [versao]);

  useEffect(() => {
    if (!familiaId) return;
    buscarCompartilhamentos(familiaId)
      .then(setCompartilhamentos)
      .catch(console.error);
  }, [familiaId, versao]);

  useEffect(() => {
    let ativo = true;
    const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
    buscarTransacoes(inicio, fim)
      .then((lidos) => ativo && setDados(lidos ?? SEM_DADOS))
      .catch(console.error)
      .finally(() => ativo && setCarregado(chave));
    return () => {
      ativo = false;
    };
  }, [periodo, chave]);

  const categorias = useMemo(() => categoriasDoMes(lista), [lista]);
  const contasMes = useMemo(
    () => contasDoMes(lista, contas, autores),
    [lista, contas, autores],
  );
  const formasMes = useMemo(() => formasDoMes(lista), [lista]);
  const autoresMes = useMemo(
    () => (autores ? autoresDoMes(lista, autores) : []),
    [lista, autores],
  );
  const visiveis = useMemo(
    () => ordenar(filtrar(lista, filtros, contas, autores), ordem),
    [lista, filtros, contas, autores, ordem],
  );

  const t = useMemo(() => totais(visiveis), [visiveis]);
  // Compras no crédito deste mês que contam num mês seguinte
  const seguintes = useMemo(
    () =>
      paraFaturasSeguintes(
        dados.porData,
        periodoDoMes(periodo.ano, periodo.mes).fim,
      ),
    [dados.porData, periodo],
  );
  const mes = useMemo(() => totais(lista), [lista]);
  // Na Família, quanto cada um pagou dos gastos da casa no mês. Só aparece
  // quando alguém pagou com o próprio dinheiro.
  const pagamentos = useMemo(() => {
    if (!autores) return null;
    const q = quemPagouQuanto(lista, autores);
    return q.linhas.some((p) => p.chave !== CONTAS_DA_FAMILIA) ? q : null;
  }, [lista, autores]);
  const mesAberto = `${periodo.ano}-${String(periodo.mes).padStart(2, "0")}`;
  const temFiltro =
    filtros.busca ||
    filtros.tipo !== "todos" ||
    filtros.categoria ||
    filtros.conta ||
    filtros.forma ||
    filtros.autor;

  const marcaveis = useMemo(() => selecionaveis(visiveis), [visiveis]);
  const selecionados = marcaveis.filter((l) => marcados.has(l.id));
  const todosMarcados =
    marcaveis.length > 0 && selecionados.length === marcaveis.length;
  const tipoLote = tipoDaSelecao(selecionados);
  // Gastos pagos com o dinheiro de outra pessoa: só ela exclui
  const travadosNoLote = autores
    ? selecionados.filter((l) => !podeMudarValor(l, autores)).length
    : 0;
  const categoriasLote = categoriasAtivas.filter((c) => c.tipo === tipoLote);

  const recarregar = () => setVersao((v) => v + 1);
  const mudarFiltro = (campos) => setFiltros((f) => ({ ...f, ...campos }));

  function irParaMes(ano, mes) {
    fechar();
    limparSelecao();
    setPeriodo({ ano, mes });
  }

  function limparSelecao() {
    setMarcados(new Set());
    setCategoriaLote("");
    setConfirmarLote(false);
    setErroLote("");
  }

  function marcar(id) {
    setConfirmarLote(false);
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function marcarTodos() {
    setConfirmarLote(false);
    setMarcados(
      todosMarcados ? new Set() : new Set(marcaveis.map((l) => l.id)),
    );
  }

  async function aplicarLote(acao) {
    const ids = selecionados.map((l) => l.id);
    setSalvando(true);
    setErroLote("");
    try {
      if (acao === "excluir") await excluirVariosLancamentos(ids);
      else
        await atualizarVariosLancamentos(ids, {
          categoria_id: Number(categoriaLote),
        });
      const n = ids.length;
      if (acao === "excluir")
        avisar(`${n} ${n === 1 ? "transação excluída" : "transações excluídas"}`, {
          acao: desfazer(() => restaurarDaLixeira(ids)),
        });
      else
        avisar(`Categoria trocada em ${n} ${n === 1 ? "transação" : "transações"}`);
      limparSelecao();
      fechar();
      recarregar();
    } catch (err) {
      console.error(err);
      setErroLote(mensagemDoErro(err, "concluir"));
    } finally {
      setSalvando(false);
    }
  }

  function exportar() {
    const mes = `${periodo.ano}-${String(periodo.mes).padStart(2, "0")}`;
    baixarArquivo(
      gerarCSV(visiveis, contas, { autores }),
      `transacoes-${mes}.csv`,
    );
  }

  function cabecalhoOrdenavel(campo, rotulo, className = "") {
    const ativo = ordem.campo === campo;
    const Icone = !ativo
      ? ChevronsUpDown
      : ordem.dir === "asc"
        ? ArrowUp
        : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => setOrdem((o) => proximaOrdem(o, campo))}
        className={`inline-flex items-center gap-1 transition hover:text-ardosia ${
          ativo ? "text-ardosia" : ""
        } ${className}`}
      >
        {rotulo}
        <Icone size={13} className={ativo ? "" : "opacity-40"} />
      </button>
    );
  }

  function fechar() {
    setAbertoId(null);
    setRascunho(null);
    setErro("");
    setConfirmarExclusao(false);
  }

  function alternar(l) {
    if (salvando) return;
    if (abertoId === l.id) return fechar();
    setAbertoId(l.id);
    setRascunho(
      ehEditavel(l) ? { ...paraRascunho(l), reflexo: reflexoTravado(l) } : null,
    );
    setErro("");
    setConfirmarExclusao(false);
  }

  const mudar = (campos) =>
    setRascunho((r) => ajustarRascunho(r, campos, contas));

  async function salvar(e) {
    e.preventDefault();
    const problema = validarRascunho(rascunho);
    if (problema) return setErro(problema);
    setSalvando(true);
    setErro("");
    try {
      await atualizarLancamento(abertoId, paraBanco(rascunho));
      avisar("Alterações salvas");
      fechar();
      recarregar();
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err));
    } finally {
      setSalvando(false);
    }
  }

  // Botão "Desfazer" do aviso: tira da lixeira o que acabou de ir para lá
  function desfazer(restaurar) {
    return {
      rotulo: "Desfazer",
      executar: async () => {
        await restaurar();
        avisar("Exclusão desfeita");
        recarregar();
      },
    };
  }

  async function excluir(l, inteira) {
    setSalvando(true);
    setErro("");
    try {
      if (inteira) await excluirCompraParcelada(l.compra_parcelada_id);
      else await excluirLancamento(l.id);
      avisar(inteira ? "Compra excluída" : "Transação excluída", {
        acao: desfazer(() =>
          inteira
            ? restaurarCompra(l.compra_parcelada_id)
            : restaurarDaLixeira([l.id]),
        ),
      });
      fechar();
      recarregar();
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err, "excluir"));
    } finally {
      setSalvando(false);
    }
  }

  const botaoTipo = (valor, rotulo) => (
    <button
      type="button"
      onClick={() => mudarFiltro({ tipo: valor })}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
        filtros.tipo === valor
          ? "bg-ardosia text-cartao"
          : "text-muda hover:bg-nevoa"
      }`}
    >
      {rotulo}
    </button>
  );

  const alternador = (ativo, cor) =>
    `flex-1 rounded-md py-1.5 text-sm font-semibold transition ${
      ativo ? `${cor} text-cartao` : "text-muda hover:bg-nevoa"
    }`;

  function linha(l) {
    const aberto = abertoId === l.id;
    const marcado = marcados.has(l.id);
    const autor = autores ? autorDe(l, autores) : null;
    const dividido = divididoNaFamilia(l, divididos);
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => alternar(l)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            alternar(l);
          }
        }}
        aria-expanded={aberto}
        className={`${grade} w-full cursor-pointer border-b border-borda/30 py-3 text-left text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-celeste ${
          aberto
            ? "bg-celeste/20"
            : marcado
              ? "bg-celeste/10"
              : "hover:bg-superficie"
        }`}
      >
        <input
          type="checkbox"
          checked={marcado}
          disabled={!ehEditavel(l)}
          onChange={() => marcar(l.id)}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Selecionar ${l.descricao || "lançamento"}`}
          title={ehEditavel(l) ? "Selecionar" : motivoBloqueio(l)}
          className={CAIXA}
        />
        <span className="whitespace-nowrap text-sm tabular-nums text-muda">
          {diaMes(l.data)}
        </span>
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium text-grafite">
              {l.descricao || "—"}
            </span>
            {l.parcela && (
              <span className="shrink-0 rounded-md bg-celeste/30 px-1.5 py-0.5 text-xs font-semibold text-ardosia">
                {textoParcela(l)}
              </span>
            )}
            {deOutroMes(l) && (
              <span
                title={`Compra de ${diaMes(l.data)} que conta em ${nomeDoMes(l.mes)}, o mês em que a fatura vence`}
                className="shrink-0 rounded-md bg-latte px-1.5 py-0.5 text-xs font-semibold text-ardosia"
              >
                fatura de {nomeDoMes(l.mes, true)}
              </span>
            )}
            {dividido && (
              <span
                title={`Dividido com a Família: ${comQuemVe(dividido)} ${dividido.com_quem.length > 1 ? "veem" : "vê"} o valor, a data e a categoria, sem a descrição`}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-celeste/30 px-1.5 py-0.5 text-xs font-semibold text-ardosia"
              >
                <Users size={12} aria-hidden />
                dividido
              </span>
            )}
          </span>
          <span className="block truncate text-xs text-muda xl:hidden">
            {nomeCategoria(l)}
            <span className="lg:hidden">
              {" "}
              · {nomeDaConta(l, contas, autores)}
            </span>
            {autor && <span className="lg:hidden"> · por {autor.frase}</span>}
          </span>
        </span>
        {autor && (
          <span className="hidden truncate text-muda lg:block">
            {autor.rotulo}
          </span>
        )}
        <span className="hidden truncate text-muda xl:block">
          {nomeCategoria(l)}
        </span>
        <span className="hidden truncate text-muda lg:block">
          {nomeDaConta(l, contas, autores)}
        </span>
        <span
          className={`whitespace-nowrap text-right font-semibold ${corDoValor(l)}`}
        >
          {valorComSinal(l, brl)}
        </span>
        <ChevronDown
          size={18}
          className={`ml-auto text-muda transition-transform ${
            aberto ? "rotate-180" : ""
          }`}
        />
      </div>
    );
  }

  function detalheBloqueado(l) {
    return (
      <div className="flex flex-col gap-3">
        <div
          className={`grid grid-cols-2 gap-3 text-sm ${autores ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}
        >
          <Campo label="Data">{l.data.split("-").reverse().join("/")}</Campo>
          {autores && (
            <Campo label="Lançado por">{autorDe(l, autores).rotulo}</Campo>
          )}
          <Campo label="Conta">{nomeDaConta(l, contas, autores)}</Campo>
          <Campo label="Forma">{FORMAS[l.forma_pagamento]}</Campo>
          <Campo label="Valor">{brl(l.valor)}</Campo>
        </div>
        <p className="flex items-center gap-2 text-sm text-muda">
          <Lock size={14} /> {motivoBloqueio(l)}
        </p>
      </div>
    );
  }

  // Texto de quem pode mudar um gasto da casa pago com o dinheiro de alguém
  function avisoDinheiroProprio(l, pagador) {
    if (!pagador) return "Pago com o dinheiro de quem lançou.";
    if (pagador.eu)
      return "Pago com o seu dinheiro. Para trocar a conta ou o cartão, abra este gasto no seu espaço pessoal.";
    if (pagador.membro) {
      const nome = autores.get(l.pago_por).nome;
      return `Pago com o dinheiro de ${nome}: só ${nome} muda o valor e a data, ou exclui este gasto. A descrição e a categoria você pode mudar.`;
    }
    return pagador.chave === AUTOR_SAIU
      ? "Pago com o dinheiro de quem saiu da Família. Como essa pessoa não está mais aqui, quem ficou pode mudar o valor e a data, ou excluir o gasto."
      : "Pago com o dinheiro de uma conta apagada. Quem ficou pode mudar o valor e a data, ou excluir o gasto.";
  }

  function detalheEdicao(l) {
    const r = rascunho;
    const parcela = !!l.compra_parcelada_id;
    const credito = r.forma_pagamento === "credito";
    // Gasto da casa pago com o dinheiro de alguém: valor, data e exclusão
    // ficam com quem pagou; a conta e a forma, com o espaço pessoal dele.
    // Reflexo (a saída pessoal desse gasto): só a conta e a forma mudam.
    const pagador = r.dinheiroProprio && autores ? quemPagou(l, autores) : null;
    const travaValor = r.reflexo || !podeMudarValor(l, autores);
    const podeExcluir = !travaValor;
    const fixo = (texto) => (
      <span className="flex h-10 items-center text-sm">{texto}</span>
    );
    const opcoesCategoria = categoriasAtivas.filter((c) => c.tipo === r.tipo);
    const categoriaSumiu =
      r.categoria_id &&
      !opcoesCategoria.some((c) => String(c.id) === r.categoria_id);
    const opcoesConta = credito
      ? contas.cartoes.filter((c) => c.ativo || String(c.id) === r.cartao_id)
      : contas.carteiras.filter(
          (c) => c.ativa || String(c.id) === r.carteira_id,
        );

    return (
      <form
        onSubmit={salvar}
        onKeyDown={(e) => e.key === "Escape" && fechar()}
        className="flex flex-col gap-4"
      >
        {autores && (
          <p className="text-sm text-muda">
            Lançado por {autorDe(l, autores).frase}.
          </p>
        )}
        {r.dinheiroProprio && (
          <p className="flex items-start gap-2 text-sm text-muda">
            <Lock size={14} className="mt-0.5 shrink-0" />
            {avisoDinheiroProprio(l, pagador)}
          </p>
        )}
        {r.reflexo && (
          <p className="flex items-start gap-2 text-sm text-muda">
            <Lock size={14} className="mt-0.5 shrink-0" />
            Gasto da casa, lançado na Família. O valor, a data e a descrição
            mudam por lá, e é lá que ele é excluído. Aqui você troca só a conta
            ou o cartão de onde saiu o dinheiro.
          </p>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Campo label="Descrição" className="sm:col-span-2">
            <input
              autoFocus={!r.reflexo}
              disabled={r.reflexo}
              value={r.descricao}
              onChange={(e) => mudar({ descricao: e.target.value })}
              className={CAMPO_EDICAO}
            />
          </Campo>
          <Campo label="Data">
            <input
              type="date"
              disabled={travaValor}
              value={r.data}
              onChange={(e) => mudar({ data: e.target.value })}
              className={CAMPO_EDICAO}
            />
          </Campo>
          <Campo label={parcela ? "Valor da parcela (R$)" : "Valor (R$)"}>
            <input
              inputMode="decimal"
              disabled={travaValor}
              value={r.valor}
              onChange={(e) => mudar({ valor: e.target.value })}
              className={`${CAMPO_EDICAO} text-right`}
            />
          </Campo>

          <Campo label="Tipo">
            {parcela ? (
              fixo(`Saída · parcela ${textoParcela(l)}`)
            ) : r.dinheiroProprio || r.reflexo ? (
              fixo("Saída")
            ) : naFamilia && l.tipo !== "entrada" ? (
              fixo(TIPOS[l.tipo] ?? "Saída")
            ) : (
              <div className="flex h-10 gap-1 rounded-lg bg-cartao p-1 ring-1 ring-borda">
                <button
                  type="button"
                  onClick={() => mudar({ tipo: "entrada" })}
                  className={alternador(r.tipo === "entrada", "bg-entrada")}
                >
                  Entrada
                </button>
                <button
                  type="button"
                  onClick={() => mudar({ tipo: "saida" })}
                  className={alternador(r.tipo === "saida", "bg-saida")}
                >
                  Saída
                </button>
              </div>
            )}
          </Campo>
          <Campo label="Categoria">
            {r.reflexo ? (
              fixo("Gasto da casa")
            ) : (
              <select
                value={r.categoria_id}
                onChange={(e) => mudar({ categoria_id: e.target.value })}
                className={CAMPO_EDICAO}
              >
                <option value="" disabled>
                  Selecione
                </option>
                {categoriaSumiu && (
                  <option value={r.categoria_id}>
                    {l.categorias?.nome ?? "Categoria"} (desativada)
                  </option>
                )}
                {opcoesCategoria.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo label="Forma de pagamento">
            {parcela || r.dinheiroProprio ? (
              fixo(FORMAS[r.forma_pagamento])
            ) : (
              <select
                value={r.forma_pagamento}
                onChange={(e) => mudar({ forma_pagamento: e.target.value })}
                className={CAMPO_EDICAO}
              >
                {formasDoTipo(r.tipo).map((f) => (
                  <option key={f} value={f}>
                    {FORMAS[f]}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo
            label={
              r.dinheiroProprio ? "Pago com" : credito ? "Cartão" : "Carteira"
            }
          >
            {r.dinheiroProprio ? (
              fixo(pagador?.rotulo ?? "Dinheiro de quem pagou")
            ) : (
              <select
                value={credito ? r.cartao_id : r.carteira_id}
                onChange={(e) =>
                  mudar(
                    credito
                      ? { cartao_id: e.target.value }
                      : { carteira_id: e.target.value },
                  )
                }
                className={CAMPO_EDICAO}
              >
                {opcoesConta.length === 0 && (
                  <option value="">
                    {credito ? "Nenhum cartão" : "Nenhuma carteira"}
                  </option>
                )}
                {opcoesConta.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            )}
          </Campo>
        </div>

        {erro && <p className="text-sm text-erro">{erro}</p>}

        {confirmarExclusao ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm">
            <span className="mr-2 font-medium text-erro">
              {parcela
                ? "Excluir só esta parcela ou a compra inteira?"
                : "Excluir este lançamento? Ele fica 30 dias na Lixeira."}
            </span>
            <button
              type="button"
              onClick={() => excluir(l, false)}
              disabled={salvando}
              className="rounded-md bg-erro px-3 py-1 font-semibold text-cartao hover:bg-erro/90 disabled:opacity-50"
            >
              {parcela ? "Só esta parcela" : "Excluir"}
            </button>
            {parcela && (
              <button
                type="button"
                onClick={() => excluir(l, true)}
                disabled={salvando}
                className="rounded-md bg-erro px-3 py-1 font-semibold text-cartao hover:bg-erro/90 disabled:opacity-50"
              >
                Compra inteira
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirmarExclusao(false)}
              className="rounded-md px-3 py-1 font-semibold text-grafite hover:bg-cartao/60"
            >
              Voltar
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {podeExcluir && (
              <button
                type="button"
                onClick={() => setConfirmarExclusao(true)}
                disabled={salvando}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-erro transition hover:bg-erro-fundo disabled:opacity-50"
              >
                <Trash2 size={16} /> Excluir
              </button>
            )}
            <div className="ml-auto flex gap-2">
              <Button
                type="button"
                variante="secundario"
                className="!w-auto"
                onClick={fechar}
              >
                Cancelar
              </Button>
              <Button type="submit" carregando={salvando} className="!w-auto">
                Salvar alterações
              </Button>
            </div>
          </div>
        )}
      </form>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho
        titulo="Transações"
        session={session}
        rotuloAcao="Nova transação"
        Modal={ModalTransacao}
        onSalvo={recarregar}
      >
        <SeletorMes
          ano={periodo.ano}
          mes={periodo.mes}
          min={limites.min}
          max={limites.max}
          onChange={irParaMes}
        />
      </Cabecalho>

      {/* data-tour: elementos que o tutorial destaca (utils/tutoriais.js) */}
      <dl
        data-tour="totais"
        className={`grid gap-x-6 gap-y-4 ${
          naFamilia
            ? "grid-cols-1 sm:grid-cols-2 lg:max-w-3xl"
            : "grid-cols-2 sm:grid-cols-3"
        }`}
      >
        {!naFamilia && (
          <div className="min-w-0">
            <dt className="text-sm text-muda">
              Entradas{temFiltro ? " filtradas" : ""}
            </dt>
            <dd className="mt-0.5 text-xl font-semibold tabular-nums text-entrada">
              {esperando ? <Esqueleto className="h-7 w-28" /> : brl(t.entradas)}
            </dd>
          </div>
        )}
        <div className="min-w-0">
          <dt className="text-sm text-muda">
            Saídas{temFiltro ? " filtradas" : ""}
          </dt>
          <dd className="mt-0.5 text-xl font-semibold tabular-nums text-saida">
            {esperando ? <Esqueleto className="h-7 w-28" /> : brl(t.gastos)}
          </dd>
          {!esperando && t.aportes > 0 && (
            <dd className="text-sm text-muda">
              Mais {brl(t.aportes)} investidos, que não são gasto
            </dd>
          )}
        </div>
        {!naFamilia && (
          <div className="min-w-0">
            <dt className="text-sm text-muda">Sobra do mês</dt>
            <dd
              className={`mt-0.5 text-xl font-semibold tabular-nums ${
                mes.antes < 0 ? "text-saida" : "text-entrada"
              }`}
            >
              {esperando ? <Esqueleto className="h-7 w-28" /> : brl(mes.antes)}
            </dd>
            {!esperando && mes.aportes > 0 && (
              <dd className="text-sm text-muda">
                Depois dos aportes:{" "}
                <span
                  className={`font-semibold tabular-nums ${
                    mes.depois < 0 ? "text-saida" : "text-grafite"
                  }`}
                >
                  {brl(mes.depois)}
                </span>
              </dd>
            )}
          </div>
        )}
        {/* Família: quanto cada um pagou dos gastos da casa no mês, sem
            filtro (utils/divisao.js). O saldo e o acerto vêm depois. */}
        {pagamentos && !esperando && (
          <div className="min-w-0">
            <dt className="text-sm text-muda">Quem pagou os gastos da casa</dt>
            {pagamentos.linhas.map((p) => (
              <dd
                key={p.chave}
                className="mt-0.5 flex items-baseline justify-between gap-3 text-sm"
              >
                <span className={`truncate ${p.eu ? "font-semibold" : ""}`}>
                  {p.rotulo}
                </span>
                <span className="font-semibold tabular-nums text-grafite">
                  {brl(p.valor)}
                </span>
              </dd>
            ))}
          </div>
        )}
      </dl>

      <section className="flex min-w-0 flex-col rounded-2xl bg-cartao p-4 md:p-6">
        <div data-tour="busca" className="mb-3 flex gap-3">
          <label className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muda"
            />
            <input
              value={filtros.busca}
              onChange={(e) => mudarFiltro({ busca: e.target.value })}
              placeholder={
                autores
                  ? "Buscar por descrição, categoria, conta ou pessoa"
                  : "Buscar por descrição, categoria ou conta"
              }
              className={`${CAMPO} w-full pl-10`}
            />
          </label>
          <Button
            type="button"
            variante="fantasma"
            onClick={() => setExportando(true)}
            icon={<Download size={16} />}
            title="Baixar esta tabela, todos os lançamentos ou todos os seus dados"
            aria-label="Exportar"
            className="!w-auto shrink-0 ring-1 ring-borda"
          >
            <span className="hidden sm:inline">Exportar</span>
          </Button>
          <Button
            type="button"
            variante="fantasma"
            onClick={() => setVendoLixeira(true)}
            icon={<Trash2 size={16} />}
            title="O que foi excluído fica 30 dias na Lixeira e pode voltar"
            aria-label="Lixeira"
            className="!w-auto shrink-0 ring-1 ring-borda"
          >
            <span className="hidden sm:inline">Lixeira</span>
          </Button>
        </div>

        {/* Filtros */}
        <div
          data-tour="filtros"
          className="mb-4 flex flex-wrap items-center gap-3"
        >
          <div className="flex gap-1 rounded-xl bg-superficie p-1">
            {botaoTipo("todos", "Todas")}
            {!naFamilia && botaoTipo("entrada", "Entradas")}
            {botaoTipo("saida", "Saídas")}
          </div>

          <select
            value={filtros.categoria}
            onChange={(e) => mudarFiltro({ categoria: e.target.value })}
            className={`${CAMPO} min-w-0 flex-1 sm:max-w-52 lg:min-w-44`}
          >
            <option value="">Todas as categorias</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>

          <select
            value={filtros.conta}
            onChange={(e) => mudarFiltro({ conta: e.target.value })}
            className={`${CAMPO} min-w-0 flex-1 sm:max-w-52 lg:min-w-44`}
          >
            <option value="">Todas as contas</option>
            {contasMes.map((c) => (
              <option key={c.chave} value={c.chave}>
                {c.nome}
              </option>
            ))}
          </select>

          <select
            value={filtros.forma}
            onChange={(e) => mudarFiltro({ forma: e.target.value })}
            className={`${CAMPO} min-w-0 flex-1 sm:max-w-44 lg:min-w-44`}
          >
            <option value="">Todas as formas</option>
            {formasMes.map((f) => (
              <option key={f} value={f}>
                {FORMAS[f]}
              </option>
            ))}
          </select>

          {autores && (
            <select
              value={filtros.autor}
              onChange={(e) => mudarFiltro({ autor: e.target.value })}
              aria-label="Lançado por"
              className={`${CAMPO} min-w-0 flex-1 sm:max-w-44 lg:min-w-44`}
            >
              <option value="">Todas as pessoas</option>
              {autoresMes.map((a) => (
                <option key={a.chave} value={a.chave}>
                  {a.rotulo}
                </option>
              ))}
            </select>
          )}

          {temFiltro && (
            <button
              type="button"
              onClick={() => setFiltros(FILTROS_VAZIOS)}
              className="text-sm font-semibold text-ardosia hover:underline"
            >
              Limpar filtros
            </button>
          )}
        </div>
        {selecionados.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-ardosia px-4 py-3 text-sm text-cartao">
            <span className="font-semibold">
              {selecionados.length}{" "}
              {selecionados.length === 1 ? "selecionado" : "selecionados"}
            </span>

            {confirmarLote ? (
              <>
                <span>
                  Excluir {selecionados.length}{" "}
                  {selecionados.length === 1 ? "lançamento" : "lançamentos"}?
                  {selecionados.length === 1 ? " Ele fica" : " Eles ficam"} 30
                  dias na Lixeira.
                </span>
                <button
                  type="button"
                  onClick={() => aplicarLote("excluir")}
                  disabled={salvando}
                  className="rounded-md bg-erro px-3 py-1.5 font-semibold hover:bg-erro/90 disabled:opacity-50"
                >
                  {salvando ? "Aguarde…" : "Excluir"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmarLote(false)}
                  className="rounded-md px-3 py-1.5 font-semibold hover:bg-cartao/10"
                >
                  Voltar
                </button>
              </>
            ) : (
              <>
                {tipoLote ? (
                  <div className="flex items-center gap-2">
                    <select
                      value={categoriaLote}
                      onChange={(e) => setCategoriaLote(e.target.value)}
                      className="h-9 rounded-md border-0 bg-cartao px-2 text-sm text-grafite focus:outline-none focus:ring-2 focus:ring-celeste"
                    >
                      <option value="">Mudar categoria para…</option>
                      {categoriasLote.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => aplicarLote("categoria")}
                      disabled={!categoriaLote || salvando}
                      className="rounded-md bg-cartao px-3 py-1.5 font-semibold text-ardosia hover:bg-celeste disabled:opacity-50"
                    >
                      Trocar categoria
                    </button>
                  </div>
                ) : (
                  <span className="text-cartao/80">
                    Para mudar a categoria, selecione só entradas ou só saídas
                  </span>
                )}
                {travadosNoLote > 0 ? (
                  <span className="text-cartao/80">
                    Para excluir, tire da seleção{" "}
                    {travadosNoLote === 1
                      ? "o gasto pago com o dinheiro de outra pessoa (só quem pagou exclui)"
                      : `os ${travadosNoLote} gastos pagos com o dinheiro de outras pessoas (só quem pagou exclui)`}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmarLote(true)}
                    className="flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold hover:bg-cartao/10"
                  >
                    <Trash2 size={15} /> Excluir
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={limparSelecao}
              aria-label="Limpar seleção"
              title="Limpar seleção"
              className="ml-auto rounded-md p-1.5 hover:bg-cartao/10"
            >
              <X size={16} />
            </button>
            {erroLote && (
              <p className="w-full text-sm text-erro-fundo">{erroLote}</p>
            )}
          </div>
        )}

        <div data-tour="lista">
          {esperando ? (
            <div className="flex flex-col gap-2 py-2" aria-label="Carregando">
              {Array.from({ length: 6 }, (_, i) => (
                <Esqueleto key={i} className="block h-9 w-full" />
              ))}
            </div>
          ) : visiveis.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl bg-superficie px-6 text-center text-sm text-muda">
              {temFiltro ? (
                <>
                  Nenhum lançamento de {nomeDoMes(mesAberto)} combina com esses
                  filtros.
                  <button
                    type="button"
                    onClick={() => setFiltros(FILTROS_VAZIOS)}
                    className="font-semibold text-ardosia underline underline-offset-2"
                  >
                    Limpar filtros
                  </button>
                </>
              ) : (
                `Nenhum lançamento em ${nomeDoMes(mesAberto)}. Registre o primeiro em “Nova transação”.`
              )}
            </div>
          ) : (
            <>
              <div
                className={`overflow-hidden rounded-xl border border-borda/50 md:max-h-[calc(100vh-24rem)] md:min-h-64 md:overflow-y-auto ${
                  carregando ? "opacity-60" : ""
                }`}
              >
                <div
                  className={`${grade} sticky top-0 z-10 border-b border-borda/50 bg-superficie py-3 text-sm font-semibold text-grafite`}
                >
                  <input
                    type="checkbox"
                    checked={todosMarcados}
                    ref={(el) => {
                      if (el)
                        el.indeterminate =
                          selecionados.length > 0 && !todosMarcados;
                    }}
                    onChange={marcarTodos}
                    disabled={marcaveis.length === 0}
                    aria-label="Selecionar todos"
                    className={CAIXA}
                  />
                  {cabecalhoOrdenavel("data", "Data")}
                  {cabecalhoOrdenavel("descricao", "Descrição")}
                  {autores && (
                    <span className="hidden lg:block">Lançado por</span>
                  )}
                  <span className="hidden xl:block">Categoria</span>
                  <span className="hidden lg:block">Conta</span>
                  {cabecalhoOrdenavel("valor", "Valor", "justify-self-end")}
                  <span />
                </div>

                {visiveis.map((l) => (
                  <div key={l.id}>
                    {linha(l)}
                    {abertoId === l.id && (
                      <div className="border-b border-borda/50 bg-celeste/10 px-3 pb-4 pt-3">
                        {rascunho ? detalheEdicao(l) : detalheBloqueado(l)}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <p className="mt-3 text-sm text-muda">
                {visiveis.length}{" "}
                {visiveis.length === 1 ? "lançamento" : "lançamentos"}
                {temFiltro && ` de ${lista.length}`}
              </p>
            </>
          )}
          {!esperando && seguintes && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-superficie px-4 py-3 text-sm text-grafite">
              <CalendarClock size={16} className="shrink-0 text-muda" />
              <p className="min-w-0 flex-1">
                {seguintes.quantidade === 1
                  ? "1 compra no crédito deste mês"
                  : `${seguintes.quantidade} compras no crédito deste mês`}{" "}
                ({brl(seguintes.total)}){" "}
                {seguintes.variosMeses
                  ? "contam nos meses em que as faturas vencem."
                  : `${seguintes.quantidade === 1 ? "conta" : "contam"} em ${nomeDoMes(seguintes.mes)}, quando a fatura vence.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  const [ano, mes] = seguintes.mes.split("-").map(Number);
                  irParaMes(ano, mes);
                }}
                className="shrink-0 rounded text-sm font-semibold text-secundaria hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
              >
                Ver {nomeDoMes(seguintes.mes)}
              </button>
            </div>
          )}
        </div>
      </section>

      <JanelaExportar
        aberto={exportando}
        onFechar={() => setExportando(false)}
        onTabela={exportar}
        linhasNaTabela={visiveis.length}
      />

      <JanelaLixeira
        aberto={vendoLixeira}
        onFechar={() => setVendoLixeira(false)}
        autores={autores}
        onRestaurado={recarregar}
      />

      <TutorialDaPagina
        nome="transacoes"
        session={session}
        pronto={!esperando}
      />
    </div>
  );
};

// Com a Família em uso, a página é a janela dos gastos que cada pessoa
// divide (components/TransacoesDaFamilia.jsx)
export default function TransactionsPage(props) {
  const espacos = useOutletContext();
  return espacos?.naFamilia ? (
    <TransacoesDaFamilia {...props} familia={espacos.familia} />
  ) : (
    <Transactions {...props} />
  );
}
