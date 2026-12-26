import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CircleAlert } from "lucide-react";
import Button from "./button";
import Esqueleto from "./Esqueleto";
import FaixaDeErro from "./FaixaDeErro";
import useAcao from "../hooks/useAcao";
import useMembros from "../hooks/useMembros";
import useMoeda from "../hooks/useMoeda";
import { escolherEspaco, espacoIndividual } from "../services/espacoAtivo";
import { mensagemFamilia } from "../services/familia";
import {
  apagarAcerto,
  buscarDadosDoSaldo,
  registrarAcerto,
} from "../services/saldoDaCasa";
import {
  ZERADO,
  fraseDoSaldo,
  primeiroAcerto,
  quemNaoLancou,
  saldoPorPar,
  sugestaoDeAcerto,
  textoDoAcerto,
  validarAcerto,
} from "../utils/divisao";
import { dataBR, hojeISO, mesPorExtenso } from "../utils/datas";
import { paraNumero, paraTexto } from "../utils/numero";
import { ROTAS } from "../utils/rotas";

// A faixa de erro deste quadro é mais compacta que a padrão
const ERRO_COMPACTO = "!rounded-lg !px-3 !py-2";

// A casa com a divisão combinada e nada no saldo ainda (prévia 23): o
// caminho para o primeiro acerto, em vez de "Você está em dia com a casa".
// O botão troca para "Eu" e abre Transações, onde fica o Importar extrato.
// inicio: utils/divisao.js, primeiroAcerto
function PrimeiroAcerto({ inicio }) {
  const navigate = useNavigate();
  const [indo, setIndo] = useState(false);

  async function irParaTransacoes() {
    setIndo(true);
    try {
      await escolherEspaco(await espacoIndividual());
      navigate(ROTAS.transacoes);
    } catch (err) {
      console.error(err);
      setIndo(false);
    }
  }

  const passos = [
    [
      "Em “Eu”, abra Transações e clique em Importar extrato.",
      `Escolha o OFX ou o CSV do banco, desde ${inicio.desde}.`,
    ],
    [
      "Na revisão, ponha os gastos da casa nas categorias que vocês dividem.",
      "Eles aparecem aqui sozinhos, sem a descrição.",
    ],
    [
      "As compras no cartão de crédito vão à mão,",
      "em Nova transação: a fatura do cartão não se importa.",
    ],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-2xl font-semibold text-grafite">{inicio.frase}</p>
        <p className="mt-1 max-w-prose text-sm text-muda">{inicio.linha}</p>
      </div>
      {inicio.passos && (
        <>
          <ol className="flex max-w-3xl flex-col gap-2.5">
            {passos.map(([forte, resto], i) => (
              <li key={forte} className="flex items-start gap-2.5">
                <span
                  aria-hidden
                  className="grid size-6 shrink-0 place-items-center rounded-full border border-borda text-xs font-semibold text-muda"
                >
                  {i + 1}
                </span>
                <span>
                  <strong className="font-semibold text-grafite">{forte}</strong>{" "}
                  {resto}
                </span>
              </li>
            ))}
          </ol>
          {inicio.fora && <p className="text-sm text-muda">{inicio.fora}</p>}
          <Button
            type="button"
            className="!w-auto self-start"
            carregando={indo}
            onClick={irParaTransacoes}
          >
            Ir para as minhas Transações
            <ArrowRight size={17} aria-hidden />
          </Button>
        </>
      )}
    </div>
  );
}

// Saldo da casa no Início da Família: quem deve a quem entre você e cada
// pessoa, a conta e os acertos (utils/divisao.js, saldoPorPar). Os gastos
// são os que cada um divide (supabase/familia-janela.sql). O acerto é um
// registro na Família: não mexe nas contas pessoais de ninguém.
// familia: { id, membros } (useEspacos); versao: muda quando o Início
// grava algo (um gasto novo muda o saldo).
export default function SaldoDaCasa({ familia, versao = 0 }) {
  const membros = familia.membros;
  const { brl, oculto } = useMoeda();
  const { eu, nomeDe, chave } = useMembros(membros, "");
  // Um erro só na tela: o da leitura ou o da última ação
  const { ocupado, erro, setErro, executar } = useAcao(mensagemFamilia);
  // undefined: carregando
  const [dados, setDados] = useState(undefined);
  const [recarga, setRecarga] = useState(0);
  const [detalhes, setDetalhes] = useState(false);
  // { de, para, valor, data } enquanto registra um acerto
  const [form, setForm] = useState(null);

  useEffect(() => {
    let ativo = true;
    buscarDadosDoSaldo(familia.id)
      .then((lidos) => ativo && setDados(lidos))
      .catch((err) => {
        console.error(err);
        if (ativo) setErro(mensagemFamilia(err));
      });
    return () => {
      ativo = false;
    };
  }, [familia.id, chave, versao, recarga, setErro]);

  const saldo = useMemo(
    () => (dados ? saldoPorPar(dados, membros) : null),
    [dados, membros],
  );
  const hoje = hojeISO();
  // Quem passou o mês anterior sem lançar gasto da casa (prévia 24)
  const faltas = useMemo(
    () => (dados ? quemNaoLancou(dados, membros, hoje) : []),
    [dados, membros, hoje],
  );

  // Deu certo: lê o saldo de novo
  async function gravar(qual, acao, aviso) {
    const ok = await executar(qual, acao, aviso);
    if (ok) setRecarga((v) => v + 1);
    return ok;
  }

  function abrirForm() {
    const s = sugestaoDeAcerto(saldo, membros);
    // Com o olho fechado, o valor não aparece no campo
    setForm({ ...s, valor: oculto ? "" : paraTexto(s.valor), data: hoje });
    setErro("");
  }

  async function registrar(e) {
    e.preventDefault();
    const acerto = { ...form, valor: paraNumero(form.valor) };
    const problema = validarAcerto(acerto, eu, hoje);
    if (problema) return setErro(problema);
    const ok = await gravar(
      "registrar",
      () => registrarAcerto(familia.id, acerto),
      "Acerto registrado",
    );
    if (ok) setForm(null);
  }

  if (erro && dados === undefined)
    return <FaixaDeErro className={ERRO_COMPACTO}>{erro}</FaixaDeErro>;
  if (dados === undefined)
    return (
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-8 w-80" />
        <Esqueleto className="h-5 w-full max-w-xl" />
      </div>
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
          to={ROTAS.configuracoes}
          className="font-semibold text-ardosia underline underline-offset-4"
        >
          Configurações › Família
        </Link>
        .
      </p>
    );

  // Nada no saldo ainda: o caminho para o primeiro acerto, sem "Registrar
  // acerto" nem a conta (que estaria toda em zero)
  const inicio = primeiroAcerto(saldo, hoje.slice(0, 7));
  if (inicio) return <PrimeiroAcerto inicio={inicio} />;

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

      {faltas.map((f) => (
        <p key={f.id} className="flex max-w-3xl items-start gap-2.5 text-sm text-muda">
          <CircleAlert size={18} className="mt-0.5 shrink-0 text-ardosia" aria-hidden />
          <span>
            <strong className="font-semibold text-grafite">{f.titulo}</strong>{" "}
            {f.detalhe}
          </span>
        </p>
      ))}

      <FaixaDeErro className={ERRO_COMPACTO}>{erro}</FaixaDeErro>

      {/* ---------- Registrar um acerto ---------- */}
      {form ? (
        <form onSubmit={registrar} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm">
              Quem pagou
              <select
                value={form.de}
                onChange={(e) => setForm((f) => ({ ...f, de: e.target.value }))}
                className="campo campo-pequeno bg-cartao"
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
                className="campo campo-pequeno bg-cartao"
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
                className="campo campo-pequeno bg-cartao text-right tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Data
              <input
                type="date"
                max={hoje}
                value={form.data}
                onChange={(e) => setForm((f) => ({ ...f, data: e.target.value }))}
                className="campo campo-pequeno bg-cartao"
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
                      {Math.abs(p.saldo) < ZERADO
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
                Os gastos antes de {mesPorExtenso(saldo.desde)} não entram no
                saldo: ainda não havia divisão combinada.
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
                        {dataBR(a.data)}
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
                          gravar(`apagar-${a.id}`, () => apagarAcerto(a.id), "Acerto apagado")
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
