import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { ChevronDown, Pencil, Plus, TriangleAlert, X } from "lucide-react";
import Button from "../components/button";
import CarrosselCartoes from "../components/carrosselCartoes";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import ModalCartao from "../components/modalCartao";
import ModalCarteira from "../components/ModalCarteira";
import CarteiraDaFamilia from "../components/CarteiraDaFamilia";
import {
  buscarCarteiras,
  buscarMovimentosDasCarteiras,
  buscarCartoes,
  buscarComprasNoCredito,
  buscarFaturasPagas,
  desfazerPagamentoFatura,
  pagarFatura,
} from "../services/searchCards";
import {
  faltaPagar,
  faturasPorMes,
  hojeISO,
  inicioDaBusca,
  limiteDoCartao,
  proximasFaturas,
} from "../utils/cartao";
import { saldosDasCarteiras, TIPOS_CARTEIRA } from "../utils/carteira";
import { paraNumero } from "../utils/numero";
// Sem o olho de ocultar: o valor pago é o que a pessoa digitou
import { brl as reais } from "../utils/moeda";
import useMoeda from "../hooks/useMoeda";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";
import { restaurarDaLixeira } from "../services/searchData";

const dataCurta = (iso) =>
  new Date(iso + "T12:00").toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });

const dataBR = (iso) =>
  new Date(iso + "T12:00").toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

const mesBR = (anoMes) =>
  new Date(anoMes + "-01T12:00")
    .toLocaleDateString("pt-BR", { month: "short", year: "numeric" })
    .replace(". de ", "/")
    .replace(" de ", "/");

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

function Prazo({ dias }) {
  if (dias < 0)
    return (
      <span className="text-xs font-semibold text-erro">
        venceu há {-dias} {dias === -1 ? "dia" : "dias"}
      </span>
    );
  if (dias === 0)
    return <span className="text-xs font-semibold text-erro">vence hoje</span>;
  if (dias <= 5)
    return (
      <span className="text-xs font-semibold text-erro">
        em {dias} {dias === 1 ? "dia" : "dias"}
      </span>
    );
  return <span className="text-xs text-muda">em {dias} dias</span>;
}

function ItensDaFatura({ itens }) {
  const { brl } = useMoeda();
  return (
    <ul className="flex flex-col gap-2 rounded-xl bg-nevoa p-3">
      {itens.map((i) => (
        <li
          key={i.id}
          className="flex items-start justify-between gap-3 text-sm"
        >
          <div className="min-w-0">
            <p className="truncate font-medium text-grafite">
              {i.descricao || "Sem descrição"}
            </p>
            <p className="text-xs text-muda">
              {dataBR(i.data)}
              {i.categoria && ` · ${i.categoria}`}
              {i.parcela &&
                ` · Parcela ${i.parcela}${i.totalParcelas ? `/${i.totalParcelas}` : ""}`}
            </p>
          </div>
          <span className="shrink-0 font-semibold tabular-nums text-grafite">
            {brl(i.valor)}
          </span>
        </li>
      ))}
    </ul>
  );
}

const BOTAO_PAGAR =
  "rounded-lg border border-borda px-3 py-1.5 text-xs font-semibold text-grafite transition hover:bg-superficie";

const lancamentos = (n) => `${n} ${n === 1 ? "lançamento" : "lançamentos"}`;

const diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

const juntar = (itens) =>
  new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" }).format(
    itens,
  );

// "Nubank e Inter"
const cartoesDoMes = (m) => juntar(m.faturas.map((f) => f.cartao));

// "05/01" ou "05/01 e 10/01" (sem repetir o dia)
const vencimentosDoMes = (m) =>
  juntar([...new Set(m.faturas.map((f) => diaMes(f.vencimento)))]);

// Dentro do mês: a fatura de cada cartão, com as datas, o status, o valor,
// o botão de pagar e os lançamentos (as parcelas aparecem como "Parcela 2/6")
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
          <ItensDaFatura itens={f.itens} />
        </div>
      ))}
    </div>
  );
}

const CAMPO =
  "h-11 w-full rounded-lg border border-borda bg-superficie px-3.5 text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

function PagarFatura({ fatura, cartao, carteiras, onFechar, onPago }) {
  const [valor, setValor] = useState(fatura.valor.toFixed(2).replace(".", ","));
  const [data, setData] = useState(hojeISO());
  const [carteiraId, setCarteiraId] = useState(
    String(cartao?.carteira_pagamento_id ?? carteiras[0]?.id ?? ""),
  );
  const [gerarSaida, setGerarSaida] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Pagando menos que a fatura (e não só marcando como paga sem valor)
  const pago = paraNumero(valor) ?? 0;
  const falta =
    Number.isFinite(pago) && pago >= 0 && (pago > 0 || gerarSaida)
      ? faltaPagar(fatura.valor, pago)
      : 0;

  async function confirmar(e) {
    e.preventDefault();
    const numero = paraNumero(valor) ?? 0; // vazio = 0
    if (!(numero >= 0)) return setErro("Valor inválido.");
    if (gerarSaida && !carteiraId)
      return setErro("Escolha a carteira de onde saiu o dinheiro.");

    setSalvando(true);
    setErro("");
    try {
      await pagarFatura({
        cartaoId: fatura.cartaoId,
        vencimento: fatura.vencimento,
        valor: numero,
        carteiraId: gerarSaida ? Number(carteiraId) : null,
        data,
      });
      onPago();
    } catch (falha) {
      console.error(falha);
      setErro(
        mensagemDoErro(falha, "registrar o pagamento", {
          23505: "Essa fatura já está marcada como paga.",
        }),
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-t-2xl bg-cartao p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-medium text-ardosia">Pagar fatura</h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="rounded-full p-1 text-muda hover:bg-nevoa"
          >
            <X size={20} />
          </button>
        </div>

        <p className="mb-4 text-sm text-muda">
          {fatura.cartao}, vence em {dataBR(fatura.vencimento)}.{" "}
          {fatura.compras}{" "}
          {fatura.compras === 1 ? "lançamento" : "lançamentos"}.
        </p>

        <form onSubmit={confirmar} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-grafite">
              Valor pago (R$)
              <input
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                className={CAMPO}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-grafite">
              Pago em
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                required
                className={CAMPO}
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-grafite">
            <input
              type="checkbox"
              checked={gerarSaida}
              onChange={(e) => setGerarSaida(e.target.checked)}
              className="size-4 accent-ardosia"
            />
            Tirar o valor de uma carteira
          </label>

          {gerarSaida ? (
            <label className="flex flex-col gap-1.5 text-sm font-medium text-grafite">
              Pago com
              <select
                value={carteiraId}
                onChange={(e) => setCarteiraId(e.target.value)}
                className={CAMPO}
              >
                <option value="" disabled>
                  Selecione
                </option>
                {carteiras.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="-mt-2 text-sm text-muda">
              Só marca como paga. Use para faturas que você pagou antes de
              registrar no app.
            </p>
          )}

          {falta > 0 && (
            <div className="flex gap-2.5 rounded-xl bg-alerta/10 px-4 py-3 text-sm text-grafite">
              <TriangleAlert size={18} className="mt-0.5 shrink-0 text-alerta" aria-hidden />
              <p>
                Você está pagando {reais(pago)} de uma fatura de{" "}
                {reais(fatura.valor)}. O A Par marca a fatura como paga, e os{" "}
                {reais(falta)} que faltam não passam sozinhos para a próxima
                fatura. Se o banco cobrar o restante (com juros) na próxima
                fatura, lance o valor cobrado como uma compra neste cartão, com
                a data de hoje.
              </p>
            </div>
          )}

          {erro && <p className="text-sm text-erro">{erro}</p>}

          <div className="mt-2 flex gap-3">
            <Button type="button" variante="secundario" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" carregando={salvando}>
              Confirmar pagamento
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Leituras da página, já no cache (services/cache.js), ou null se falta algo
function carteiraDoCache() {
  const desde = inicioDaBusca();
  const lidas = [
    buscarCartoes.agora(),
    buscarComprasNoCredito.agora(desde),
    buscarFaturasPagas.agora(desde),
    buscarCarteiras.agora(),
    buscarMovimentosDasCarteiras.agora(hojeISO()),
  ];
  return lidas.every((l) => l !== undefined) ? lidas : null;
}

const Wallet = ({ session }) => {
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl } = useMoeda();
  // Voltando à página, o que já está no cache aparece na hora; a busca
  // abaixo atualiza se estiver velho
  const [doCache] = useState(carteiraDoCache);
  const [cartoes, setCartoes] = useState(doCache?.[0] ?? []);
  const [compras, setCompras] = useState(doCache?.[1] ?? []);
  const [selecionado, setSelecionado] = useState(0);
  const [carregando, setCarregando] = useState(!doCache);
  const [erro, setErro] = useState("");
  const [versao, setVersao] = useState(0);
  const [filtroCartao, setFiltroCartao] = useState("");
  const [pagas, setPagas] = useState(doCache?.[2] ?? []);
  const [carteiras, setCarteiras] = useState(doCache?.[3] ?? []);
  const [pagando, setPagando] = useState(null);
  const [detalhe, setDetalhe] = useState(null);
  const [editando, setEditando] = useState(null);
  const alternarDetalhe = (chave) =>
    setDetalhe((atual) => (atual === chave ? null : chave));
  const fecharEdicao = useCallback(() => setEditando(null), []);
  const [movimentos, setMovimentos] = useState(doCache?.[4] ?? []);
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

  useEffect(() => {
    const desde = inicioDaBusca();
    Promise.all([
      buscarCartoes(),
      buscarComprasNoCredito(desde),
      buscarFaturasPagas(desde),
      buscarCarteiras(),
      buscarMovimentosDasCarteiras(hojeISO()),
    ])
      .then(([cs, ls, ps, ws, ms]) => {
        setCartoes(cs);
        setCompras(ls);
        setPagas(ps);
        setCarteiras(ws);
        setMovimentos(ms);
      })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, [versao]);

  const saldos = useMemo(
    () => saldosDasCarteiras(carteiras, movimentos, hojeISO().slice(0, 7)),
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
    () =>
      pagas
        .filter((p) => !filtroCartao || String(p.cartao_id) === filtroCartao)
        .map((p) => ({
          ...p,
          cartao: cartoes.find((c) => c.id === p.cartao_id)?.nome ?? "Cartão",
          carteira: p.carteira_id
            ? (carteiras.find((w) => w.id === p.carteira_id)?.nome ??
              "Carteira desativada")
            : null,
        }))
        .sort((a, b) => b.vencimento.localeCompare(a.vencimento)),
    [pagas, filtroCartao, cartoes, carteiras],
  );

  async function desfazer(paga) {
    setErroDesfazer("");
    try {
      await desfazerPagamentoFatura(paga.id);
      setDesfazendo(null);
      setVersao((v) => v + 1);
      // Com lançamento de pagamento, ele foi para a lixeira e volta junto
      // com a fatura paga
      const lanc = paga.lancamento_id;
      avisar(
        "Pagamento desfeito",
        lanc
          ? {
              acao: {
                rotulo: "Voltar a pagar",
                executar: async () => {
                  await restaurarDaLixeira([lanc]);
                  avisar("Fatura paga de novo");
                  setVersao((v) => v + 1);
                },
              },
            }
          : undefined,
      );
    } catch (e) {
      console.error(e);
      setErroDesfazer(mensagemDoErro(e, "desfazer o pagamento"));
    }
  }

  const totalFaturas = faturas.reduce((s, f) => s + f.valor, 0);
  const mostrarCartao = !filtroCartao;

  const semLimite = resumo?.limite == null;
  const estourou = !semLimite && resumo.disponivel < 0;

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho
        titulo="Carteira"
        session={session}
        rotuloAcao="Novo cartão"
        Modal={ModalCartao}
        onSalvo={() => setVersao((v) => v + 1)}
      />

      {carregando && <p className="text-sm text-muda">Carregando cartões…</p>}
      {erro && <p className="text-sm text-erro">{erro}</p>}
      {/* Cartões à esquerda e carteiras em lista à direita (gravura, dez/2026) */}
      {/* Os dois papéis com a mesma altura: o que sobra se divide entre as
          linhas das carteiras e o espaço em volta do cartão */}
      <div className="grid items-stretch gap-8 lg:grid-cols-[1.55fr_1fr]">
        <section data-tour="cartoes" className="flex min-w-0 flex-col">
          <div className="mb-3.5 flex min-h-9 items-center justify-between gap-3">
            <h2 className="text-xl font-medium">Meus cartões</h2>
            {cartoes.length > 0 && (
              <span className="text-sm text-muda">
                {cartoes.length} {cartoes.length === 1 ? "cartão" : "cartões"}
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
              className="h-10 w-full rounded-lg border border-borda bg-cartao px-3 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60 sm:w-56"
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
              <table className="hidden w-full text-sm sm:table">
                <thead>
                  <tr className="border-b border-borda text-left text-[0.8125rem] text-muda">
                    <th className="pb-2 font-medium">Referência</th>
                    <th className="pb-2 font-medium">Fecha em</th>
                    <th className="pb-2 font-medium">Vencimento</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 text-right font-medium">Valor</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda/30">
                  {faturas.map((f) => (
                    <Fragment key={f.chave}>
                      <tr
                        onClick={() => alternarDetalhe(f.chave)}
                        className="cursor-pointer transition hover:bg-nevoa/60"
                        aria-expanded={detalhe === f.chave}
                      >
                        <td className="py-3 capitalize text-grafite">
                          <span className="flex items-center gap-2">
                            <ChevronDown
                              size={16}
                              className={`shrink-0 text-muda transition ${detalhe === f.chave ? "rotate-180" : ""}`}
                            />
                            {mesBR(f.mesReferencia)}
                          </span>
                        </td>
                        <td className="py-3 text-muda">
                          {dataBR(f.fechamento)}
                        </td>
                        <td className="py-3">
                          <div className="flex flex-col">
                            <span className="text-grafite">
                              {dataBR(f.vencimento)}
                            </span>
                            <Prazo dias={f.diasParaVencer} />
                          </div>
                        </td>
                        <td className="py-3">
                          <Status fatura={f} />
                        </td>
                        <td className="py-3 text-right">
                          <span className="font-semibold tabular-nums text-grafite">
                            {brl(f.valor)}
                          </span>
                          <span className="block text-xs text-muda">
                            {lancamentos(f.compras)}
                          </span>
                        </td>
                        <td className="py-3 pl-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPagando(f);
                            }}
                            className={BOTAO_PAGAR}
                          >
                            Pagar
                          </button>
                        </td>
                      </tr>
                      {detalhe === f.chave && (
                        <tr>
                          <td colSpan={6} className="pb-4">
                            <ItensDaFatura itens={f.itens} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-borda/50">
                    <td
                      colSpan={4}
                      className="pt-3 text-sm font-semibold text-grafite"
                    >
                      Total a pagar
                    </td>
                    <td className="pt-3 text-right font-bold tabular-nums text-ardosia">
                      {brl(totalFaturas)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>

              <ul className="flex flex-col divide-y divide-borda/30 sm:hidden">
                {faturas.map((f) => (
                  <li key={f.chave} className="py-3">
                    <div
                      className="flex cursor-pointer items-start justify-between gap-3"
                      onClick={() => alternarDetalhe(f.chave)}
                      aria-expanded={detalhe === f.chave}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium capitalize text-grafite">
                          {mesBR(f.mesReferencia)}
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
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPagando(f);
                          }}
                          className={`mt-1 ${BOTAO_PAGAR}`}
                        >
                          Pagar
                        </button>
                      </div>
                    </div>
                    {detalhe === f.chave && (
                      <div className="mt-3">
                        <ItensDaFatura itens={f.itens} />
                      </div>
                    )}
                  </li>
                ))}
                <li className="flex justify-between pt-3 font-semibold">
                  <span className="text-grafite">Total a pagar</span>
                  <span className="tabular-nums text-ardosia">
                    {brl(totalFaturas)}
                  </span>
                </li>
              </ul>
            </>
          ) : (
            // Todos os cartões: uma linha por mês, com o total do mês; dentro,
            // a fatura de cada cartão, que é paga separada (como no banco)
            <>
              <table className="hidden w-full text-sm sm:table">
                <thead>
                  <tr className="border-b border-borda text-left text-[0.8125rem] text-muda">
                    <th className="pb-2 font-medium">Fatura</th>
                    <th className="pb-2 font-medium">Cartões</th>
                    <th className="pb-2 font-medium">Vencimento</th>
                    <th className="pb-2 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda/30">
                  {meses.map((m) => (
                    <Fragment key={m.mes}>
                      <tr
                        onClick={() => alternarDetalhe(m.mes)}
                        className="cursor-pointer transition hover:bg-nevoa/60"
                        aria-expanded={detalhe === m.mes}
                      >
                        <td className="py-3 font-medium capitalize text-grafite">
                          <span className="flex items-center gap-2">
                            <ChevronDown
                              size={16}
                              className={`shrink-0 text-muda transition ${detalhe === m.mes ? "rotate-180" : ""}`}
                            />
                            {mesBR(m.mes)}
                          </span>
                        </td>
                        <td className="py-3 text-grafite">
                          {cartoesDoMes(m)}
                        </td>
                        <td className="py-3">
                          <div className="flex flex-col">
                            <span className="text-grafite">
                              {vencimentosDoMes(m)}
                            </span>
                            <Prazo dias={m.proxima.diasParaVencer} />
                          </div>
                        </td>
                        <td className="py-3 text-right">
                          <span className="font-semibold tabular-nums text-grafite">
                            {brl(m.valor)}
                          </span>
                          <span className="block text-xs text-muda">
                            {lancamentos(m.compras)}
                          </span>
                        </td>
                      </tr>
                      {detalhe === m.mes && (
                        <tr>
                          <td colSpan={4} className="pb-4">
                            <FaturasDoMes mes={m} onPagar={setPagando} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-borda/50">
                    <td
                      colSpan={3}
                      className="pt-3 text-sm font-semibold text-grafite"
                    >
                      Total a pagar
                    </td>
                    <td className="pt-3 text-right font-bold tabular-nums text-ardosia">
                      {brl(totalFaturas)}
                    </td>
                  </tr>
                </tfoot>
              </table>

              <ul className="flex flex-col divide-y divide-borda/30 sm:hidden">
                {meses.map((m) => (
                  <li key={m.mes} className="py-3">
                    <div
                      className="flex cursor-pointer items-start justify-between gap-3"
                      onClick={() => alternarDetalhe(m.mes)}
                      aria-expanded={detalhe === m.mes}
                    >
                      <div className="min-w-0">
                        <p className="font-medium capitalize text-grafite">
                          {mesBR(m.mes)}
                        </p>
                        <p className="truncate text-xs text-muda">
                          {cartoesDoMes(m)}, vence {vencimentosDoMes(m)}
                        </p>
                        <Prazo dias={m.proxima.diasParaVencer} />
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-grafite">
                        {brl(m.valor)}
                      </span>
                    </div>
                    {detalhe === m.mes && (
                      <div className="mt-3">
                        <FaturasDoMes mes={m} onPagar={setPagando} />
                      </div>
                    )}
                  </li>
                ))}
                <li className="flex justify-between pt-3 font-semibold">
                  <span className="text-grafite">Total a pagar</span>
                  <span className="tabular-nums text-ardosia">
                    {brl(totalFaturas)}
                  </span>
                </li>
              </ul>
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
                  lançamento do pagamento fica 30 dias na Lixeira, em
                  Transações.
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
        onSalvo={() => setVersao((v) => v + 1)}
      />

      <ModalCarteira
        aberto={modalCarteira}
        carteira={carteiraEditada}
        onFechar={fecharCarteira}
        onSalvo={() => setVersao((v) => v + 1)}
      />

      {pagando && (
        <PagarFatura
          fatura={pagando}
          cartao={cartoes.find((c) => c.id === pagando.cartaoId)}
          carteiras={carteiras}
          onFechar={() => setPagando(null)}
          onPago={() => {
            setPagando(null);
            setVersao((v) => v + 1);
          }}
        />
      )}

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
export default function WalletPage(props) {
  const espacos = useOutletContext();
  return espacos?.naFamilia ? (
    <CarteiraDaFamilia {...props} familia={espacos.familia} />
  ) : (
    <Wallet {...props} />
  );
}
