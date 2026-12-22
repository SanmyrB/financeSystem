import { useMemo, useState } from "react";
import Esqueleto from "./Esqueleto";
import useMoeda from "../hooks/useMoeda";
import useLeitura from "../hooks/useLeitura";
import { PESSOAL } from "../services/fontesDoMes";
import {
  revisaoDaSemana,
  rotuloDaSemana,
  semanaDaRevisao,
} from "../utils/revisao";

// Revisão da semana, no Início: a semana de domingo a sábado que fechou no
// domingo às 15h (regras em utils/revisao.js). Lê as 5 semanas (a revisada
// e as 4 da comparação) numa leitura só, pelo cache (hooks/useLeitura.js).
// fontes: de onde ler (services/fontesDoMes.js); na Família, a janela dos
// gastos divididos, sem "Entrou". desde: data do primeiro lançamento do
// espaço; versao: muda quando um lançamento novo é salvo no Início. largo:
// ocupa a largura toda (ninho desligado); no computador, valores e
// categoria ficam lado a lado.
export default function RevisaoDaSemana({
  fontes = PESSOAL,
  desde,
  versao,
  largo = false,
}) {
  const { brl } = useMoeda();
  const soGastos = fontes.daCasa;
  // A semana é a da abertura da página (vira no domingo às 15h)
  const [periodo] = useState(() => semanaDaRevisao());
  const { dados: lancamentos, esperando } = useLeitura(
    fontes.daSemana,
    [periodo.antes, periodo.fim],
    { versao },
  );

  // Sem a leitura (erro), a semana aparece vazia
  const r = useMemo(
    () =>
      esperando ? null : revisaoDaSemana(lancamentos ?? [], periodo, desde),
    [esperando, lancamentos, periodo, desde],
  );
  const semanas =
    r?.semanas === 1
      ? "da semana anterior"
      : `das ${r?.semanas} semanas anteriores`;

  // Os valores da semana como num livro-caixa: um por linha, o valor à
  // direita. As linhas dividem a altura do cartão (a mesma do ninho)
  const valor = (rotulo, v) => (
    <div className="flex min-h-10 flex-1 items-center justify-between gap-4 py-2">
      <dt className="text-sm text-muda">{rotulo}</dt>
      <dd className="font-titulo text-xl font-medium tabular-nums text-grafite">
        {brl(v)}
      </dd>
    </div>
  );

  return (
    <section
      aria-labelledby="titulo-revisao"
      className={`flex min-w-0 flex-col ${largo ? "lg:col-span-2" : ""}`}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-revisao" className="text-xl font-medium">
          Revisão da semana
        </h2>
        <span className="text-sm text-muda">
          De {rotuloDaSemana(periodo)}. A próxima fica pronta no domingo, às
          15h.
        </span>
      </div>

      {/* Ao lado do ninho, o cartão tem a altura dele: a categoria fica no
          pé, alinhada com o fim do ninho, sem espaço vazio embaixo */}
      <div
        className={`flex flex-1 flex-col gap-4 rounded-xl border border-borda/60 bg-cartao px-6 py-5 ${
          largo ? "lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-x-12" : ""
        }`}
      >
        {!r ? (
          <Esqueleto className="block h-24 w-full rounded-xl lg:col-span-2" />
        ) : r.quantidade === 0 ? (
          <p className="text-sm text-muda lg:col-span-2">
            {soGastos
              ? "Nenhum gasto da casa nessa semana."
              : "Nenhum lançamento nessa semana."}
          </p>
        ) : (
          <>
            <dl className="flex flex-1 flex-col divide-y divide-borda/40">
              {!soGastos && valor("Entrou", r.entradas)}
              {valor(soGastos ? "Gastos" : "Saiu", r.saidas)}
              {r.investiu > 0 && valor("Investiu", r.investiu)}
            </dl>

            <div
              className={`flex flex-col gap-0.5 border-t border-borda/45 pt-3 ${
                largo ? "lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0" : ""
              }`}
            >
              <h3 className="font-sans text-sm font-normal text-muda">
                A categoria que mais mudou
              </h3>
              {r.categoria ? (
                <p className="text-base text-grafite">
                  <strong className="font-semibold">{r.categoria.nome}</strong>
                  :{" "}
                  {brl(Math.abs(r.categoria.diferenca))}{" "}
                  {r.categoria.diferenca > 0 ? "a mais" : "a menos"} que a
                  média {semanas}.
                </p>
              ) : (
                <p className="text-base text-grafite">
                  {r.semanas === 0
                    ? "Ainda não há semanas anteriores para comparar."
                    : `Nenhuma categoria saiu da média ${semanas}.`}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
