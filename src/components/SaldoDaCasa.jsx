import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Button from "./button";
import Esqueleto from "./Esqueleto";
import useMoeda from "../hooks/useMoeda";
import {
  apagarAcerto,
  buscarAcertos,
  buscarDivisoes,
  buscarGastosDivididos,
  buscarSaidasDaFamilia,
  mensagemFamilia,
  registrarAcerto,
} from "../services/familia";
import {
  dataDeHoje,
  fraseDoSaldo,
  saldoPorPar,
  sugestaoDeAcerto,
  textoDoAcerto,
  validarAcerto,
} from "../utils/divisao";
import { nomesDosMembros } from "../utils/transacoes";
import { nomeDoMes } from "../utils/competencia";
import { paraNumero } from "../utils/numero";
import { avisar } from "../utils/avisos";

const CAMPO =
  "h-10 w-full rounded-lg border border-borda bg-cartao px-3 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

// "2026-12-17" -> "17/12/2026"
const dataCurta = (d) => String(d).split("-").reverse().join("/");

// 800 -> "800,00" (o campo de valor)
const paraCampo = (v) =>
  v == null
    ? ""
    : v.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

// Saldo da casa no Início da Família: quem deve a quem entre você e cada
// pessoa, a conta e os acertos (utils/divisao.js, saldoPorPar). Os gastos
// são os que cada um divide (supabase/familia-janela.sql). O acerto é um
// registro na Família: não mexe nas contas pessoais de ninguém.
// familia: { id, membros } (useEspacos); versao: muda quando o Início
// grava algo (um gasto novo muda o saldo).
export default function SaldoDaCasa({ familia, versao = 0 }) {
  const membros = familia.membros;
  const { brl, oculto } = useMoeda();
  // undefined: carregando; null: o SQL ainda não foi rodado
  const [dados, setDados] = useState(undefined);
  const [recarga, setRecarga] = useState(0);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState("");
  const [detalhes, setDetalhes] = useState(false);
  // { de, para, valor, data } enquanto registra um acerto
  const [form, setForm] = useState(null);
  // Alguém entrar ou sair muda a conta: lê de novo
  const pessoas = membros.map((m) => m.id).join(",");

  useEffect(() => {
    let ativo = true;
    Promise.all([
      buscarGastosDivididos(familia.id),
      buscarSaidasDaFamilia(familia.id),
      buscarDivisoes(familia.id),
      buscarAcertos(familia.id),
    ])
      .then(([gastos, saidas, divisoes, acertos]) => {
        if (!ativo) return;
        setDados(
          divisoes && acertos ? { gastos, saidas, divisoes, acertos } : null,
        );
      })
      .catch((err) => ativo && setErro(mensagemFamilia(err)));
    return () => {
      ativo = false;
    };
  }, [familia.id, pessoas, versao, recarga]);

  const saldo = useMemo(
    () => (dados ? saldoPorPar(dados, membros) : null),
    [dados, membros],
  );
  const nomes = nomesDosMembros(membros);
  const eu = membros.find((m) => m.eu)?.id;
  const nomeDe = (id) => (id === eu ? "Você" : (nomes.get(id)?.nome ?? ""));
  const hoje = dataDeHoje();

  async function executar(qual, acao, aviso) {
    setOcupado(qual);
    setErro("");
    try {
      await acao();
      avisar(aviso);
      setRecarga((v) => v + 1);
      return true;
    } catch (err) {
      setErro(mensagemFamilia(err));
      return false;
    } finally {
      setOcupado("");
    }
  }

  function abrirForm() {
    const s = sugestaoDeAcerto(saldo, membros);
    // Com o olho fechado, o valor não aparece no campo
    setForm({ ...s, valor: oculto ? "" : paraCampo(s.valor), data: hoje });
    setErro("");
  }

  async function registrar(e) {
    e.preventDefault();
    const acerto = { ...form, valor: paraNumero(form.valor) };
    const problema = validarAcerto(acerto, eu, hoje);
    if (problema) return setErro(problema);
    const ok = await executar(
      "registrar",
      () => registrarAcerto(familia.id, acerto),
      "Acerto registrado",
    );
    if (ok) setForm(null);
  }

  if (erro && dados === undefined)
    return (
      <p role="alert" className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
        {erro}
      </p>
    );
  if (dados === undefined)
    return (
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-8 w-80" />
        <Esqueleto className="h-5 w-full max-w-xl" />
      </div>
    );
  if (dados === null)
    return (
      <p className="text-sm text-muda">
        O acerto ainda não está disponível. Falta rodar o SQL
        supabase/acerto-etapa-2.sql.
      </p>
    );
  if (membros.length < 2)
    return (
      <p className="text-muda">
        Quando outra pessoa entrar na Família, o acerto da casa aparece aqui.
      </p>
    );
  if (!saldo.temDivisao)
    return (
      <p className="text-muda">
        Para ver o acerto de cada um, combinem quanto cada um paga dos gastos
        da casa em{" "}
        <Link
          to="/home/configuracoes"
          className="font-semibold text-ardosia underline underline-offset-4"
        >
          Configurações › Família
        </Link>
        .
      </p>
    );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-2xl font-semibold text-grafite">
          {fraseDoSaldo(saldo, brl)}
        </p>
        <p className="mt-1 max-w-prose text-sm text-muda">
          Pelos gastos que cada um divide com a casa, a divisão combinada de
          cada mês e os acertos já registrados.
        </p>
      </div>

      {erro && (
        <p role="alert" className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
          {erro}
        </p>
      )}

      {/* ---------- Registrar um acerto ---------- */}
      {form ? (
        <form onSubmit={registrar} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm">
              Quem pagou
              <select
                value={form.de}
                onChange={(e) => setForm((f) => ({ ...f, de: e.target.value }))}
                className={CAMPO}
              >
                {membros.map((m) => (
                  <option key={m.id} value={m.id}>
                    {nomeDe(m.id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Quem recebeu
              <select
                value={form.para}
                onChange={(e) => setForm((f) => ({ ...f, para: e.target.value }))}
                className={CAMPO}
              >
                {membros.map((m) => (
                  <option key={m.id} value={m.id}>
                    {nomeDe(m.id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Valor (R$)
              <input
                inputMode="decimal"
                value={form.valor}
                onChange={(e) => setForm((f) => ({ ...f, valor: e.target.value }))}
                className={`${CAMPO} text-right tabular-nums`}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Data
              <input
                type="date"
                max={hoje}
                value={form.data}
                onChange={(e) => setForm((f) => ({ ...f, data: e.target.value }))}
                className={CAMPO}
              />
            </label>
          </div>
          <p className="text-sm text-muda">
            O acerto fica registrado na Família e entra no saldo, mas não mexe
            nas contas de ninguém. Para a transferência aparecer na sua conta,
            lance também uma saída (quem pagou) ou uma entrada (quem recebeu) no
            seu espaço pessoal, numa categoria que não é dividida com a Família.
          </p>
          <div className="flex gap-2">
            <Button type="submit" className="!w-auto" carregando={ocupado === "registrar"}>
              Registrar
            </Button>
            <Button
              type="button"
              variante="fantasma"
              className="!w-auto"
              onClick={() => {
                setForm(null);
                setErro("");
              }}
            >
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="!w-auto" onClick={abrirForm}>
            Registrar acerto
          </Button>
          <Button
            type="button"
            variante="fantasma"
            className="!w-auto"
            aria-expanded={detalhes}
            onClick={() => setDetalhes((d) => !d)}
          >
            {detalhes ? "Esconder a conta" : "Como chegamos nesse número"}
          </Button>
        </div>
      )}

      {/* ---------- A conta (esquerda) e os acertos (direita) ---------- */}
      {detalhes && !form && (
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-16">
          <div className="flex min-w-0 flex-col gap-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-borda text-left text-muda">
                  <th className="py-2 pr-4 font-normal">Pessoa</th>
                  <th className="py-2 pr-4 text-right font-normal">Parte dela nos seus gastos</th>
                  <th className="py-2 pr-4 text-right font-normal">Sua parte nos gastos dela</th>
                  <th className="py-2 pr-4 text-right font-normal">Acertos</th>
                  <th className="py-2 text-right font-normal">Saldo</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {saldo.pares.map((p) => (
                  <tr key={p.chave} className="border-b border-borda/50">
                    <td className="py-2 pr-4 font-semibold text-grafite">{p.rotulo}</td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">{brl(p.aReceber)}</td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">{brl(p.aPagar)}</td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">{brl(p.acertos)}</td>
                    <td className="whitespace-nowrap py-2 text-right font-semibold text-grafite">
                      {Math.abs(p.saldo) < 0.005
                        ? "em dia"
                        : p.saldo > 0
                          ? `a receber ${brl(p.saldo)}`
                          : `a pagar ${brl(-p.saldo)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-sm text-muda">
              Em cada gasto dividido, a parte de cada pessoa vem da divisão
              combinada do mês em que o gasto conta, recalculada só entre quem
              participa dele. Acertos: o que você pagou à pessoa, menos o que
              recebeu dela. Saldo: o que você tem a receber dela ou a pagar a
              ela.
            </p>
            {saldo.fora.quantidade > 0 && saldo.desde && (
              <p className="text-sm text-muda">
                Os gastos antes de {nomeDoMes(saldo.desde)} de{" "}
                {saldo.desde.slice(0, 4)} não entram no saldo: ainda não havia
                divisão combinada.
              </p>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <p className="font-semibold text-grafite">Acertos registrados</p>
            {dados.acertos.length === 0 ? (
              <p className="text-sm text-muda">Nenhum acerto registrado ainda.</p>
            ) : (
              <ul className="flex flex-col text-sm">
                {dados.acertos.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-4 border-b border-borda/50 py-1.5"
                  >
                    <span>
                      <span className="mr-3 tabular-nums text-muda">
                        {dataCurta(a.data)}
                      </span>
                      {textoDoAcerto(a, membros, brl)}
                    </span>
                    {(a.de === eu || a.para === eu) && (
                      <Button
                        type="button"
                        variante="fantasma"
                        className="!w-auto !px-2 !py-1 text-sm"
                        carregando={ocupado === `apagar-${a.id}`}
                        onClick={() =>
                          executar(`apagar-${a.id}`, () => apagarAcerto(a.id), "Acerto apagado")
                        }
                      >
                        Apagar
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
