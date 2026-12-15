import { useState, useEffect } from "react";
import { X } from "lucide-react";
import Button from "./button";
import { paraNumero } from "../utils/numero";
import {
  atualizarCarteira,
  cartoesPagosPelaCarteira,
  criarCarteira,
} from "../services/searchCards";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

// Mesmo visual do ModalCartao
const CAMPO =
  "h-11 w-full appearance-auto rounded-lg border border-borda bg-superficie px-3.5 text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

// Tipos aceitos pelo banco (carteiras.tipo)
const TIPOS_CARTEIRA = [
  { valor: "conta_corrente", rotulo: "Conta corrente" },
  { valor: "beneficio", rotulo: "Benefício (VA/VR)" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "investimento", rotulo: "Investimento" },
  { valor: "fundo_reserva", rotulo: "Fundo de reserva" },
];

function Campo({ label, dica, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-grafite">{label}</span>
      {children}
      {dica && <span className="text-xs text-muda">{dica}</span>}
    </div>
  );
}

// Formulário vazio (nova) ou preenchido com a carteira (edição)
const inicial = (carteira) => ({
  nome: carteira?.nome ?? "",
  tipo: carteira?.tipo ?? "conta_corrente",
  saldo_inicial:
    carteira?.saldo_inicial != null
      ? Number(carteira.saldo_inicial).toFixed(2).replace(".", ",")
      : "",
});


// carteira (opcional): quando vem, o modal edita essa carteira
export default function ModalCarteira({ aberto, onFechar, onSalvo, carteira }) {
  const editando = !!carteira;
  const [form, setForm] = useState(() => inicial(carteira));
  // Desativar pede uma segunda confirmação
  const [confirmarDesativar, setConfirmarDesativar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Ao abrir (ou trocar de carteira): preenche o formulário
  const [abertoAntes, setAbertoAntes] = useState(aberto);
  const [carteiraAntes, setCarteiraAntes] = useState(carteira);
  if (aberto !== abertoAntes || carteira !== carteiraAntes) {
    setAbertoAntes(aberto);
    setCarteiraAntes(carteira);
    if (aberto) {
      setForm(inicial(carteira));
      setErro("");
      setConfirmarDesativar(false);
    }
  }

  useEffect(() => {
    if (!aberto) return;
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
    const saldo = paraNumero(form.saldo_inicial) ?? 0; // vazio = 0

    if (!form.nome.trim()) return setErro("Dê um nome para a carteira.");
    if (Number.isNaN(saldo)) return setErro("Saldo inicial inválido.");

    setSalvando(true);
    setErro("");
    try {
      const campos = {
        nome: form.nome.trim(),
        tipo: form.tipo,
        saldo_inicial: saldo,
      };
      if (editando) await atualizarCarteira(carteira.id, campos);
      else await criarCarteira(campos);
      avisar(editando ? "Alterações salvas" : "Carteira criada");
      onSalvo?.();
      onFechar();
    } catch (err) {
      console.error(err);
      setErro(
        mensagemDoErro(err, "salvar", {
          23505: "Já existe uma carteira com esse nome.",
        }),
      );
    } finally {
      setSalvando(false);
    }
  }

  // Desativar: a carteira some da página, mas os lançamentos ficam.
  // Não deixa desativar se ela paga a fatura de algum cartão ativo.
  async function desativar() {
    setSalvando(true);
    setErro("");
    try {
      const cartoes = await cartoesPagosPelaCarteira(carteira.id);
      if (cartoes.length > 0) {
        setConfirmarDesativar(false);
        setErro(
          `Esta carteira paga a fatura de ${cartoes
            .map((c) => c.nome)
            .join(", ")}. Troque a carteira no cartão antes de desativar.`,
        );
        return;
      }
      await atualizarCarteira(carteira.id, { ativa: false });
      avisar("Carteira desativada");
      onSalvo?.();
      onFechar();
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err, "desativar"));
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
            {editando ? "Editar carteira" : "Nova carteira"}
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
          <Campo label="Nome da carteira">
            <input
              name="nome"
              placeholder="Ex.: Santander"
              value={form.nome}
              onChange={mudar}
              required
              autoFocus
              className={CAMPO}
            />
          </Campo>

          <Campo label="Tipo">
            <select
              name="tipo"
              value={form.tipo}
              onChange={mudar}
              className={CAMPO}
            >
              {TIPOS_CARTEIRA.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.rotulo}
                </option>
              ))}
            </select>
          </Campo>

          <Campo
            label="Saldo inicial (R$)"
            dica="Quanto tinha nela antes do primeiro lançamento no app. O saldo atual é calculado a partir daqui."
          >
            <input
              name="saldo_inicial"
              inputMode="decimal"
              placeholder="0,00"
              value={form.saldo_inicial}
              onChange={mudar}
              className={CAMPO}
            />
          </Campo>

          {erro && <p className="text-sm text-erro">{erro}</p>}

          {editando &&
            (confirmarDesativar ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
                <span>Desativar esta carteira? Os lançamentos continuam.</span>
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
                Desativar carteira
              </button>
            ))}

          <div className="mt-2 flex gap-3">
            <Button type="button" variante="secundario" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" carregando={salvando}>
              {editando ? "Salvar alterações" : "Criar carteira"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
