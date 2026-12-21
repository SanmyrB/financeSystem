import { useEffect, useMemo, useState } from "react";
import Esqueleto from "./Esqueleto";
import useMoeda from "../hooks/useMoeda";
import { buscarLancamentos } from "../services/searchData";
import {
  revisaoDaSemana,
  rotuloDaSemana,
  semanaDaRevisao,
} from "../utils/revisao";

// Revisão da semana, no Início: a semana de domingo a sábado que fechou no
// domingo às 15h (regras em utils/revisao.js). Lê as 5 semanas (a revisada
// e as 4 da comparação) numa leitura só, pelo cache (services/cache.js).
// desde: data do primeiro lançamento do espaço; versao: muda quando um
// lançamento novo é salvo no Início. largo: ocupa a largura toda (ninho
// desligado); no computador, valores e categoria ficam lado a lado.
// ler: de onde vêm os lançamentos (na Família, a janela dos gastos
// divididos, services/familia.js); soGastos: sem "Entrou" (Família).
export default function RevisaoDaSemana({
  desde,
  versao,
  largo = false,
  className = "",
  ler = buscarLancamentos,
  soGastos = false,
}) {
  const { brl } = useMoeda();
  // A semana é a da abertura da página (vira no domingo às 15h)
  const [periodo] = useState(() => semanaDaRevisao());
  const [lancamentos, setLancamentos] = useState(
    () => ler.agora(periodo.antes, periodo.fim) ?? null,
  );

  useEffect(() => {
    let ativo = true;
    ler(periodo.antes, periodo.fim)
      .then((lista) => ativo && setLancamentos(lista ?? []))
      .catch((err) => {
        console.error(err);
        if (ativo) setLancamentos((atual) => atual ?? []);
      });
    return () => {
      ativo = false;
    };
  }, [periodo, versao, ler]);

  const r = useMemo(
    () => lancamentos && revisaoDaSemana(lancamentos, periodo, desde),
    [lancamentos, periodo, desde],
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
      data-tour="revisao"
      aria-labelledby="titulo-revisao"
      className={`flex min-w-0 flex-col ${className}`}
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
