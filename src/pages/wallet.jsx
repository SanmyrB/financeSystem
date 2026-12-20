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
import { saldosDasCarteiras } from "../utils/carteira";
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

const ESTILO_STATUS = {
  aberta: { rotulo: "Aberta", classe: "bg-celeste/30 text-ardosia" },
  fechada: { rotulo: "Fechada", classe: "bg-latte text-grafite" },
  atrasada: { rotulo: "Atrasada", classe: "bg-erro-fundo text-erro" },
};

function Status({ fatura }) {
  const { rotulo, classe } = ESTILO_STATUS[fatura.status];
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${classe}`}
    >
      {rotulo}
    </span>
  );
}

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
  "rounded-lg bg-ardosia px-3 py-1.5 text-xs font-semibold text-cartao transition hover:bg-ardosia-forte";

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
          <h2 className="text-xl font-bold text-ardosia">Pagar fatura</h2>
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

const CARD_SALDO =
  "min-w-0 flex-1 basis-full rounded-2xl p-5 sm:basis-[calc(50%-0.5rem)] lg:basis-[calc(20%-0.8rem)]";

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
      {!carregando && !erro && cartoes.length === 0 && (
        <p
          data-tour="cartoes"
          className="rounded-2xl border border-dashed border-borda p-6 text-sm text-muda"
        >
          Você ainda não tem cartões cadastrados.
        </p>
      )}

      {cartao && (
        <div data-tour="cartoes" className="grid gap-6 lg:grid-cols-[3fr_2fr]">
          <section className="min-w-0">
            <h2 className="mb-5 text-xl font-semibold">Meus cartões</h2>
            <CarrosselCartoes
              cartoes={cartoes}
              selecionado={indice}
              onChange={setSelecionado}
              onEditar={setEditando}
            />
          </section>

          <section className="flex flex-col">
            <h2 className="text-center text-xl font-semibold">
              Limite disponível no{" "}
              <span className="text-muda">{cartao.nome}</span>
            </h2>

            <p
              className={`mt-3 text-center text-4xl font-bold tabular-nums
                ${estourou ? "text-erro" : "text-ardosia"}`}
            >
              {semLimite ? "—" : brl(resumo.disponivel)}
            </p>
            <p className="mt-1 text-center text-sm text-muda">
              {semLimite
                ? "Cadastre o limite do cartão para ver o disponível"
                : `de ${brl(resumo.limite)}`}
            </p>

            {!semLimite && (
              <div className="mt-5">
                <div
                  className="h-3 overflow-hidden rounded-full bg-ardosia/15"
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
                <div className="mt-2 flex justify-between text-xs text-muda">
                  <span>Usado {brl(resumo.usado)}</span>
                  <span>{Math.round(resumo.percentual)}%</span>
                </div>
              </div>
            )}

            <dl className="mt-6 grid grid-cols-2 gap-6 border-t border-borda/40 pt-5">
              <div>
                <dt className="text-sm text-muda">Próxima fatura</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">
                  {brl(resumo.proximaFatura?.valor ?? 0)}
                </dd>
                {resumo.proximaFatura && (
                  <dd className="text-sm text-muda">
                    Vence {dataCurta(resumo.proximaFatura.vencimento)}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-sm text-muda">
                  Parcelas das faturas seguintes
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">
                  {brl(resumo.futuras)}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {!carregando && (
        <div data-tour="carteiras" className="flex flex-col gap-6">
        {!erro && (
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Minhas carteiras</h2>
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
          <p className="rounded-2xl border border-dashed border-borda p-6 text-sm text-muda">
            Você ainda não tem carteiras cadastradas.
          </p>
        )}
        {saldos.carteiras.length > 0 && (
          <div className="-mt-2 flex flex-wrap gap-4">
            {/* O total fica sem caixa: as caixas são das carteiras, que abrem */}
            <section className={`${CARD_SALDO} !pl-0`}>
              <p className="text-sm text-muda">Total disponível</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ardosia">
                {brl(saldos.total)}
              </p>
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muda">
                {saldos.grupos.map((g) => (
                  <span key={g.chave}>
                    {g.rotulo}: {brl(g.valor)}
                  </span>
                ))}
              </p>
            </section>

            {saldos.carteiras.map((c) => (
              <section key={c.id} className={`${CARD_SALDO} relative bg-cartao`}>
                <p className="truncate pr-8 text-sm text-muda">{c.nome}</p>
                <button
                  type="button"
                  onClick={() => abrirCarteira(c)}
                  aria-label={`Editar ${c.nome}`}
                  className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full text-muda transition hover:bg-nevoa hover:text-ardosia"
                >
                  <Pencil size={15} />
                </button>
                <p
                  className={`mt-1 text-2xl font-bold tabular-nums ${
                    c.saldo < 0 ? "text-erro" : "text-grafite"
                  }`}
                >
                  {brl(c.saldo)}
                </p>
                <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muda">
                  <span>
                    Entradas no mês:{" "}
                    <span className="text-entrada">{brl(c.entradasMes)}</span>
                  </span>
                  <span>
                    Saídas no mês:{" "}
                    <span className="text-erro">{brl(c.saidasMes)}</span>
                  </span>
                </p>
              </section>
            ))}
          </div>
        )}
        </div>
      )}

      {cartao && (
        <section
          data-tour="faturas"
          className="rounded-2xl bg-cartao p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Próximas faturas</h2>
            <select
              aria-label="Filtrar faturas por cartão"
              value={filtroCartao}
              onChange={(e) => setFiltroCartao(e.target.value)}
              className="h-11 w-full rounded-lg border border-borda bg-superficie px-3.5 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60 sm:w-56"
            >
              <option value="">Todos os cartões</option>
              {cartoes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          {faturas.length === 0 ? (
            <p className="rounded-xl bg-nevoa p-4 text-sm text-muda">
              Nenhuma fatura a pagar.
            </p>
          ) : filtroCartao ? (
            <>
              <table className="hidden w-full text-sm sm:table">
                <thead>
                  <tr className="border-b border-borda/50 text-left text-xs text-muda">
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
                  <tr className="border-b border-borda/50 text-left text-xs text-muda">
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
                        <span className="rounded-full bg-entrada/10 px-2 py-0.5 text-xs font-medium text-entrada">
                          Paga
                        </span>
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
