import { useEffect, useState } from "react";
import Button from "./button";
import Esqueleto from "./Esqueleto";
import {
  aceitarDivisao,
  apagarProposta,
  buscarDivisoes,
  mensagemFamilia,
  proporDivisao,
} from "../services/familia";
import {
  divisaoDoMes,
  lerPartes,
  mesDeHoje,
  mesmasPessoas,
  partesIguais,
  partesPelaRenda,
  propostasEmAberto,
  situacaoDaProposta,
  somarMeses,
  textoDasPartes,
  validarProposta,
} from "../utils/divisao";
import { nomesDosMembros } from "../utils/transacoes";
import { nomeDoMes } from "../utils/competencia";
import { avisar } from "../utils/avisos";
import { paraNumero } from "../utils/numero";

const CAMPO =
  "h-10 w-full rounded-lg border border-borda bg-cartao px-3 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

// "2027-01" -> "janeiro de 2027"
const mesPorExtenso = (mes) => `${nomeDoMes(mes)} de ${mes.slice(0, 4)}`;

// ["você", "Ana", "Bia"] -> "você, Ana e Bia"
const juntar = (nomes) =>
  nomes.length < 2
    ? (nomes[0] ?? "")
    : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;

// Meses que dá para escolher como início: este e os 11 seguintes
const MESES_PARA_ESCOLHER = 12;

// Divisão dos gastos da casa, em Configurações > Família. Qualquer pessoa
// propõe; vale quando todas aceitam (utils/divisao.js e
// supabase/acerto-etapa-1.sql). familia: { id, membros } (buscarFamilia).
export default function DivisaoDaCasa({ familia }) {
  const membros = familia.membros;
  // undefined: carregando; null: o SQL ainda não foi rodado
  const [divisoes, setDivisoes] = useState(undefined);
  const [versao, setVersao] = useState(0);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState("");
  const [propondo, setPropondo] = useState(false);
  const [digitadas, setDigitadas] = useState({});
  const [mes, setMes] = useState("");
  // Rendas para "Calcular pela renda": ficam só nesta tela, nunca vão
  // para o banco (só as partes que a pessoa propõe)
  const [rendas, setRendas] = useState({});
  const mesAtual = mesDeHoje();
  // Alguém entrar ou sair muda o que vale: lê de novo
  const pessoas = membros.map((m) => m.id).join(",");

  useEffect(() => {
    let ativo = true;
    buscarDivisoes(familia.id)
      .then((d) => ativo && setDivisoes(d))
      .catch((err) => {
        if (!ativo) return;
        setErro(mensagemFamilia(err));
        setDivisoes([]);
      });
    return () => {
      ativo = false;
    };
  }, [familia.id, pessoas, versao]);

  const nomes = nomesDosMembros(membros);
  const eu = membros.find((m) => m.eu)?.id;
  const nomeDe = (id) =>
    id === eu ? "Você" : (nomes.get(id)?.nome ?? "Alguém que saiu");

  async function executar(qual, acao, aviso) {
    setOcupado(qual);
    setErro("");
    try {
      await acao();
      avisar(aviso);
      setVersao((v) => v + 1);
      return true;
    } catch (err) {
      setErro(mensagemFamilia(err));
      return false;
    } finally {
      setOcupado("");
    }
  }

  if (divisoes === undefined)
    return (
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-5 w-56" />
        <Esqueleto className="h-10 w-full" />
      </div>
    );

  const vigente = divisoes ? divisaoDoMes(divisoes, mesAtual) : null;
  // A combinada por último, se começa num mês seguinte
  const ultima = divisoes ? divisaoDoMes(divisoes, "9999-12") : null;
  const proxima =
    ultima && ultima !== vigente && ultima.valido_desde.slice(0, 7) > mesAtual
      ? ultima
      : null;
  const abertas = divisoes ? propostasEmAberto(divisoes) : [];
  const meses = Array.from({ length: MESES_PARA_ESCOLHER }, (_, i) =>
    somarMeses(mesAtual, i),
  );
  const soma = Object.values(lerPartes(digitadas) ?? {}).reduce(
    (a, b) => a + b,
    0,
  );

  function abrirProposta() {
    const base =
      vigente && mesmasPessoas(vigente.partes, membros)
        ? vigente.partes
        : partesIguais(membros.map((m) => m.id));
    setDigitadas(
      Object.fromEntries(membros.map((m) => [m.id, String(base[m.id] ?? 0)])),
    );
    setMes(vigente ? somarMeses(mesAtual, 1) : mesAtual);
    setRendas({});
    setErro("");
    setPropondo(true);
  }

  function preencherPelaRenda() {
    const partes = partesPelaRenda(
      Object.fromEntries(membros.map((m) => [m.id, paraNumero(rendas[m.id])])),
    );
    if (!partes)
      return setErro("Digite a renda de cada pessoa (pode ser 0 para quem não tem).");
    setErro("");
    setDigitadas(
      Object.fromEntries(membros.map((m) => [m.id, String(partes[m.id])])),
    );
  }

  async function propor(e) {
    e.preventDefault();
    const problema = validarProposta(digitadas, membros, mes, mesAtual);
    if (problema) return setErro(problema);
    const ok = await executar(
      "propor",
      () => proporDivisao(familia.id, mes, lerPartes(digitadas)),
      "Divisão proposta",
    );
    if (ok) setPropondo(false);
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-borda/50 p-4">
      <div>
        <p className="font-semibold text-grafite">
          Divisão dos gastos da casa
        </p>
        <p className="text-sm text-muda">
          Quanto cada pessoa paga dos gastos da casa. Qualquer um propõe, e vale
          a partir do mês escolhido quando todos aceitam.
        </p>
      </div>

      {erro && (
        <p
          role="alert"
          className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro"
        >
          {erro}
        </p>
      )}

      {divisoes === null ? (
        <p className="text-sm text-muda">
          A divisão ainda não está disponível. Falta rodar o SQL
          supabase/acerto-etapa-1.sql.
        </p>
      ) : membros.length < 2 ? (
        <p className="text-sm text-muda">
          Quando outra pessoa entrar na Família, vocês combinam a divisão aqui.
        </p>
      ) : (
        <>
          {/* ---------- O que vale ---------- */}
          {vigente ? (
            <div className="text-sm">
              <p>
                <span className="font-semibold text-grafite">
                  {textoDasPartes(vigente.partes, membros)}
                </span>
                <span className="text-muda">
                  , desde {mesPorExtenso(vigente.valido_desde.slice(0, 7))}
                </span>
              </p>
              {!mesmasPessoas(vigente.partes, membros) && (
                <p className="text-muda">
                  A Família mudou depois desse acordo. Proponham uma divisão
                  com todas as pessoas de agora.
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muda">Ainda não há divisão combinada.</p>
          )}
          {proxima && (
            <p className="text-sm">
              A partir de {mesPorExtenso(proxima.valido_desde.slice(0, 7))}:{" "}
              <span className="font-semibold text-grafite">
                {textoDasPartes(proxima.partes, membros)}
              </span>
            </p>
          )}

          {/* ---------- Propostas em aberto ---------- */}
          {abertas.map((d) => {
            const s = situacaoDaProposta(d, membros, mesAtual);
            const minha = d.proposto_por === eu;
            return (
              <div
                key={d.id}
                className="flex flex-col gap-2 rounded-lg bg-superficie p-3 text-sm"
              >
                <p>
                  {d.proposto_por ? nomeDe(d.proposto_por) : "Alguém"} propôs{" "}
                  <span className="font-semibold text-grafite">
                    {textoDasPartes(d.partes, membros)}
                  </span>
                  , a partir de {mesPorExtenso(d.valido_desde.slice(0, 7))}.
                </p>
                <p className="text-muda">
                  {s.valeAinda
                    ? `Falta aceitar: ${juntar(s.faltam)}.`
                    : `${s.motivo} Esta proposta não pode mais ser aceita.`}
                </p>
                <div className="flex flex-wrap gap-2">
                  {s.valeAinda && !s.euAceitei && (
                    <Button
                      type="button"
                      className="!w-auto"
                      carregando={ocupado === `aceitar-${d.id}`}
                      onClick={() =>
                        executar(
                          `aceitar-${d.id}`,
                          () => aceitarDivisao(d.id),
                          "Divisão aceita",
                        )
                      }
                    >
                      Aceitar
                    </Button>
                  )}
                  <Button
                    type="button"
                    variante="fantasma"
                    className="!w-auto"
                    carregando={ocupado === `apagar-${d.id}`}
                    onClick={() =>
                      executar(
                        `apagar-${d.id}`,
                        () => apagarProposta(d.id),
                        minha ? "Proposta retirada" : "Proposta recusada",
                      )
                    }
                  >
                    {minha
                      ? "Retirar a proposta"
                      : s.valeAinda
                        ? "Recusar"
                        : "Apagar"}
                  </Button>
                </div>
              </div>
            );
          })}

          {/* ---------- Propor ---------- */}
          {propondo ? (
            <form onSubmit={propor} className="flex flex-col gap-3">
              <details className="rounded-lg bg-superficie p-3 text-sm">
                <summary className="w-fit cursor-pointer rounded font-semibold text-grafite focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60">
                  Calcular pela renda
                </summary>
                <div className="mt-3 flex flex-col gap-3">
                  <p className="text-muda">
                    Quem ganha mais paga uma parte maior. As rendas ficam só
                    nesta tela: não são guardadas nem enviadas. As partes saem
                    em múltiplos de 5%, para não revelar a renda exata.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {membros.map((m) => (
                      <label key={m.id} className="flex flex-col gap-1">
                        <span className="truncate">
                          {m.id === eu
                            ? "Sua renda (R$)"
                            : `Renda de ${nomeDe(m.id)} (R$)`}
                        </span>
                        <input
                          inputMode="decimal"
                          placeholder="0,00"
                          value={rendas[m.id] ?? ""}
                          onChange={(e) =>
                            setRendas((r) => ({ ...r, [m.id]: e.target.value }))
                          }
                          className={`${CAMPO} text-right tabular-nums`}
                        />
                      </label>
                    ))}
                  </div>
                  <Button
                    type="button"
                    variante="secundario"
                    className="!w-auto self-start"
                    onClick={preencherPelaRenda}
                  >
                    Preencher as partes
                  </Button>
                </div>
              </details>
              <div className="grid grid-cols-2 gap-3">
                {membros.map((m) => (
                  <label key={m.id} className="flex flex-col gap-1 text-sm">
                    <span className="truncate">{nomeDe(m.id)} (%)</span>
                    <input
                      inputMode="numeric"
                      value={digitadas[m.id] ?? ""}
                      onChange={(e) =>
                        setDigitadas((p) => ({ ...p, [m.id]: e.target.value }))
                      }
                      className={`${CAMPO} text-right tabular-nums`}
                    />
                  </label>
                ))}
              </div>
              <label className="flex flex-col gap-1 text-sm">
                A partir de
                <select
                  value={mes}
                  onChange={(e) => setMes(e.target.value)}
                  className={CAMPO}
                >
                  {meses.map((m) => (
                    <option key={m} value={m}>
                      {mesPorExtenso(m)}
                    </option>
                  ))}
                </select>
              </label>
              <p
                className={`text-sm ${soma === 100 ? "text-muda" : "text-erro"}`}
              >
                Soma: {soma}%{soma === 100 ? "" : " (precisa dar 100%)"}
              </p>
              <p className="text-sm text-muda">
                Um percentual redondo, como 60/40, revela menos da renda de cada
                um do que a proporção exata.
              </p>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  className="!w-auto"
                  carregando={ocupado === "propor"}
                >
                  Propor
                </Button>
                <Button
                  type="button"
                  variante="fantasma"
                  className="!w-auto"
                  onClick={() => setPropondo(false)}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          ) : (
            <Button type="button" variante="secundario" onClick={abrirProposta}>
              {vigente || proxima ? "Propor outra divisão" : "Propor a divisão"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
