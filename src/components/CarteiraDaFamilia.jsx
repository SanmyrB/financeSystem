import { useMemo, useState } from "react";
import Cabecalho from "./Cabecalho";
import Esqueleto from "./Esqueleto";
import FaixaDeErro from "./FaixaDeErro";
import { ItensDaFatura, TabelaDeFaturas } from "./TabelaDeFaturas";
import useLeitura from "../hooks/useLeitura";
import useMoeda from "../hooks/useMoeda";
import { buscarComprasDaCasaNoCredito } from "../services/janelaDaFamilia";
import { faturasDaCasa } from "../utils/compartilhamentos";
import { dataBR, diaMes, mesAno, mesDeHoje } from "../utils/datas";
import { mensagemDoErro } from "../utils/erros";
import { nomeDoMembro, nomesDosMembros } from "../utils/membros";
import { juntarNomes, plural } from "../utils/texto";

const compras = (n) => plural(n, "compra", "compras");

// A linha de baixo de cada compra: a data e a parcela
const detalheDaCompra = (i) =>
  `Compra de ${dataBR(i.data)}${
    i.parcela
      ? `, parcela ${i.parcela}${i.total_parcelas ? `/${i.total_parcelas}` : ""}`
      : ""
  }`;

const NENHUM = [];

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
  const { dados: gastos, esperando, erro } = useLeitura(
    buscarComprasDaCasaNoCredito,
    [desde],
    { vazio: NENHUM },
  );
  const [aberto, setAberto] = useState(null);

  const meses = useMemo(
    () => faturasDaCasa(gastos, desde.slice(0, 7), donos),
    [gastos, desde, donos],
  );
  const nomeDe = (id) => nomeDoMembro(nomes, id);
  // "Você (Nubank) e Ana (Roxinho)"
  const quemDoMes = (m) => {
    const porDono = new Map();
    for (const f of m.faturas)
      porDono.set(f.dono, [...(porDono.get(f.dono) ?? []), f.cartao]);
    return juntarNomes(
      [...porDono.entries()].map(
        ([dono, cartoes]) => `${nomeDe(dono)} (${juntarNomes(cartoes)})`,
      ),
    );
  };
  // "12/12 e 15/12", na ordem das datas
  const vencimentos = (m) =>
    juntarNomes(
      [...new Set(m.faturas.map((f) => f.vencimento))].sort().map(diaMes),
    );

  const colunas = [
    {
      titulo: "Fatura",
      celula: "font-medium capitalize text-grafite",
      conteudo: (m) => mesAno(m.mes),
    },
    {
      titulo: "Cartões",
      classe: "hidden sm:table-cell",
      celula: "text-grafite",
      conteudo: quemDoMes,
    },
    {
      titulo: "Vencimento",
      classe: "hidden sm:table-cell",
      celula: "text-grafite",
      conteudo: vencimentos,
    },
    {
      titulo: "Parte da casa",
      classe: "text-right",
      conteudo: (m) => (
        <>
          <span className="font-semibold tabular-nums text-grafite">
            {brl(m.valor)}
          </span>
          <span className="block text-xs text-muda">{compras(m.compras)}</span>
        </>
      ),
    },
  ];

  // Dentro do mês: a fatura de cada pessoa e cartão, com as compras
  const faturasDoMes = (m) => (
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
          <ItensDaFatura
            itens={f.itens}
            titulo={(i) => i.categorias.nome}
            detalhe={detalheDaCompra}
          />
        </div>
      ))}
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho titulo="Carteira" session={session} />

      <section className="rounded-2xl bg-cartao p-6">
        <h2 className="text-xl font-medium">Faturas da casa</h2>
        <p className="mb-4 mt-1 max-w-3xl text-sm text-muda">
          As faturas do cartão de cada pessoa, só com os gastos que ela divide
          com a casa, deste mês em diante. O resto da fatura continua só de
          quem é o cartão, e cada um paga a sua no espaço pessoal.
        </p>

        {esperando ? (
          <div className="flex flex-col gap-2">
            <Esqueleto className="h-12 w-full" />
            <Esqueleto className="h-12 w-full" />
          </div>
        ) : erro ? (
          <FaixaDeErro>
            {mensagemDoErro(erro, "carregar as faturas da casa")}
          </FaixaDeErro>
        ) : meses.length === 0 ? (
          <p className="rounded-xl bg-nevoa p-4 text-sm text-muda">
            Nenhuma fatura com gastos da casa. Quando alguém comprar no crédito
            numa categoria dividida, a fatura aparece aqui.
          </p>
        ) : (
          <TabelaDeFaturas
            className="w-full text-sm"
            topo="border-b border-borda/50 text-left text-xs text-muda"
            colunas={colunas}
            linhas={meses}
            chave={(m) => m.mes}
            aberta={aberto}
            onAlternar={(mes) => setAberto((a) => (a === mes ? null : mes))}
            detalhe={faturasDoMes}
          />
        )}
      </section>
    </div>
  );
}
