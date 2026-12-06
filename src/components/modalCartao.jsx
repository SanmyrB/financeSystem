import { useState, useEffect } from "react";
import { X } from "lucide-react";
import Button from "./button";
import {
  atualizarCartao,
  buscarCarteiras,
  criarCartao,
} from "../services/searchCards";

// Mesmo visual do ModalTransacao
const CAMPO =
  "h-11 w-full appearance-auto rounded-lg border border-borda bg-superficie px-3.5 text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

function Campo({ label, children, className = "" }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-sm font-medium text-grafite">{label}</span>
      {children}
    </div>
  );
}

// Formulário vazio (novo) ou preenchido com o cartão (edição)
const inicial = (cartao) => ({
  nome: cartao?.nome ?? "",
  limite:
    cartao?.limite != null
      ? Number(cartao.limite).toFixed(2).replace(".", ",")
      : "",
  dia_fechamento: cartao?.dia_fechamento ?? "",
  dia_vencimento: cartao?.dia_vencimento ?? "",
  carteira_pagamento_id: cartao?.carteira_pagamento_id ?? "",
});

// "1.234,56" -> 1234.56 | "" -> null
const paraNumero = (v) => {
  const t = String(v).trim();
  if (!t) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

const paraDia = (v) => {
  const n = parseInt(v, 10);
  return n >= 1 && n <= 31 ? n : null;
};

// cartao (opcional): quando vem, o modal edita esse cartão
export default function ModalCartao({ aberto, onFechar, onSalvo, cartao }) {
  const editando = !!cartao;
  const [form, setForm] = useState(() => inicial(cartao));
  // Desativar pede uma segunda confirmação
  const [confirmarDesativar, setConfirmarDesativar] = useState(false);
  const [carteiras, setCarteiras] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Ao abrir (ou trocar de cartão): preenche o formulário
  const [abertoAntes, setAbertoAntes] = useState(aberto);
  const [cartaoAntes, setCartaoAntes] = useState(cartao);
  if (aberto !== abertoAntes || cartao !== cartaoAntes) {
    setAbertoAntes(aberto);
    setCartaoAntes(cartao);
    if (aberto) {
      setForm(inicial(cartao));
      setErro("");
      setConfirmarDesativar(false);
    }
  }

  useEffect(() => {
    if (!aberto) return;
    buscarCarteiras().then(setCarteiras).catch(console.error);

    const esc = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  const mudar = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  async function salvar(e) {
    e.preventDefault();
    const limite = paraNumero(form.limite);
    const fechamento = paraDia(form.dia_fechamento);
    const vencimento = paraDia(form.dia_vencimento);

    if (!form.nome.trim()) return setErro("Dê um nome para o cartão.");
    if (Number.isNaN(limite) || limite < 0) return setErro("Limite inválido.");
    if (!fechamento || !vencimento)
      return setErro("Informe os dias de fechamento e vencimento (1 a 31).");

    setSalvando(true);
    setErro("");
    try {
      const campos = {
        nome: form.nome.trim(),
        limite,
        dia_fechamento: fechamento,
        dia_vencimento: vencimento,
        carteira_pagamento_id: form.carteira_pagamento_id
          ? Number(form.carteira_pagamento_id)
          : null,
      };
      if (editando) await atualizarCartao(cartao.id, campos);
      else await criarCartao(campos);
      onSalvo?.();
      onFechar();
    } catch (err) {
      console.error(err);
      setErro(
        err?.code === "23505"
          ? "Já existe um cartão com esse nome."
          : "Não foi possível salvar. Tente novamente.",
      );
    } finally {
      setSalvando(false);
    }
  }

  // Desativar: o cartão some da carteira, mas o histórico de compras fica
  async function desativar() {
    setSalvando(true);
    setErro("");
    try {
      await atualizarCartao(cartao.id, { ativo: false });
      onSalvo?.();
      onFechar();
    } catch (err) {
      console.error(err);
      setErro("Não foi possível desativar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      onClick={onFechar}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className="max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-cartao p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-ardosia">
            {editando ? "Editar cartão" : "Novo cartão"}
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
          <Campo label="Nome do cartão">
            <input
              name="nome"
              placeholder="Ex.: Santander Free"
              value={form.nome}
              onChange={mudar}
              required
              autoFocus
              className={CAMPO}
            />
          </Campo>

          <Campo label="Limite (R$)">
            <input
              name="limite"
              inputMode="decimal"
              placeholder="0,00"
              value={form.limite}
              onChange={mudar}
              className={CAMPO}
            />
          </Campo>

          <div className="grid grid-cols-2 items-start gap-3">
            <Campo label="Fecha no dia">
              <input
                type="number"
                name="dia_fechamento"
                min={1}
                max={31}
                value={form.dia_fechamento}
                onChange={mudar}
                required
                className={CAMPO}
              />
            </Campo>
            <Campo label="Vence no dia">
              <input
                type="number"
                name="dia_vencimento"
                min={1}
                max={31}
                value={form.dia_vencimento}
                onChange={mudar}
                required
                className={CAMPO}
              />
            </Campo>
          </div>

          <Campo label="Fatura paga com">
            <select
              name="carteira_pagamento_id"
              value={form.carteira_pagamento_id}
              onChange={mudar}
              className={CAMPO}
            >
              <option value="">Escolher depois</option>
              {carteiras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </Campo>

          {erro && <p className="text-sm text-red-500 dark:text-red-400">{erro}</p>}

          {editando &&
            (confirmarDesativar ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
                <span>Desativar este cartão? O histórico continua salvo.</span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setConfirmarDesativar(false)}
                    className="font-medium text-grafite"
                  >
                    Não
                  </button>
                  <button
                    type="button"
                    onClick={desativar}
                    disabled={salvando}
                    className="font-semibold"
                  >
                    Sim, desativar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmarDesativar(true)}
                className="self-start text-sm font-medium text-erro hover:underline"
              >
                Desativar cartão
              </button>
            ))}

          <div className="mt-2 flex gap-3">
            <Button type="button" variante="secundario" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" carregando={salvando}>
              Salvar
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
