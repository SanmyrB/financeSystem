import { Fragment } from "react";
import { ChevronDown } from "lucide-react";
import useMoeda from "../hooks/useMoeda";

// ---------------------------------------------------------------------
// Faturas da Carteira (por cartão e por mês) e da Carteira da Família.
// Cada linha abre embaixo o que tem dentro dela (detalhe). No celular, a
// Carteira troca a tabela pela lista (ListaDeFaturas, sm:hidden).
//
// linhas: as faturas ou os meses; chave(linha): o que identifica a linha;
// aberta: a chave da linha aberta (ou null); onAlternar(chave).
// ---------------------------------------------------------------------

function Seta({ aberta }) {
  return (
    <ChevronDown
      size={16}
      className={`shrink-0 text-muda transition ${aberta ? "rotate-180" : ""}`}
    />
  );
}

// colunas: [{ titulo, classe, celula, total, conteudo(linha) }]
// - classe vale para o título e para as células (ex.: "text-right"); celula,
//   só para as células. A primeira coluna ganha a seta.
// - Sem titulo, a coluna fica sem cabeçalho (o botão Pagar).
// - total: o "Total a pagar" do pé fica embaixo desta coluna. Sem a prop
//   total, a tabela não tem pé.
// topo: as classes da linha dos títulos.
export function TabelaDeFaturas({
  className,
  topo,
  colunas,
  linhas,
  chave,
  aberta,
  onAlternar,
  detalhe,
  total,
}) {
  const colunaDoTotal = colunas.findIndex((c) => c.total);
  return (
    <table className={className}>
      <thead>
        <tr className={topo}>
          {colunas.map((c, i) =>
            c.titulo ? (
              <th key={i} className={`pb-2 font-medium ${c.classe ?? ""}`}>
                {c.titulo}
              </th>
            ) : (
              <th key={i} className="pb-2" />
            ),
          )}
        </tr>
      </thead>
      <tbody className="divide-y divide-borda/30">
        {linhas.map((linha) => {
          const k = chave(linha);
          const aberto = aberta === k;
          return (
            <Fragment key={k}>
              <tr
                onClick={() => onAlternar(k)}
                className="cursor-pointer transition hover:bg-nevoa/60"
                aria-expanded={aberto}
              >
                {colunas.map((c, i) => (
                  <td
                    key={i}
                    className={`py-3 ${c.classe ?? ""} ${c.celula ?? ""}`}
                  >
                    {i === 0 ? (
                      <span className="flex items-center gap-2">
                        <Seta aberta={aberto} />
                        {c.conteudo(linha)}
                      </span>
                    ) : (
                      c.conteudo(linha)
                    )}
                  </td>
                ))}
              </tr>
              {aberto && (
                <tr>
                  <td colSpan={colunas.length} className="pb-4">
                    {detalhe(linha)}
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
      {total !== undefined && (
        <tfoot>
          <tr className="border-t border-borda/50">
            <td
              colSpan={colunaDoTotal}
              className="pt-3 text-sm font-semibold text-grafite"
            >
              Total a pagar
            </td>
            <td className="pt-3 text-right font-bold tabular-nums text-ardosia">
              {total}
            </td>
            {colunas.slice(colunaDoTotal + 1).map((_, i) => (
              <td key={i} />
            ))}
          </tr>
        </tfoot>
      )}
    </table>
  );
}

// A mesma lista para o celular: resumo(linha) é o que aparece na linha
// fechada (as duas pontas, à esquerda e à direita)
export function ListaDeFaturas({
  linhas,
  chave,
  aberta,
  onAlternar,
  resumo,
  detalhe,
  total,
}) {
  return (
    <ul className="flex flex-col divide-y divide-borda/30 sm:hidden">
      {linhas.map((linha) => {
        const k = chave(linha);
        return (
          <li key={k} className="py-3">
            <div
              className="flex cursor-pointer items-start justify-between gap-3"
              onClick={() => onAlternar(k)}
              aria-expanded={aberta === k}
            >
              {resumo(linha)}
            </div>
            {aberta === k && <div className="mt-3">{detalhe(linha)}</div>}
          </li>
        );
      })}
      <li className="flex justify-between pt-3 font-semibold">
        <span className="text-grafite">Total a pagar</span>
        <span className="tabular-nums text-ardosia">{total}</span>
      </li>
    </ul>
  );
}

// O que tem dentro de uma fatura: titulo(item) e detalhe(item) são as duas
// linhas de texto de cada item; o valor fica à direita
export function ItensDaFatura({ itens, titulo, detalhe }) {
  const { brl } = useMoeda();
  return (
    <ul className="flex flex-col gap-2 rounded-xl bg-nevoa p-3">
      {itens.map((i) => (
        <li
          key={i.id}
          className="flex items-start justify-between gap-3 text-sm"
        >
          <div className="min-w-0">
            <p className="truncate font-medium text-grafite">{titulo(i)}</p>
            <p className="text-xs text-muda">{detalhe(i)}</p>
          </div>
          <span className="shrink-0 font-semibold tabular-nums text-grafite">
            {brl(i.valor)}
          </span>
        </li>
      ))}
    </ul>
  );
}
