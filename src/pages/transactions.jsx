import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  ChevronDown,
  Lock,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
  Download,
  Upload,
  X,
  CalendarClock,
  Users,
} from "lucide-react";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import Esqueleto from "../components/Esqueleto";
import FaixaDeErro from "../components/FaixaDeErro";
import SeletorMes from "../components/selectMonth";
import ModalTransacao from "../components/ModalTransacao";
import JanelaExportar from "../components/JanelaExportar";
import JanelaImportar from "../components/JanelaImportar";
import JanelaLixeira from "../components/JanelaLixeira";
import { Capim } from "../components/Gravuras";
import Button from "../components/button";
import TransacoesDaFamilia from "../components/TransacoesDaFamilia";
import { porEspaco } from "../components/porEspaco";
import useLeitura from "../hooks/useLeitura";
import useMoeda from "../hooks/useMoeda";
import { leituraFixa } from "../services/cache";
import { buscarCompartilhamentos } from "../services/categoriasDivididas";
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
import { divididoNaFamilia } from "../utils/compartilhamentos";
import { dataBR, diaMes, nomeDoMes, periodoDoMes } from "../utils/datas";
import { sobraDoMes } from "../utils/metricas";
import { paraFaturasSeguintes } from "../utils/competencia";
import {
  FORMAS,
  TIPOS,
  nomeDaConta,
  sinal,
  textoParcela,
} from "../utils/lancamentos";
import {
  ehEditavel,
  motivoBloqueio,
  rotuloDoDia,
  totaisPorDia,
  categoriasDoMes,
  filtrar,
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
} from "../utils/transacoes";
import {
  SEM_DADOS,
  deOutroMes,
  porQueContaNesteMes,
} from "../utils/transacoesDoMes";
import { DIAS_NA_LIXEIRA } from "../utils/lixeira";
import { nomesDosMembros } from "../utils/membros";
import { juntarNomes, nomeDaSessao, plural } from "../utils/texto";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";
import { avisarComDesfazer } from "../utils/desfazer";

// Filtros: o campo padrão, em texto menor e sem largura fixa
const CAMPO = "campo w-auto text-sm";

// Campos do lançamento aberto
const CAMPO_EDICAO = "campo campo-pequeno bg-cartao";

// Colunas: seleção | data | descrição | categoria (xl) | conta (lg) | valor | seta
const GRADE =
  "grid items-center gap-x-3 px-3 grid-cols-[1rem_2.75rem_minmax(0,1fr)_auto_1.25rem] lg:grid-cols-[1rem_2.75rem_minmax(0,1fr)_10rem_8rem_1.25rem] xl:grid-cols-[1rem_2.75rem_minmax(0,1fr)_10rem_10rem_8rem_1.25rem]";
// Agrupada por dia, o subtítulo do dia substitui a coluna da data
const GRADE_POR_DIA =
  "grid items-center gap-x-3 px-3 grid-cols-[1rem_minmax(0,1fr)_auto_1.25rem] lg:grid-cols-[1rem_minmax(0,1fr)_10rem_8rem_1.25rem] xl:grid-cols-[1rem_minmax(0,1fr)_10rem_10rem_8rem_1.25rem]";

const CAIXA = "size-4 cursor-pointer accent-ardosia disabled:cursor-default";

const FILTROS_VAZIOS = {
  busca: "",
  tipo: "todos",
  categoria: "",
  conta: "",
  forma: "",
};

const ORDEM_INICIAL = { campo: "data", dir: "desc" };

// Como num caderno de contas (gravura, dez/2026): só a entrada ganha cor;
// a saída fica na cor do texto, com o "−" na frente
const corDoValor = (l) =>
  sinal(l) > 0 ? "text-entrada" : sinal(l) < 0 ? "text-grafite" : "text-muda";

// brl: de useMoeda (esconde o valor com o olho fechado)
const valorComSinal = (l, brl) =>
  `${sinal(l) > 0 ? "+ " : sinal(l) < 0 ? "− " : ""}${brl(l.valor)}`;

// Lançamentos que não têm categoria: no lugar dela, o que eles são
const TIPOS_SEM_CATEGORIA = ["pagamento_fatura", "transferencia"];

const nomeCategoria = (l) =>
  l.categorias?.nome ??
  (TIPOS_SEM_CATEGORIA.includes(l.tipo) ? TIPOS[l.tipo] : "—");

const SEM_LIMITES = {};
const SEM_CONTAS = { carteiras: [], cartoes: [] };
const NENHUMA = [];
// Sem Família, no lugar da leitura das categorias divididas
const SEM_LEITURA = leituraFixa(null);

// Subtítulo de cada dia na lista: "Quinta, 3 de dezembro · saiu R$ 182,40"
function SubtituloDoDia({ dia, totais, brl }) {
  const partes = [
    totais.entrou > 0 && `entrou ${brl(totais.entrou)}`,
    totais.saiu > 0 && `saiu ${brl(totais.saiu)}`,
  ].filter(Boolean);
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 border-b border-borda/55 px-3 pb-1.5 pt-4 text-sm italic text-muda">
      <span className="font-titulo text-[0.95rem] font-medium not-italic text-ardosia">
        {rotuloDoDia(dia)}
      </span>
      {partes.join(" · ")}
    </div>
  );
}

// Rótulo e valor no lançamento aberto: menor que o Campo dos formulários
// (components/Campo.jsx), para caber na linha da tabela
function CampoDaLinha({ label, children, className = "" }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="text-xs font-medium text-muda">{label}</span>
      {children}
    </div>
  );
}

const Transactions = ({ session, familia }) => {
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl } = useMoeda();
  const [versao, setVersao] = useState(0);
  // Esta é a página do espaço pessoal (a da Família é
  // components/TransacoesDaFamilia.jsx). Com Família: o que você divide com
  // ela; os lançamentos dessas categorias ganham a marca "dividido".
  const familiaId = familia?.id ?? null;
  const { dados: compartilhamentos } = useLeitura(
    familiaId ? buscarCompartilhamentos : SEM_LEITURA,
    [familiaId ?? ""],
    { versao },
  );
  const divididos = useMemo(
    () =>
      compartilhamentos
        ? new Map(compartilhamentos.map((c) => [c.categoria_id, c]))
        : null,
    [compartilhamentos],
  );
  const membrosDaFamilia = familia?.membros ?? null;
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
  const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
  const mesAberto = inicio.slice(0, 7);
  // Voltando à página, o que já está no cache aparece na hora, sem
  // esqueleto; as leituras atualizam se estiver velho (services/cache.js).
  // lista: o que conta no mês (a compra no crédito pelo mês em que a fatura
  // vence); porData: o que tem data no mês (utils/transacoesDoMes.js)
  const doMes = useLeitura(buscarTransacoes, [inicio, fim], {
    versao,
    vazio: SEM_DADOS,
  });
  const { dados, esperando } = doMes;
  const lista = dados.lista;
  const { dados: limites } = useLeitura(buscarLimitesDeData, [], {
    versao,
    vazio: SEM_LIMITES,
  });
  const { dados: contas } = useLeitura(buscarContas, [], {
    versao,
    vazio: SEM_CONTAS,
  });
  const { dados: categoriasAtivas } = useLeitura(buscarCategoriasAtivas, [], {
    versao,
    vazio: NENHUMA,
  });
  // Depois de salvar, a lista fica apagada até a releitura do mês chegar.
  // Toda releitura vem de uma gravação que tirou o mês do cache, então
  // chega outro objeto (ou um erro).
  const [relendo, setRelendo] = useState(null); // o mês na tela ao pedir
  if (relendo && (relendo.dados !== dados || relendo.erro !== doMes.erro))
    setRelendo(null);
  const carregando = relendo !== null;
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
  const [importando, setImportando] = useState(false);
  const [vendoLixeira, setVendoLixeira] = useState(false);

  const categorias = useMemo(() => categoriasDoMes(lista), [lista]);
  const contasMes = useMemo(() => contasDoMes(lista, contas), [lista, contas]);
  const formasMes = useMemo(() => formasDoMes(lista), [lista]);
  const visiveis = useMemo(
    () => ordenar(filtrar(lista, filtros, contas), ordem),
    [lista, filtros, contas, ordem],
  );
  // Ordenada por data, a lista ganha um subtítulo por dia com o total do
  // dia; por valor ou descrição, os dias somem
  const porDia = useMemo(
    () => (ordem.campo === "data" ? totaisPorDia(visiveis) : null),
    [ordem.campo, visiveis],
  );

  const t = useMemo(() => sobraDoMes(visiveis), [visiveis]);
  // Compras no crédito deste mês que contam num mês seguinte
  const seguintes = useMemo(
    () =>
      paraFaturasSeguintes(
        dados.porData,
        periodoDoMes(periodo.ano, periodo.mes).fim,
      ),
    [dados.porData, periodo],
  );
  const mes = useMemo(() => sobraDoMes(lista), [lista]);
  const temFiltro =
    filtros.busca ||
    filtros.tipo !== "todos" ||
    filtros.categoria ||
    filtros.conta ||
    filtros.forma;

  const marcaveis = useMemo(() => selecionaveis(visiveis), [visiveis]);
  const selecionados = marcaveis.filter((l) => marcados.has(l.id));
  const todosMarcados =
    marcaveis.length > 0 && selecionados.length === marcaveis.length;
  const tipoLote = tipoDaSelecao(selecionados);
  const categoriasLote = categoriasAtivas.filter((c) => c.tipo === tipoLote);

  // O mês na tela agora: o "Desfazer" do aviso chama um recarregar de um
  // desenho antigo, que não pode guardar os dados daquele desenho
  const naTela = useRef(null);
  useEffect(() => {
    naTela.current = { dados, erro: doMes.erro };
  });
  const recarregar = () => {
    setRelendo(naTela.current ?? { dados, erro: doMes.erro });
    setVersao((v) => v + 1);
  };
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
        avisarComDesfazer(
          plural(n, "transação excluída", "transações excluídas"),
          () => restaurarDaLixeira(ids),
          recarregar,
        );
      else
        avisar(`Categoria trocada em ${plural(n, "transação", "transações")}`);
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
    setRascunho(ehEditavel(l) ? paraRascunho(l) : null);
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

  async function excluir(l, inteira) {
    setSalvando(true);
    setErro("");
    try {
      if (inteira) await excluirCompraParcelada(l.compra_parcelada_id);
      else await excluirLancamento(l.id);
      avisarComDesfazer(
        inteira ? "Compra excluída" : "Transação excluída",
        () =>
          inteira
            ? restaurarCompra(l.compra_parcelada_id)
            : restaurarDaLixeira([l.id]),
        recarregar,
      );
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
      aria-pressed={filtros.tipo === valor}
      className={`px-3.5 py-2 text-sm transition [&+&]:border-l [&+&]:border-borda ${
        filtros.tipo === valor
          ? "bg-ardosia font-semibold text-cartao"
          : "text-grafite hover:bg-superficie"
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
        className={`${porDia ? GRADE_POR_DIA : GRADE} w-full cursor-pointer border-b border-borda/30 py-3 text-left text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-celeste ${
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
        {!porDia && (
          <span className="whitespace-nowrap text-sm tabular-nums text-muda">
            {diaMes(l.data)}
          </span>
        )}
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium text-grafite">
              {l.descricao || "—"}
            </span>
            {l.parcela && (
              <span className="shrink-0 text-xs text-muda">
                · {textoParcela(l)}
              </span>
            )}
            {deOutroMes(l) && (
              <span
                title={porQueContaNesteMes(l)}
                className="shrink-0 rounded-full border border-borda/75 px-2 py-px text-xs text-muda"
              >
                fatura de {nomeDoMes(l.mes, true)}
              </span>
            )}
            {dividido && (
              <span
                title={`Dividido com a Família: ${comQuemVe(dividido)} ${dividido.com_quem.length > 1 ? "veem" : "vê"} o valor, a data e a categoria, sem a descrição`}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-borda/75 px-2 py-px text-xs text-muda"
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
              · {nomeDaConta(l, contas)}
            </span>
          </span>
        </span>
        {/* Categoria como etiqueta só com contorno (gravura, dez/2026) */}
        <span className="hidden min-w-0 xl:block">
          {nomeCategoria(l) === "—" ? (
            <span className="text-muda">—</span>
          ) : (
            <span className="inline-block max-w-full truncate align-middle rounded-full border border-borda/75 px-2 py-px text-xs text-muda">
              {nomeCategoria(l)}
            </span>
          )}
        </span>
        <span className="hidden truncate text-muda lg:block">
          {nomeDaConta(l, contas)}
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
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <CampoDaLinha label="Data">{dataBR(l.data)}</CampoDaLinha>
          <CampoDaLinha label="Conta">{nomeDaConta(l, contas)}</CampoDaLinha>
          <CampoDaLinha label="Forma">{FORMAS[l.forma_pagamento]}</CampoDaLinha>
          <CampoDaLinha label="Valor">{brl(l.valor)}</CampoDaLinha>
        </div>
        <p className="flex items-center gap-2 text-sm text-muda">
          <Lock size={14} /> {motivoBloqueio(l)}
        </p>
      </div>
    );
  }

  function detalheEdicao(l) {
    const r = rascunho;
    const parcela = !!l.compra_parcelada_id;
    const credito = r.forma_pagamento === "credito";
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <CampoDaLinha label="Descrição" className="sm:col-span-2">
            <input
              autoFocus
              value={r.descricao}
              onChange={(e) => mudar({ descricao: e.target.value })}
              className={CAMPO_EDICAO}
            />
          </CampoDaLinha>
          <CampoDaLinha label="Data">
            <input
              type="date"
              value={r.data}
              onChange={(e) => mudar({ data: e.target.value })}
              className={CAMPO_EDICAO}
            />
          </CampoDaLinha>
          <CampoDaLinha label={parcela ? "Valor da parcela (R$)" : "Valor (R$)"}>
            <input
              inputMode="decimal"
              value={r.valor}
              onChange={(e) => mudar({ valor: e.target.value })}
              className={`${CAMPO_EDICAO} text-right`}
            />
          </CampoDaLinha>

          <CampoDaLinha label="Tipo">
            {parcela ? (
              fixo(`Saída · parcela ${textoParcela(l)}`)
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
          </CampoDaLinha>
          <CampoDaLinha label="Categoria">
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
          </CampoDaLinha>
          <CampoDaLinha label="Forma de pagamento">
            {parcela ? (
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
          </CampoDaLinha>
          <CampoDaLinha label={credito ? "Cartão" : "Carteira"}>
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
          </CampoDaLinha>
        </div>

        {erro && <p className="text-sm text-erro">{erro}</p>}

        {confirmarExclusao ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm">
            <span className="mr-2 font-medium text-erro">
              {parcela
                ? "Excluir só esta parcela ou a compra inteira?"
                : `Excluir este lançamento? Ele fica ${DIAS_NA_LIXEIRA} dias na Lixeira.`}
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
            <button
              type="button"
              onClick={() => setConfirmarExclusao(true)}
              disabled={salvando}
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-erro transition hover:bg-erro-fundo disabled:opacity-50"
            >
              <Trash2 size={16} /> Excluir
            </button>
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

      <FaixaDeErro>
        {doMes.erro && mensagemDoErro(doMes.erro, "carregar os dados do mês")}
      </FaixaDeErro>

      {/* data-tour: elementos que o tutorial destaca (utils/tutoriais.js) */}
      {/* Totais sem caixa, separados por um traço fino (gravura, dez/2026) */}
      <dl
        data-tour="totais"
        className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 sm:gap-x-0 sm:[&>div+div]:border-l sm:[&>div+div]:border-borda/45 sm:[&>div+div]:pl-6 sm:[&>div]:pr-6"
      >
        <div className="min-w-0">
          <dt className="text-sm text-muda">
            Entradas{temFiltro ? " filtradas" : ""}
          </dt>
          <dd className="mt-0.5 font-titulo text-2xl font-medium tabular-nums text-entrada">
            {esperando ? <Esqueleto className="h-7 w-28" /> : brl(t.entradas)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-muda">
            Saídas{temFiltro ? " filtradas" : ""}
          </dt>
          <dd className="mt-0.5 font-titulo text-2xl font-medium tabular-nums text-saida">
            {esperando ? <Esqueleto className="h-7 w-28" /> : brl(t.gastos)}
          </dd>
          {!esperando && t.aportes > 0 && (
            <dd className="text-sm italic text-muda">
              Mais{" "}
              <span className="font-semibold not-italic text-grafite">
                {brl(t.aportes)}
              </span>{" "}
              investidos, que não são gasto
            </dd>
          )}
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-muda">Sobra do mês</dt>
          <dd
            className={`mt-0.5 font-titulo text-2xl font-medium tabular-nums ${
              mes.antes < 0 ? "text-erro" : "text-entrada"
            }`}
          >
            {esperando ? <Esqueleto className="h-7 w-28" /> : brl(mes.antes)}
          </dd>
          {!esperando && mes.aportes > 0 && (
            <dd className="text-sm italic text-muda">
              Depois dos aportes:{" "}
              <span
                className={`font-semibold not-italic tabular-nums ${
                  mes.depois < 0 ? "text-erro" : "text-grafite"
                }`}
              >
                {brl(mes.depois)}
              </span>
            </dd>
          )}
        </div>
      </dl>

      <section className="flex min-w-0 flex-col rounded-xl border border-borda/60 bg-cartao p-4 md:px-7 md:py-6">
        <div data-tour="busca" className="mb-3 flex gap-3">
          <label className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muda"
            />
            <input
              value={filtros.busca}
              onChange={(e) => mudarFiltro({ busca: e.target.value })}
              placeholder="Buscar por descrição, categoria ou conta"
              className="campo pl-10 text-sm"
            />
          </label>
          <Button
            type="button"
            variante="fantasma"
            onClick={() => setImportando(true)}
            icon={<Upload size={16} />}
            title="Trazer os movimentos da conta pelo arquivo OFX ou CSV do banco"
            aria-label="Importar extrato"
            className="!w-auto shrink-0 ring-1 ring-borda"
          >
            <span className="hidden sm:inline">Importar extrato</span>
          </Button>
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
            title={`O que foi excluído fica ${DIAS_NA_LIXEIRA} dias na Lixeira e pode voltar`}
            aria-label="Lixeira"
            className="!w-auto shrink-0 ring-1 ring-borda"
          />
        </div>

        {/* Filtros */}
        <div
          data-tour="filtros"
          className="mb-4 flex flex-wrap items-center gap-3"
        >
          <div className="flex overflow-hidden rounded-lg border border-borda">
            {botaoTipo("todos", "Todas")}
            {botaoTipo("entrada", "Entradas")}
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
              {plural(selecionados.length, "selecionado", "selecionados")}
            </span>

            {confirmarLote ? (
              <>
                <span>
                  Excluir{" "}
                  {plural(selecionados.length, "lançamento", "lançamentos")}?
                  {selecionados.length === 1 ? " Ele fica" : " Eles ficam"}{" "}
                  {DIAS_NA_LIXEIRA} dias na Lixeira.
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
                <button
                  type="button"
                  onClick={() => setConfirmarLote(true)}
                  className="flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold hover:bg-cartao/10"
                >
                  <Trash2 size={15} /> Excluir
                </button>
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
            <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl bg-superficie px-6 py-6 text-center text-sm text-muda">
              {temFiltro ? (
                <>
                  <Capim className="h-14 w-14 text-ardosia/70" />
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
                  className={`${porDia ? GRADE_POR_DIA : GRADE} sticky top-0 z-10 border-b border-borda/50 bg-superficie py-3 text-sm font-semibold text-grafite`}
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
                  {porDia ? (
                    // Sem a coluna da data: a ordem por data fica aqui
                    <span className="flex items-center gap-3">
                      {cabecalhoOrdenavel("data", "Data")}
                      <span aria-hidden="true" className="text-borda">
                        ·
                      </span>
                      {cabecalhoOrdenavel("descricao", "Descrição")}
                    </span>
                  ) : (
                    <>
                      {cabecalhoOrdenavel("data", "Data")}
                      {cabecalhoOrdenavel("descricao", "Descrição")}
                    </>
                  )}
                  <span className="hidden xl:block">Categoria</span>
                  <span className="hidden lg:block">Conta</span>
                  {cabecalhoOrdenavel("valor", "Valor", "justify-self-end")}
                  <span />
                </div>

                {visiveis.map((l, i) => (
                  <div key={l.id}>
                    {porDia && l.data !== visiveis[i - 1]?.data && (
                      <SubtituloDoDia
                        dia={l.data}
                        totais={porDia[l.data]}
                        brl={brl}
                      />
                    )}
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
                {plural(visiveis.length, "lançamento", "lançamentos")}
                {temFiltro && ` de ${lista.length}`}
              </p>
            </>
          )}
          {!esperando && seguintes && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-superficie px-4 py-3 text-sm text-grafite">
              <CalendarClock size={16} className="shrink-0 text-muda" />
              <p className="min-w-0 flex-1">
                {plural(seguintes.quantidade, "compra", "compras")} no crédito
                deste mês{" "}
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
        linhas={visiveis}
        contas={contas}
        mes={mesAberto}
      />

      <JanelaImportar
        aberto={importando}
        onFechar={() => setImportando(false)}
        onImportado={recarregar}
        carteiras={contas.carteiras.filter((c) => c.ativa)}
        temCartao={contas.cartoes.some((c) => c.ativo)}
        categorias={categoriasAtivas}
        titular={nomeDaSessao(session)}
      />

      <JanelaLixeira
        aberto={vendoLixeira}
        onFechar={() => setVendoLixeira(false)}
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
const TransactionsPage = porEspaco(Transactions, TransacoesDaFamilia);
export default TransactionsPage;
