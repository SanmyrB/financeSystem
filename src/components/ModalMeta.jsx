import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Button from "./button";
import Seletor from "./Seletor";
import { atualizarMeta, criarMeta } from "../services/investimentos";
import { mensagemDeErro, paraNumero } from "../utils/investimentos";
import useMoeda from "../hooks/useMoeda";
import { avisar } from "../utils/avisos";

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const CAMPO =
  "h-11 w-full appearance-auto rounded-lg border border-borda bg-superficie px-3.5 text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

const ICONES = ["🛟", "✈️", "🚗", "🏠", "🎓", "💍", "🎁", "💻", "🩺", "🌴"];

function Campo({ label, dica, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-grafite">{label}</span>
      {children}
      {dica && <span className="text-xs text-muda">{dica}</span>}
    </div>
  );
}

const inicial = (m, podeReserva) => ({
  tipo: m?.tipo ?? (podeReserva ? "reserva" : "valor"),
  nome: m?.nome ?? (podeReserva ? "Reserva de emergência" : ""),
  icone: m?.icone ?? (podeReserva ? "🛟" : "✈️"),
  valor_alvo:
    m?.valor_alvo != null
      ? Number(m.valor_alvo).toFixed(2).replace(".", ",")
      : "",
  meses_reserva: String(m?.meses_reserva ?? 6),
  prazo_mes: m?.prazo ? m.prazo.slice(5, 7) : "", // "01".."12"
  prazo_ano: m?.prazo ? m.prazo.slice(0, 4) : "",
});

// Nova meta ou edição. Reserva de emergência: alvo = meses × gasto médio
// (gasto vem calculado da página). Só uma reserva ativa por vez.
// semReserva: só meta de valor fixo (Família, components/MetasDaFamilia.jsx)
export default function ModalMeta({
  aberto,
  onFechar,
  onSalvo,
  meta,
  temReserva,
  gasto,
  semReserva = false,
}) {
  // O gasto médio vem do banco: some com o olho fechado (hooks/useMoeda.js)
  const { brl } = useMoeda();
  const editando = !!meta;
  const podeReserva =
    !semReserva && (editando ? meta.tipo === "reserva" : !temReserva);
  const [form, setForm] = useState(() => inicial(meta, podeReserva));
  const [confirmar, setConfirmar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const [abertoAntes, setAbertoAntes] = useState(aberto);
  const [metaAntes, setMetaAntes] = useState(meta);
  if (aberto !== abertoAntes || meta !== metaAntes) {
    setAbertoAntes(aberto);
    setMetaAntes(meta);
    if (aberto) {
      setForm(inicial(meta, podeReserva));
      setErro("");
      setConfirmar(false);
    }
  }

  useEffect(() => {
    if (!aberto) return;
    const esc = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  const reserva = form.tipo === "reserva";
  const meses = Number(form.meses_reserva);
  const mudar = (e) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  // Anos do prazo: deste ano até +15 (mantém o ano salvo, se for anterior).
  const anoAtual = new Date().getFullYear();
  const anos = Array.from({ length: 16 }, (_, i) => String(anoAtual + i));
  if (form.prazo_ano && !anos.includes(form.prazo_ano))
    anos.unshift(form.prazo_ano);
  const temPrazo = !!(form.prazo_mes || form.prazo_ano);

  async function salvar(e) {
    e.preventDefault();
    if (!form.nome.trim()) return setErro("Dê um nome para a meta.");
    const alvo = paraNumero(form.valor_alvo);
    if (!reserva && !(alvo > 0)) return setErro("Informe o valor da meta.");
    if (reserva && !(Number.isInteger(meses) && meses >= 1 && meses <= 24))
      return setErro("Use de 1 a 24 meses.");

    const temMes = !!form.prazo_mes;
    const temAno = !!form.prazo_ano;
    if (temMes !== temAno)
      return setErro("Escolha o mês e o ano do prazo, ou deixe sem prazo.");

    const campos = {
      nome: form.nome.trim(),
      icone: form.icone || null,
      tipo: form.tipo,
      valor_alvo: reserva ? null : alvo,
      meses_reserva: reserva ? meses : null,
      prazo: temMes ? `${form.prazo_ano}-${form.prazo_mes}-01` : null,
    };
    setSalvando(true);
    setErro("");
    try {
      if (editando) await atualizarMeta(meta.id, campos);
      else await criarMeta(campos);
      avisar(editando ? "Alterações salvas" : "Meta criada");
      onSalvo?.();
      onFechar();
    } catch (err) {
      setErro(
        mensagemDeErro(err, "salvar", {
          23505:
            'Já existe uma meta com esse nome, talvez encerrada. As encerradas ficam em "Metas encerradas", no fim da página, e podem ser reativadas. Ou use outro nome.',
        }),
      );
    } finally {
      setSalvando(false);
    }
  }

  async function encerrar() {
    setSalvando(true);
    try {
      await atualizarMeta(meta.id, { ativa: false });
      avisar("Meta encerrada");
      onSalvo?.();
      onFechar();
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setSalvando(false);
    }
  }

  const alternador = (ativo) =>
    `rounded-lg px-2 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
      ativo ? "bg-ardosia text-cartao" : "text-muda hover:text-ardosia"
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[95vh] w-full max-w-lg overflow-y-auto overflow-x-hidden rounded-t-2xl bg-cartao p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-medium text-ardosia">
            {editando ? "Editar meta" : "Nova meta"}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="rounded-full p-1 text-muda hover:bg-nevoa"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={salvar} className="flex flex-col gap-4">
          {semReserva && !editando ? null : editando ? (
            <p className="text-sm text-muda">
              Tipo:{" "}
              <span className="font-medium text-grafite">
                {reserva ? "Reserva de emergência" : "Valor fixo"}
              </span>{" "}
              (não muda depois de criada)
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-superficie p-1">
                <button
                  type="button"
                  className={alternador(!reserva)}
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      tipo: "valor",
                      nome: p.nome === "Reserva de emergência" ? "" : p.nome,
                      icone: p.icone === "🛟" ? "✈️" : p.icone,
                    }))
                  }
                >
                  Valor fixo
                </button>
                <button
                  type="button"
                  disabled={!podeReserva}
                  className={alternador(reserva)}
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      tipo: "reserva",
                      nome: p.nome || "Reserva de emergência",
                      icone: "🛟",
                    }))
                  }
                >
                  Reserva de emergência
                </button>
              </div>
              {!podeReserva && (
                <span className="text-sm text-muda">
                  Você já tem uma reserva de emergência ativa. Para criar outra,
                  encerre a atual.
                </span>
              )}
            </div>
          )}

          <Campo label="Ícone">
            <div
              className="flex flex-wrap gap-1.5"
              role="radiogroup"
              aria-label="Ícone"
            >
              {ICONES.map((i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={form.icone === i}
                  onClick={() => setForm((p) => ({ ...p, icone: i }))}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg border text-lg transition ${
                    form.icone === i
                      ? "border-ardosia bg-celeste/40"
                      : "border-borda hover:border-ardosia"
                  }`}
                >
                  {i}
                </button>
              ))}
            </div>
          </Campo>

          <Campo label="Nome">
            <input
              name="nome"
              value={form.nome}
              onChange={mudar}
              required
              autoFocus
              className={CAMPO}
            />
          </Campo>

          {reserva ? (
            <>
              <Campo label="Quantos meses de gasto guardar">
                <input
                  type="number"
                  name="meses_reserva"
                  min={1}
                  max={24}
                  value={form.meses_reserva}
                  onChange={mudar}
                  className={CAMPO}
                />
              </Campo>
              <div className="flex flex-col gap-1 rounded-xl bg-nevoa p-3 text-sm">
                {gasto?.media ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-muda">
                        Gasto médio ({gasto.qtdMeses}{" "}
                        {gasto.qtdMeses === 1
                          ? "mês fechado"
                          : "meses fechados"}
                        )
                      </span>
                      <span className="tabular-nums">{brl(gasto.media)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muda">
                        Alvo hoje ({meses || 0} × {brl(gasto.media)})
                      </span>
                      <span className="font-semibold tabular-nums">
                        {brl((meses || 0) * gasto.media)}
                      </span>
                    </div>
                  </>
                ) : (
                  <span className="text-muda">
                    Ainda não há mês fechado com gastos para calcular o alvo.
                  </span>
                )}
                <p className="mt-1 text-sm text-muda">
                  Inclui o que foi pago com VA/VR/VT. O alvo se recalcula todo
                  mês, com a média dos últimos 6 meses fechados.
                </p>
              </div>
            </>
          ) : (
            <Campo label="Valor da meta (R$)">
              <input
                name="valor_alvo"
                inputMode="decimal"
                placeholder="0,00"
                value={form.valor_alvo}
                onChange={mudar}
                className={CAMPO}
              />
            </Campo>
          )}

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-grafite">
                Prazo (opcional)
              </span>
              {temPrazo && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({ ...p, prazo_mes: "", prazo_ano: "" }))
                  }
                  className="text-xs font-medium text-secundaria hover:underline"
                >
                  Tirar prazo
                </button>
              )}
            </div>
            <div className="grid grid-cols-[1fr_8rem] gap-2">
              <Seletor
                name="prazo_mes"
                value={form.prazo_mes}
                onChange={mudar}
                aria-label="Mês do prazo"
              >
                <option value="">Sem prazo</option>
                {MESES.map((nome, i) => (
                  <option key={nome} value={String(i + 1).padStart(2, "0")}>
                    {nome}
                  </option>
                ))}
              </Seletor>
              <Seletor
                name="prazo_ano"
                value={form.prazo_ano}
                onChange={mudar}
                aria-label="Ano do prazo"
              >
                <option value="">Ano</option>
                {anos.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Seletor>
            </div>
            <span className="text-sm text-muda">
              Com prazo, a meta sugere quanto aportar por mês e entra no orçado
              de Investimentos.
            </span>
          </div>

          {erro && <p className="text-sm text-erro">{erro}</p>}

          {confirmar && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
              <span>Encerrar a meta? O dinheiro continua nas aplicações.</span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmar(false)}
                  className="font-medium text-grafite"
                >
                  Não
                </button>
                <button
                  type="button"
                  onClick={encerrar}
                  disabled={salvando}
                  className="font-semibold"
                >
                  Sim, encerrar
                </button>
              </div>
            </div>
          )}

          <div className="mt-2 flex gap-3">
            {editando && (
              <button
                type="button"
                onClick={() => setConfirmar(true)}
                disabled={confirmar || salvando}
                className="inline-flex w-full items-center justify-center rounded-lg border border-erro px-4 py-2.5 font-semibold text-erro transition hover:bg-erro-fundo focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Encerrar meta
              </button>
            )}
            <Button type="button" variante="secundario" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" carregando={salvando}>
              {editando ? "Salvar alterações" : "Criar meta"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
