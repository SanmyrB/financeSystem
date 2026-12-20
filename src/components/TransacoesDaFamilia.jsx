import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Cabecalho from "./Cabecalho";
import Esqueleto from "./Esqueleto";
import SeletorMes from "./selectMonth";
import useMoeda from "../hooks/useMoeda";
import { buscarJanelaDoMes, buscarLimitesDaJanela } from "../services/familia";
import { periodoDoMes } from "../utils/data";
import { nomeDoMes } from "../utils/competencia";
import { diaMes, nomesDosMembros } from "../utils/transacoes";
import { quantoCadaUmPagou } from "../utils/compartilhamentos";

const CAMPO =
  "h-11 rounded-lg border border-borda bg-superficie px-3.5 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

// Colunas: data | categoria | quem pagou (lg) | cartão (lg) | valor
const GRADE =
  "grid items-center gap-x-3 px-3 grid-cols-[2.75rem_minmax(0,1fr)_auto] lg:grid-cols-[2.75rem_minmax(0,1fr)_9rem_11rem_8rem]";

const SEM_DADOS = { lista: [], porData: [] };

// Compra no crédito de um mês anterior que conta neste, porque a fatura
// vence neste mês (utils/competencia.js)
const deOutroMes = (g) => g.mes !== g.data.slice(0, 7);

const textoDoCartao = (g) =>
  g.cartao
    ? `${g.cartao}${g.parcela ? `, ${g.parcela}/${g.total_parcelas ?? "?"}` : ""}`
    : "À vista";

// Transações com a Família em uso: a janela dos gastos que cada pessoa
// divide (modelo 2, MODELO-DO-ACERTO.md). Só leitura e sem a descrição:
// cada um lança, muda e exclui no próprio espaço.
// familia: { id, membros } (pages/home.jsx, useEspacos)
export default function TransacoesDaFamilia({ session, familia }) {
  const { brl } = useMoeda();
  const nomes = useMemo(() => nomesDosMembros(familia.membros), [familia.membros]);
  const hoje = new Date();
  const [periodo, setPeriodo] = useState({
    ano: hoje.getFullYear(),
    mes: hoje.getMonth() + 1,
  });
  const { inicio, fim } = periodoDoMes(periodo.ano, periodo.mes);
  const [dados, setDados] = useState(() => buscarJanelaDoMes.agora(inicio, fim) ?? null);
  const [limites, setLimites] = useState(() => buscarLimitesDaJanela.agora() ?? {});
  const [categoria, setCategoria] = useState("");
  const [quem, setQuem] = useState("");

  useEffect(() => {
    buscarLimitesDaJanela().then(setLimites).catch(console.error);
  }, []);

  useEffect(() => {
    let ativo = true;
    buscarJanelaDoMes(inicio, fim)
      .then((d) => ativo && setDados(d ?? SEM_DADOS))
      .catch((err) => {
        console.error(err);
        if (ativo) setDados((atual) => atual ?? SEM_DADOS);
      });
    return () => {
      ativo = false;
    };
  }, [inicio, fim]);

  const esperando = dados === null;
  const lista = useMemo(() => dados?.lista ?? [], [dados]);
  const nomeDe = (id) => {
    const n = nomes.get(id);
    return n ? (n.eu ? "Você" : n.nome) : "Quem saiu";
  };

  // Opções dos filtros: só o que aparece no mês
  const categorias = useMemo(() => {
    const m = new Map(lista.map((g) => [g.categoria_id, g.categorias.nome]));
    return [...m.entries()]
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [lista]);
  const pessoas = useMemo(() => quantoCadaUmPagou(lista), [lista]);

  const visiveis = lista.filter(
    (g) => (!categoria || g.categoria_id === categoria) && (!quem || g.dono === quem),
  );
  const total = visiveis.reduce((s, g) => s + g.valor, 0);
  const temFiltro = !!categoria || !!quem;

  function irParaMes(ano, mes) {
    setPeriodo({ ano, mes });
    setCategoria("");
    setQuem("");
  }

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-8 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho titulo="Transações" session={session}>
        <SeletorMes
          ano={periodo.ano}
          mes={periodo.mes}
          min={limites.min}
          max={limites.max}
          onChange={irParaMes}
        />
      </Cabecalho>

      <p className="-mt-4 max-w-3xl text-sm text-muda">
        Os gastos que cada pessoa divide com a casa, sem a descrição. Para
        lançar, mudar ou excluir, use o seu espaço pessoal. O que você divide
        fica em{" "}
        <Link
          to="/home/configuracoes"
          className="font-semibold text-ardosia underline underline-offset-2"
        >
          Configurações › Família
        </Link>
        .
      </p>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:max-w-3xl">
        <div className="min-w-0">
          <dt className="text-sm text-muda">
            Gastos da casa{temFiltro ? " filtrados" : ""}
          </dt>
          <dd className="mt-0.5 text-xl font-semibold tabular-nums text-saida">
            {esperando ? <Esqueleto className="h-7 w-28" /> : brl(total)}
          </dd>
        </div>
        {!esperando && pessoas.length > 0 && (
          <div className="min-w-0">
            <dt className="text-sm text-muda">Quem pagou</dt>
            {pessoas.map((p) => (
              <dd
                key={p.id}
                className="mt-0.5 flex items-baseline justify-between gap-3 text-sm"
              >
                <span className={`truncate ${nomes.get(p.id)?.eu ? "font-semibold" : ""}`}>
                  {nomeDe(p.id)}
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
        {lista.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              aria-label="Categoria"
              className={`${CAMPO} min-w-0 flex-1 sm:max-w-60`}
            >
              <option value="">Todas as categorias</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
            {pessoas.length > 1 && (
              <select
                value={quem}
                onChange={(e) => setQuem(e.target.value)}
                aria-label="Quem pagou"
                className={`${CAMPO} min-w-0 flex-1 sm:max-w-52`}
              >
                <option value="">Todas as pessoas</option>
                {pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {nomeDe(p.id)}
                  </option>
                ))}
              </select>
            )}
            {temFiltro && (
              <button
                type="button"
                onClick={() => {
                  setCategoria("");
                  setQuem("");
                }}
                className="text-sm font-semibold text-ardosia hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>
        )}

        <div
          className={`${GRADE} border-b border-borda/60 pb-2 text-xs font-medium text-muda`}
          aria-hidden
        >
          <span>Data</span>
          <span>Categoria</span>
          <span className="hidden lg:block">Quem pagou</span>
          <span className="hidden lg:block">Cartão</span>
          <span className="text-right">Valor</span>
        </div>

        {esperando ? (
          <div className="flex flex-col gap-2 py-3">
            <Esqueleto className="h-10 w-full" />
            <Esqueleto className="h-10 w-full" />
            <Esqueleto className="h-10 w-full" />
          </div>
        ) : visiveis.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-muda">
            {temFiltro
              ? "Nenhum gasto com esses filtros."
              : "Nenhum gasto dividido neste mês. Cada pessoa escolhe o que divide com a casa em Configurações › Família."}
          </p>
        ) : (
          <ul>
            {visiveis.map((g) => (
              <li
                key={g.id}
                className={`${GRADE} border-b border-borda/30 py-3 text-sm`}
              >
                <span className="whitespace-nowrap tabular-nums text-muda">
                  {diaMes(g.data)}
                </span>
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium text-grafite">
                      {g.categorias.nome}
                    </span>
                    {deOutroMes(g) && (
                      <span
                        title={`Compra de ${diaMes(g.data)} que conta em ${nomeDoMes(g.mes)}, o mês em que a fatura vence`}
                        className="shrink-0 rounded-md bg-latte px-1.5 py-0.5 text-xs font-semibold text-ardosia"
                      >
                        fatura de {nomeDoMes(g.mes, true)}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-muda lg:hidden">
                    {nomeDe(g.dono)}, {g.cartao ? textoDoCartao(g) : "à vista"}
                  </span>
                </span>
                <span className="hidden truncate text-muda lg:block">
                  {nomeDe(g.dono)}
                </span>
                <span className="hidden truncate text-muda lg:block">
                  {textoDoCartao(g)}
                </span>
                <span className="whitespace-nowrap text-right font-semibold text-saida">
                  − {brl(g.valor)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
