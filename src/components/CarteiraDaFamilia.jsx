import { Fragment, useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import Cabecalho from "./Cabecalho";
import Esqueleto from "./Esqueleto";
import useMoeda from "../hooks/useMoeda";
import { buscarComprasDaCasaNoCredito } from "../services/familia";
import { faturasDaCasa } from "../utils/compartilhamentos";
import { mesDeHoje } from "../utils/divisao";
import { nomesDosMembros } from "../utils/transacoes";

const dataBR = (iso) => iso.split("-").reverse().join("/");
const diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

const mesBR = (anoMes) =>
  new Date(anoMes + "-01T12:00")
    .toLocaleDateString("pt-BR", { month: "short", year: "numeric" })
    .replace(". de ", "/")
    .replace(" de ", "/");

const juntar = (itens) =>
  new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" }).format(
    itens,
  );

const compras = (n) => `${n} ${n === 1 ? "compra" : "compras"}`;

// Carteira com a Família em uso (modelo 2, MODELO-DO-ACERTO.md): a fatura
// do cartão de cada pessoa, só com os gastos que ela divide com a casa, do
// mês atual em diante. Só leitura: cada um paga a própria fatura no espaço
// pessoal (aqui não se sabe se ela já foi paga).
// familia: { id, membros } (pages/home.jsx, useEspacos)
export default function CarteiraDaFamilia({ session, familia }) {
  const { brl } = useMoeda();
  const membros = familia.membros;
  const nomes = useMemo(() => nomesDosMembros(membros), [membros]);
  // Você primeiro, depois a ordem da Família
  const donos = useMemo(
    () => [...membros].sort((a, b) => Number(b.eu) - Number(a.eu)).map((m) => m.id),
    [membros],
  );
  const [desde] = useState(() => `${mesDeHoje()}-01`);
  const [gastos, setGastos] = useState(
    () => buscarComprasDaCasaNoCredito.agora(desde) ?? null,
  );
  const [aberto, setAberto] = useState(null);

  useEffect(() => {
    let ativo = true;
    buscarComprasDaCasaNoCredito(desde)
      .then((lista) => ativo && setGastos(lista ?? []))
      .catch((err) => {
        console.error(err);
        if (ativo) setGastos((atual) => atual ?? []);
      });
    return () => {
      ativo = false;
    };
  }, [desde]);

  const meses = useMemo(
    () => (gastos ? faturasDaCasa(gastos, desde.slice(0, 7), donos) : []),
    [gastos, desde, donos],
  );
  const nomeDe = (id) => {
    const n = nomes.get(id);
    return n ? (n.eu ? "Você" : n.nome) : "Quem saiu";
  };
  // "Você (Nubank) e Ana (Roxinho)"
  const quemDoMes = (m) => {
    const porDono = new Map();
    for (const f of m.faturas)
      porDono.set(f.dono, [...(porDono.get(f.dono) ?? []), f.cartao]);
    return juntar(
      [...porDono.entries()].map(([dono, cartoes]) => `${nomeDe(dono)} (${juntar(cartoes)})`),
    );
  };
  // "12/12 e 15/12", na ordem das datas
  const vencimentos = (m) =>
    juntar([...new Set(m.faturas.map((f) => f.vencimento))].sort().map(diaMes));

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho titulo="Carteira" session={session} />

      <section className="rounded-2xl bg-cartao p-6">
        <h2 className="text-xl font-semibold">Faturas da casa</h2>
        <p className="mb-4 mt-1 max-w-3xl text-sm text-muda">
          As faturas do cartão de cada pessoa, só com os gastos que ela divide
          com a casa, deste mês em diante. O resto da fatura continua só de
          quem é o cartão, e cada um paga a sua no espaço pessoal.
        </p>

        {gastos === null ? (
          <div className="flex flex-col gap-2">
            <Esqueleto className="h-12 w-full" />
            <Esqueleto className="h-12 w-full" />
          </div>
        ) : meses.length === 0 ? (
          <p className="rounded-xl bg-nevoa p-4 text-sm text-muda">
            Nenhuma fatura com gastos da casa. Quando alguém comprar no crédito
            numa categoria dividida, a fatura aparece aqui.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-borda/50 text-left text-xs text-muda">
                <th className="pb-2 font-medium">Fatura</th>
                <th className="hidden pb-2 font-medium sm:table-cell">Cartões</th>
                <th className="hidden pb-2 font-medium sm:table-cell">Vencimento</th>
                <th className="pb-2 text-right font-medium">Parte da casa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda/30">
              {meses.map((m) => (
                <Fragment key={m.mes}>
                  <tr
                    onClick={() => setAberto((a) => (a === m.mes ? null : m.mes))}
                    className="cursor-pointer transition hover:bg-nevoa/60"
                    aria-expanded={aberto === m.mes}
                  >
                    <td className="py-3 font-medium capitalize text-grafite">
                      <span className="flex items-center gap-2">
                        <ChevronDown
                          size={16}
                          className={`shrink-0 text-muda transition ${aberto === m.mes ? "rotate-180" : ""}`}
                        />
                        {mesBR(m.mes)}
                      </span>
                    </td>
                    <td className="hidden py-3 text-grafite sm:table-cell">
                      {quemDoMes(m)}
                    </td>
                    <td className="hidden py-3 text-grafite sm:table-cell">
                      {vencimentos(m)}
                    </td>
                    <td className="py-3 text-right">
                      <span className="font-semibold tabular-nums text-grafite">
                        {brl(m.valor)}
                      </span>
                      <span className="block text-xs text-muda">
                        {compras(m.compras)}
                      </span>
                    </td>
                  </tr>
                  {aberto === m.mes && (
                    <tr>
                      <td colSpan={4} className="pb-4">
                        <div className="flex flex-col gap-5">
                          {m.faturas.map((f) => (
                            <div key={f.chave} className="flex flex-col gap-2">
                              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                                <div className="min-w-0">
                                  <p className="font-semibold text-grafite">
                                    {nomeDe(f.dono)}, {f.cartao}
                                  </p>
                                  <p className="text-xs text-muda">
                                    Vence em {dataBR(f.vencimento)}
                                  </p>
                                </div>
                                <span className="text-right">
                                  <span className="block font-semibold tabular-nums text-grafite">
                                    {brl(f.valor)}
                                  </span>
                                  <span className="block text-xs text-muda">
                                    {compras(f.compras)}
                                  </span>
                                </span>
                              </div>
                              <ul className="flex flex-col gap-2 rounded-xl bg-nevoa p-3">
                                {f.itens.map((i) => (
                                  <li
                                    key={i.id}
                                    className="flex items-start justify-between gap-3 text-sm"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate font-medium text-grafite">
                                        {i.categorias.nome}
                                      </p>
                                      <p className="text-xs text-muda">
                                        Compra de {dataBR(i.data)}
                                        {i.parcela &&
                                          `, parcela ${i.parcela}${i.total_parcelas ? `/${i.total_parcelas}` : ""}`}
                                      </p>
                                    </div>
                                    <span className="shrink-0 font-semibold tabular-nums text-grafite">
                                      {brl(i.valor)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
