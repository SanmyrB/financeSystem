import { useCallback, useMemo, useState } from "react";
import { ChevronDown, Pencil, Plus } from "lucide-react";
import CarrosselCartoes from "../components/carrosselCartoes";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import ModalCartao from "../components/modalCartao";
import ModalCarteira from "../components/ModalCarteira";
import CarteiraDaFamilia from "../components/CarteiraDaFamilia";
import PagarFatura from "../components/PagarFatura";
import {
  ItensDaFatura,
  ListaDeFaturas,
  TabelaDeFaturas,
} from "../components/TabelaDeFaturas";
import { porEspaco } from "../components/porEspaco";
import useLeitura from "../hooks/useLeitura";
import useMoeda from "../hooks/useMoeda";
import {
  buscarCarteiras,
  buscarMovimentosDasCarteiras,
  buscarCartoes,
  buscarComprasNoCredito,
  buscarFaturasPagas,
  desfazerPagamentoFatura,
} from "../services/searchCards";
import { restaurarDaLixeira } from "../services/searchData";
import {
  faturasPorMes,
  inicioDaBusca,
  limiteDoCartao,
  proximasFaturas,
} from "../utils/cartao";
import { saldosDasCarteiras, TIPOS_CARTEIRA } from "../utils/carteira";
import { dataBR, diaMes, hojeISO, mesAno, mesDeHoje } from "../utils/datas";
import { faturasPagasDaLista } from "../utils/faturasPagas";
import { DIAS_NA_LIXEIRA } from "../utils/lixeira";
import { juntarNomes, plural } from "../utils/texto";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";
import { avisarComDesfazer } from "../utils/desfazer";

// "05 de nov.": o vencimento da próxima fatura, no resumo do cartão
const dataCurta = (iso) =>
  new Date(iso + "T12:00").toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });

// Status em palavra com um ponto, sem caixa colorida (gravura, dez/2026);
// o ponto é cheio quando a fatura está paga
const ESTILO_STATUS = {
  aberta: { rotulo: "Aberta", classe: "text-muda" },
  fechada: { rotulo: "Fechada", classe: "text-grafite" },
  atrasada: { rotulo: "Atrasada", classe: "font-semibold text-erro" },
  paga: { rotulo: "Paga", classe: "text-entrada" },
};

function Status({ fatura }) {
  const { rotulo, classe } = ESTILO_STATUS[fatura.status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm ${classe}`}
    >
      <span
        aria-hidden="true"
        className={`size-[7px] shrink-0 rounded-full border-[1.5px] border-current ${
          fatura.status === "paga" ? "bg-current" : ""
        }`}
      />
      {rotulo}
    </span>
  );
}

// "Benefício (VA/VR)" vira "Benefício": o nome da carteira já diz qual é
const rotuloDoTipo = Object.fromEntries(
  TIPOS_CARTEIRA.map((t) => [t.valor, t.rotulo.replace(/ \(.*\)$/, "")]),
);

// Até 5 dias para vencer (ou vencida), o prazo fica em vermelho
function Prazo({ dias }) {
  if (dias < 0)
    return (
      <span className="text-xs font-semibold text-erro">
        venceu há {plural(-dias, "dia", "dias")}
      </span>
    );
  if (dias === 0)
    return <span className="text-xs font-semibold text-erro">vence hoje</span>;
  if (dias <= 5)
    return (
      <span className="text-xs font-semibold text-erro">
        em {plural(dias, "dia", "dias")}
      </span>
    );
  return <span className="text-xs text-muda">em {dias} dias</span>;
}

// A linha de baixo de cada compra da fatura: a data, a categoria e a
// parcela ("Parcela 2/6")
const detalheDaCompra = (i) =>
  `${dataBR(i.data)}${i.categoria ? ` · ${i.categoria}` : ""}${
    i.parcela
      ? ` · Parcela ${i.parcela}${i.totalParcelas ? `/${i.totalParcelas}` : ""}`
      : ""
  }`;

function ComprasDaFatura({ fatura }) {
  return (
    <ItensDaFatura
      itens={fatura.itens}
      titulo={(i) => i.descricao || "Sem descrição"}
      detalhe={detalheDaCompra}
    />
  );
}

const BOTAO_PAGAR =
  "rounded-lg border border-borda px-3 py-1.5 text-xs font-semibold text-grafite transition hover:bg-superficie";

const lancamentos = (n) => plural(n, "lançamento", "lançamentos");

// "Nubank e Inter"
const cartoesDoMes = (m) => juntarNomes(m.faturas.map((f) => f.cartao));

// "05/01" ou "05/01 e 10/01" (sem repetir o dia)
const vencimentosDoMes = (m) =>
  juntarNomes([...new Set(m.faturas.map((f) => diaMes(f.vencimento)))]);

// Dentro do mês: a fatura de cada cartão, com as datas, o status, o valor,
// o botão de pagar e os lançamentos
function FaturasDoMes({ mes, onPagar }) {
  const { brl } = useMoeda();
  return (
    <div className="flex flex-col gap-5">
      {mes.faturas.map((f) => (
        <div key={f.chave} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <p className="font-semibold text-grafite">{f.cartao}</p>
              <p className="text-xs text-muda">
                Fecha em {dataBR(f.fechamento)} e vence em{" "}
                {dataBR(f.vencimento)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Status fatura={f} />
              <span className="text-right">
                <span className="block font-semibold tabular-nums text-grafite">
                  {brl(f.valor)}
                </span>
                <span className="block text-xs text-muda">
                  {lancamentos(f.compras)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onPagar(f)}
                aria-label={`Pagar a fatura do ${f.cartao}`}
                className={BOTAO_PAGAR}
              >
                Pagar
              </button>
            </div>
          </div>
          <ComprasDaFatura fatura={f} />
        </div>
      ))}
    </div>
  );
}

// Classes das faturas a pagar: a tabela (computador) e a lista (celular)
const TABELA = "hidden w-full text-sm sm:table";
const TOPO_DA_TABELA =
  "border-b border-borda text-left text-[0.8125rem] text-muda";

const NENHUM = [];

// As leituras da página (services/cache.js), todas com a mesma versao.
// Enquanto falta alguma (esperando, ou falhou sem nada lido antes), tudo
// fica vazio: o cartão não monta com metade dos dados (a busca das compras
// começa em inicioDaBusca).
function useCarteira(versao) {
  const desde = inicioDaBusca();
  const opcoes = { versao, vazio: NENHUM };
  const cartoes = useLeitura(buscarCartoes, [], opcoes);
  const compras = useLeitura(buscarComprasNoCredito, [desde], opcoes);
  const pagas = useLeitura(buscarFaturasPagas, [desde], opcoes);
  const carteiras = useLeitura(buscarCarteiras, [], opcoes);
  const movimentos = useLeitura(
    buscarMovimentosDasCarteiras,
    [hojeISO()],
    opcoes,
  );
  const lidas = [cartoes, compras, pagas, carteiras, movimentos];
  const carregando = lidas.some((l) => l.esperando);
  const incompleta =
    carregando || lidas.some((l) => l.erro && l.dados === NENHUM);
  const dados = (l) => (incompleta ? NENHUM : l.dados);
  return {
    cartoes: dados(cartoes),
    compras: dados(compras),
    pagas: dados(pagas),
    carteiras: dados(carteiras),
    movimentos: dados(movimentos),
    carregando,
    erro: lidas.find((l) => l.erro)?.erro ?? null,
  };
}

const Wallet = ({ session }) => {
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl } = useMoeda();
  const [versao, setVersao] = useState(0);
  // Voltando à página, o que já está no cache aparece na hora; as leituras
  // atualizam se estiver velho
  const { cartoes, compras, pagas, carteiras, movimentos, carregando, erro } =
    useCarteira(versao);
  const [selecionado, setSelecionado] = useState(0);
  const [filtroCartao, setFiltroCartao] = useState("");
  const [pagando, setPagando] = useState(null);
  const [detalhe, setDetalhe] = useState(null);
  const [editando, setEditando] = useState(null);
  const alternarDetalhe = (chave) =>
    setDetalhe((atual) => (atual === chave ? null : chave));
  const fecharEdicao = useCallback(() => setEditando(null), []);
  const fecharPagamento = useCallback(() => setPagando(null), []);
  const [verPagas, setVerPagas] = useState(false);
  const [desfazendo, setDesfazendo] = useState(null);
  const [erroDesfazer, setErroDesfazer] = useState("");
  const [modalCarteira, setModalCarteira] = useState(false);
  const [carteiraEditada, setCarteiraEditada] = useState(null);
  const abrirCarteira = (c) => {
    setCarteiraEditada(c);
    setModalCarteira(true);
  };
  const fecharCarteira = useCallback(() => setModalCarteira(false), []);
  const recarregar = () => setVersao((v) => v + 1);

  const saldos = useMemo(
    () => saldosDasCarteiras(carteiras, movimentos, mesDeHoje()),
    [carteiras, movimentos],
  );

  const indice = Math.min(selecionado, Math.max(cartoes.length - 1, 0));
  const cartao = cartoes[indice];
  const resumo = useMemo(
    () => (cartao ? limiteDoCartao(cartao, compras, pagas) : null),
    [cartao, compras, pagas],
  );

  const faturas = useMemo(
    () =>
      proximasFaturas(
        filtroCartao
          ? cartoes.filter((c) => String(c.id) === filtroCartao)
          : cartoes,
        compras,
        pagas,
      ),
    [filtroCartao, cartoes, compras, pagas],
  );

  const meses = useMemo(() => faturasPorMes(faturas), [faturas]);

  const faturasPagas = useMemo(
    () => faturasPagasDaLista(pagas, cartoes, carteiras, filtroCartao),
    [pagas, filtroCartao, cartoes, carteiras],
  );

  async function desfazer(paga) {
    setErroDesfazer("");
    try {
      await desfazerPagamentoFatura(paga.id);
      setDesfazendo(null);
      recarregar();
      // Com lançamento de pagamento, ele foi para a lixeira e volta junto
      // com a fatura paga
      const lanc = paga.lancamento_id;
      if (lanc)
        avisarComDesfazer(
          "Pagamento desfeito",
          () => restaurarDaLixeira([lanc]),
          recarregar,
          { rotulo: "Voltar a pagar", feito: "Fatura paga de novo" },
        );
      else avisar("Pagamento desfeito");
    } catch (e) {
      console.error(e);
      setErroDesfazer(mensagemDoErro(e, "desfazer o pagamento"));
    }
  }

  const totalFaturas = faturas.reduce((s, f) => s + f.valor, 0);
  const mostrarCartao = !filtroCartao;

  const semLimite = resumo?.limite == null;
  const estourou = !semLimite && resumo.disponivel < 0;

  // O botão Pagar dentro da linha que abre: o clique não abre a linha
  const botaoPagar = (f, className = "") => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setPagando(f);
      }}
      className={`${className} ${BOTAO_PAGAR}`}
    >
      Pagar
    </button>
  );

  // A coluna do valor, com quantos lançamentos tem
  const valorELancamentos = (l) => (
    <>
      <span className="font-semibold tabular-nums text-grafite">
        {brl(l.valor)}
      </span>
      <span className="block text-xs text-muda">
        {lancamentos(l.compras)}
      </span>
    </>
  );

  // Um cartão só: uma linha por fatura
  const colunasDoCartao = [
    {
      titulo: "Referência",
      celula: "capitalize text-grafite",
      conteudo: (f) => mesAno(f.mesReferencia),
    },
    {
      titulo: "Fecha em",
      celula: "text-muda",
      conteudo: (f) => dataBR(f.fechamento),
    },
    {
      titulo: "Vencimento",
      conteudo: (f) => (
        <div className="flex flex-col">
          <span className="text-grafite">{dataBR(f.vencimento)}</span>
          <Prazo dias={f.diasParaVencer} />
        </div>
      ),
    },
    { titulo: "Status", conteudo: (f) => <Status fatura={f} /> },
    {
      titulo: "Valor",
      classe: "text-right",
      total: true,
      conteudo: valorELancamentos,
    },
    { celula: "pl-4 text-right", conteudo: (f) => botaoPagar(f) },
  ];

  // Todos os cartões: uma linha por mês, com o total do mês; dentro, a
  // fatura de cada cartão, que é paga separada (como no banco)
  const colunasDoMes = [
    {
      titulo: "Fatura",
      celula: "font-medium capitalize text-grafite",
      conteudo: (m) => mesAno(m.mes),
    },
    { titulo: "Cartões", celula: "text-grafite", conteudo: cartoesDoMes },
    {
      titulo: "Vencimento",
      conteudo: (m) => (
        <div className="flex flex-col">
          <span className="text-grafite">{vencimentosDoMes(m)}</span>
          <Prazo dias={m.proxima.diasParaVencer} />
        </div>
      ),
    },
    {
      titulo: "Valor",
      classe: "text-right",
      total: true,
      conteudo: valorELancamentos,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho
        titulo="Carteira"
        session={session}
        rotuloAcao="Novo cartão"
        Modal={ModalCartao}
        onSalvo={recarregar}
      />

      {carregando && <p className="text-sm text-muda">Carregando cartões…</p>}
      {erro && (
        <p className="text-sm text-erro">
          {mensagemDoErro(erro, "carregar os cartões e as carteiras")}
        </p>
      )}
      {/* Cartões à esquerda e carteiras em lista à direita (gravura, dez/2026) */}
      {/* Os dois papéis com a mesma altura: o que sobra se divide entre as
          linhas das carteiras e o espaço em volta do cartão */}
      <div className="grid items-stretch gap-8 lg:grid-cols-[1.55fr_1fr]">
        <section data-tour="cartoes" className="flex min-w-0 flex-col">
          <div className="mb-3.5 flex min-h-9 items-center justify-between gap-3">
            <h2 className="text-xl font-medium">Meus cartões</h2>
            {cartoes.length > 0 && (
              <span className="text-sm text-muda">
                {plural(cartoes.length, "cartão", "cartões")}
              </span>
            )}
          </div>

          {!carregando && !erro && cartoes.length === 0 && (
            <p className="rounded-xl border border-dashed border-borda p-6 text-sm text-muda">
              Você ainda não tem cartões cadastrados.
            </p>
          )}

          {cartao && (
            <div className="flex flex-1 flex-col rounded-xl border border-borda/60 bg-cartao px-6 py-7 md:px-8">
              <div className="grid flex-1 items-center gap-8 xl:grid-cols-[minmax(0,24rem)_1fr]">
                <CarrosselCartoes
                  cartoes={cartoes}
                  selecionado={indice}
                  onChange={setSelecionado}
                  onEditar={setEditando}
                />

                <dl className="min-w-0">
                  <dt className="text-sm text-muda">
                    Limite disponível no {cartao.nome}
                  </dt>
                  <dd
                    className={`mt-0.5 font-titulo text-[1.875rem] font-medium tabular-nums
                      ${estourou ? "text-erro" : "text-ardosia"}`}
                  >
                    {semLimite ? "—" : brl(resumo.disponivel)}
                  </dd>
                  {semLimite ? (
                    <dd className="mt-1 text-sm italic text-muda">
                      Cadastre o limite do cartão para ver o disponível
                    </dd>
                  ) : (
                    <>
                      <dd className="mt-2.5">
                        <div
                          className="h-1 overflow-hidden rounded-full bg-borda/30"
                          role="progressbar"
                          aria-valuenow={Math.round(resumo.percentual)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label="Limite comprometido"
                        >
                          <div
                            className={`h-full rounded-full transition-all ${estourou ? "bg-erro" : "bg-ardosia"}`}
                            style={{ width: `${resumo.percentual}%` }}
                          />
                        </div>
                      </dd>
                      <dd className="mt-2 text-sm italic text-muda">
                        {brl(resumo.usado)} usados de {brl(resumo.limite)} ·{" "}
                        {Math.round(resumo.percentual)}%
                      </dd>
                    </>
                  )}
                </dl>
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-borda/45 pt-5">
                <div>
                  <dt className="text-sm text-muda">Próxima fatura</dt>
                  <dd className="mt-0.5 font-titulo text-[1.1875rem] font-medium tabular-nums">
                    {brl(resumo.proximaFatura?.valor ?? 0)}
                  </dd>
                  {resumo.proximaFatura && (
                    <dd className="text-sm italic text-muda">
                      vence {dataCurta(resumo.proximaFatura.vencimento)}
                    </dd>
                  )}
                </div>
                <div>
                  <dt className="text-sm text-muda">
                    Parcelas das faturas seguintes
                  </dt>
                  <dd className="mt-0.5 font-titulo text-[1.1875rem] font-medium tabular-nums">
                    {brl(resumo.futuras)}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </section>

        {!carregando && (
          <section data-tour="carteiras" className="flex min-w-0 flex-col">
            {!erro && (
              <div className="mb-3.5 flex min-h-9 items-center justify-between gap-3">
                <h2 className="text-xl font-medium">Minhas carteiras</h2>
                <button
                  type="button"
                  onClick={() => abrirCarteira(null)}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-borda/60 px-3 text-sm font-medium text-ardosia transition hover:bg-cartao"
                >
                  <Plus size={16} />
                  Nova carteira
                </button>
              </div>
            )}
            {!erro && saldos.carteiras.length === 0 && (
              <p className="rounded-xl border border-dashed border-borda p-6 text-sm text-muda">
                Você ainda não tem carteiras cadastradas.
              </p>
            )}
            {saldos.carteiras.length > 0 && (
              <div className="flex flex-1 flex-col rounded-xl border border-borda/60 bg-cartao px-6 py-5">
                {/* O total em cima, e cada carteira numa linha */}
                <dl className="border-b border-borda pb-4">
                  <dt className="text-sm text-muda">Total disponível</dt>
                  <dd className="mt-0.5 font-titulo text-[1.875rem] font-medium tabular-nums text-ardosia">
                    {brl(saldos.total)}
                  </dd>
                  <dd className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm italic text-muda">
                    {saldos.grupos.map((g) => (
                      <span key={g.chave}>
                        {g.rotulo}: {brl(g.valor)}
                      </span>
                    ))}
                  </dd>
                </dl>
                <ul className="flex flex-1 flex-col divide-y divide-borda/30">
                  {saldos.carteiras.map((c) => (
                    <li key={c.id} className="flex flex-1 items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-grafite">{c.nome}</p>
                        <p className="flex flex-wrap gap-x-2 text-xs text-muda">
                          <span>{rotuloDoTipo[c.tipo] ?? "Carteira"}</span>
                          {(c.entradasMes > 0 || c.saidasMes > 0) && (
                            <span>
                              · no mês, entrou{" "}
                              <span className="text-entrada">
                                {brl(c.entradasMes)}
                              </span>{" "}
                              e saiu{" "}
                              <span className="text-erro">
                                {brl(c.saidasMes)}
                              </span>
                            </span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-medium tabular-nums ${
                          c.saldo < 0 ? "text-erro" : "text-grafite"
                        }`}
                      >
                        {brl(c.saldo)}
                      </span>
                      <button
                        type="button"
                        onClick={() => abrirCarteira(c)}
                        aria-label={`Editar ${c.nome}`}
                        className="flex size-8 shrink-0 items-center justify-center rounded-full text-muda transition hover:bg-superficie hover:text-ardosia"
                      >
                        <Pencil size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>

      {cartao && (
        <section data-tour="faturas">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-medium">Próximas faturas</h2>
            <select
              aria-label="Filtrar faturas por cartão"
              value={filtroCartao}
              onChange={(e) => setFiltroCartao(e.target.value)}
              className="campo campo-pequeno bg-cartao sm:w-56"
            >
              <option value="">Todos os cartões</option>
              {cartoes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="rounded-xl border border-borda/60 bg-cartao px-6 pb-3 pt-5">
          {faturas.length === 0 ? (
            <p className="rounded-xl bg-nevoa p-4 text-sm text-muda">
              Nenhuma fatura a pagar.
            </p>
          ) : filtroCartao ? (
            <>
              <TabelaDeFaturas
                className={TABELA}
                topo={TOPO_DA_TABELA}
                colunas={colunasDoCartao}
                linhas={faturas}
                chave={(f) => f.chave}
                aberta={detalhe}
                onAlternar={alternarDetalhe}
                detalhe={(f) => <ComprasDaFatura fatura={f} />}
                total={brl(totalFaturas)}
              />
              <ListaDeFaturas
                linhas={faturas}
                chave={(f) => f.chave}
                aberta={detalhe}
                onAlternar={alternarDetalhe}
                resumo={(f) => (
                  <>
                    <div className="min-w-0">
                      <p className="truncate font-medium capitalize text-grafite">
                        {mesAno(f.mesReferencia)}
                      </p>
                      <p className="text-xs text-muda">
                        Vence {dataBR(f.vencimento)}
                      </p>
                      <Prazo dias={f.diasParaVencer} />
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-semibold tabular-nums text-grafite">
                        {brl(f.valor)}
                      </span>
                      <Status fatura={f} />
                      {botaoPagar(f, "mt-1")}
                    </div>
                  </>
                )}
                detalhe={(f) => <ComprasDaFatura fatura={f} />}
                total={brl(totalFaturas)}
              />
            </>
          ) : (
            <>
              <TabelaDeFaturas
                className={TABELA}
                topo={TOPO_DA_TABELA}
                colunas={colunasDoMes}
                linhas={meses}
                chave={(m) => m.mes}
                aberta={detalhe}
                onAlternar={alternarDetalhe}
                detalhe={(m) => <FaturasDoMes mes={m} onPagar={setPagando} />}
                total={brl(totalFaturas)}
              />
              <ListaDeFaturas
                linhas={meses}
                chave={(m) => m.mes}
                aberta={detalhe}
                onAlternar={alternarDetalhe}
                resumo={(m) => (
                  <>
                    <div className="min-w-0">
                      <p className="font-medium capitalize text-grafite">
                        {mesAno(m.mes)}
                      </p>
                      <p className="truncate text-xs text-muda">
                        {cartoesDoMes(m)}, vence {vencimentosDoMes(m)}
                      </p>
                      <Prazo dias={m.proxima.diasParaVencer} />
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-grafite">
                      {brl(m.valor)}
                    </span>
                  </>
                )}
                detalhe={(m) => <FaturasDoMes mes={m} onPagar={setPagando} />}
                total={brl(totalFaturas)}
              />
            </>
          )}

          {faturasPagas.length > 0 && (
            <div className="mt-5 border-t border-borda/50 pt-4">
              <button
                type="button"
                onClick={() => setVerPagas((v) => !v)}
                aria-expanded={verPagas}
                className="flex items-center gap-2 text-sm font-medium text-ardosia hover:underline"
              >
                <ChevronDown
                  size={16}
                  className={`transition ${verPagas ? "rotate-180" : ""}`}
                />
                {verPagas ? "Esconder" : "Ver"} faturas pagas (
                {faturasPagas.length})
              </button>

              {verPagas && (
                <ul className="mt-3 flex flex-col divide-y divide-borda/30">
                  {faturasPagas.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-grafite">
                          {mostrarCartao ? `${p.cartao} · ` : ""}
                          Vence {dataBR(p.vencimento)}
                        </p>
                        <p className="text-xs text-muda">
                          Paga em {dataBR(p.pago_em)} ·{" "}
                          {p.carteira
                            ? `saiu de ${p.carteira}`
                            : "só marcada como paga"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Status fatura={{ status: "paga" }} />
                        <span className="font-semibold tabular-nums text-grafite">
                          {brl(p.valor)}
                        </span>
                        {desfazendo === p.id ? (
                          <span className="flex items-center gap-3 rounded-lg bg-erro-fundo px-3 py-1.5 text-xs text-erro">
                            Desfazer?
                            <button
                              type="button"
                              onClick={() => setDesfazendo(null)}
                              className="font-medium text-grafite"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              onClick={() => desfazer(p)}
                              className="font-semibold"
                            >
                              Sim
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setErroDesfazer("");
                              setDesfazendo(p.id);
                            }}
                            className="rounded-lg border border-borda px-3 py-1.5 text-xs font-semibold text-grafite transition hover:bg-nevoa"
                          >
                            Desfazer
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {erroDesfazer && (
                <p className="mt-2 text-sm text-erro">{erroDesfazer}</p>
              )}
              {verPagas && (
                <p className="mt-2 text-sm text-muda">
                  Desfazer tira o pagamento: a fatura volta para a lista, o
                  valor volta para a carteira e o limite volta a ser usado. O
                  lançamento do pagamento fica {DIAS_NA_LIXEIRA} dias na
                  Lixeira, em Transações.
                </p>
              )}
            </div>
          )}
          </div>
        </section>
      )}

      <ModalCartao
        aberto={!!editando}
        cartao={editando}
        onFechar={fecharEdicao}
        onSalvo={recarregar}
      />

      <ModalCarteira
        aberto={modalCarteira}
        carteira={carteiraEditada}
        onFechar={fecharCarteira}
        onSalvo={recarregar}
      />

      <PagarFatura
        fatura={pagando}
        cartao={cartoes.find((c) => c.id === pagando?.cartaoId)}
        carteiras={carteiras}
        onFechar={fecharPagamento}
        onPago={() => {
          setPagando(null);
          recarregar();
        }}
      />

      <TutorialDaPagina
        nome="carteira"
        session={session}
        pronto={!carregando}
        condicoes={{ temCartao: !!cartao }}
      />
    </div>
  );
};

// Com a Família em uso, a Carteira mostra as faturas da casa
// (components/CarteiraDaFamilia.jsx)
const WalletPage = porEspaco(Wallet, CarteiraDaFamilia);
export default WalletPage;
