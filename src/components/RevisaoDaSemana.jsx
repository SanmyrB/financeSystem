import { useEffect, useMemo, useState } from "react";
import { CalendarCheck } from "lucide-react";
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
// desligado); no computador, título, valores e categoria ficam lado a lado.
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

  return (
    <section
      data-tour="revisao"
      aria-labelledby="titulo-revisao"
      className={`min-w-0 gap-4 ${
        largo
          ? "grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)] lg:items-start lg:gap-x-12"
          : "flex flex-col"
      } ${className}`}
    >
      <div>
        <h2
          id="titulo-revisao"
          className="flex items-center gap-2 text-base font-semibold"
        >
          <CalendarCheck size={16} className="text-ardosia" aria-hidden />
          Revisão da semana
        </h2>
        <p className="text-sm text-muda">
          De {rotuloDaSemana(periodo)}. A próxima fica pronta no domingo, às
          15h.
        </p>
      </div>

      {!r ? (
        <Esqueleto
          className={`block h-24 w-full rounded-xl ${largo ? "lg:col-span-2" : ""}`}
        />
      ) : r.quantidade === 0 ? (
        <p className={`text-sm text-muda ${largo ? "lg:col-span-2" : ""}`}>
          {soGastos
            ? "Nenhum gasto da casa nessa semana."
            : "Nenhum lançamento nessa semana."}
        </p>
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-8 gap-y-2">
            {!soGastos && (
              <div>
                <dt className="text-sm text-muda">Entrou</dt>
                <dd className="text-base font-semibold tabular-nums text-grafite">
                  {brl(r.entradas)}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm text-muda">{soGastos ? "Gastos" : "Saiu"}</dt>
              <dd className="text-base font-semibold tabular-nums text-grafite">
                {brl(r.saidas)}
              </dd>
            </div>
            {r.investiu > 0 && (
              <div>
                <dt className="text-sm text-muda">Investiu</dt>
                <dd className="text-base font-semibold tabular-nums text-grafite">
                  {brl(r.investiu)}
                </dd>
              </div>
            )}
          </dl>

          <div className="flex flex-col gap-0.5">
            <h3 className="font-sans text-sm font-normal text-muda">
              A categoria que mais mudou
            </h3>
            {r.categoria ? (
              <p className="text-sm text-grafite">
                <strong className="font-semibold">{r.categoria.nome}</strong>:{" "}
                {brl(Math.abs(r.categoria.diferenca))}{" "}
                {r.categoria.diferenca > 0 ? "a mais" : "a menos"} que a média{" "}
                {semanas}
              </p>
            ) : (
              <p className="text-sm text-grafite">
                {r.semanas === 0
                  ? "Ainda não há semanas anteriores para comparar."
                  : `Nenhuma categoria saiu da média ${semanas}.`}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
