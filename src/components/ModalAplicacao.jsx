import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Button from "./button";
import Seletor from "./Seletor";
import { atualizarAplicacao, criarAplicacao } from "../services/investimentos";
import {
  CLASSES,
  LIQUIDEZ,
  ORDEM_CLASSES,
  ehCotas,
  mensagemDeErro,
  podeSerReserva,
} from "../utils/investimentos";
import { avisar } from "../utils/avisos";

const CAMPO =
  "h-11 w-full appearance-auto rounded-lg border border-borda bg-superficie px-3.5 text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

function Campo({ label, dica, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-grafite">{label}</span>
      {children}
      {dica && <span className="text-xs text-muda">{dica}</span>}
    </div>
  );
}

const inicial = (a) => ({
  classe: a?.classe ?? "renda_fixa",
  nome: a?.nome ?? "",
  codigo: a?.codigo ?? "",
  instituicao: a?.instituicao ?? "",
  rentabilidade: a?.rentabilidade ?? "",
  liquidez: a?.liquidez ?? "diaria",
  vencimento: a?.vencimento ?? "",
});

// Nova aplicação ou edição (aplicacao vem preenchida).
// A classe não muda depois de criada: ela define como os movimentos são lidos.
export default function ModalAplicacao({
  aberto,
  onFechar,
  onSalvo,
  aplicacao,
}) {
  const editando = !!aplicacao;
  const [form, setForm] = useState(() => inicial(aplicacao));
  const [confirmar, setConfirmar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const [abertoAntes, setAbertoAntes] = useState(aberto);
  const [aplAntes, setAplAntes] = useState(aplicacao);
  if (aberto !== abertoAntes || aplicacao !== aplAntes) {
    setAbertoAntes(aberto);
    setAplAntes(aplicacao);
    if (aberto) {
      setForm(inicial(aplicacao));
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

  const cotas = ehCotas(form.classe);
  const mudar = (e) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  async function salvar(e) {
    e.preventDefault();
    if (!form.nome.trim()) return setErro("Dê um nome para a aplicação.");
    setSalvando(true);
    setErro("");
    const limpo = (v) => (v.trim() ? v.trim() : null);
    const campos = {
      nome: form.nome.trim(),
      codigo: cotas ? (limpo(form.codigo)?.toUpperCase() ?? null) : null,
      instituicao: limpo(form.instituicao),
      rentabilidade: cotas ? null : limpo(form.rentabilidade),
      liquidez: cotas ? null : form.liquidez,
      vencimento:
        form.classe === "renda_fixa" && form.vencimento
          ? form.vencimento
          : null,
    };
    try {
      if (editando) await atualizarAplicacao(aplicacao.id, campos);
      else await criarAplicacao({ ...campos, classe: form.classe });
      avisar(editando ? "Alterações salvas" : "Aplicação criada");
      onSalvo?.();
      onFechar();
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setSalvando(false);
    }
  }

  // Desativa (ativa) ou reativa (já desativada, mas ainda com dinheiro)
  const inativa = editando && aplicacao.ativa === false;
  async function mudarAtiva() {
    setSalvando(true);
    try {
      await atualizarAplicacao(aplicacao.id, { ativa: inativa });
      avisar(inativa ? "Aplicação reativada" : "Aplicação desativada");
      onSalvo?.();
      onFechar();
    } catch (err) {
      setErro(mensagemDeErro(err));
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
        className="max-h-[95vh] w-full max-w-lg overflow-y-auto overflow-x-hidden rounded-t-2xl bg-cartao p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-ardosia">
            {editando ? "Editar aplicação" : "Nova aplicação"}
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
          <Campo
            label="Classe"
            dica={editando ? "A classe não muda depois de criada." : null}
          >
            <div className="grid grid-cols-3 gap-1.5">
              {ORDEM_CLASSES.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={editando}
                  onClick={() => setForm((p) => ({ ...p, classe: c }))}
                  className={`rounded-lg border px-2 py-2 text-sm transition disabled:cursor-not-allowed ${
                    form.classe === c
                      ? "border-ardosia bg-ardosia font-semibold text-cartao"
                      : "border-borda text-grafite hover:border-ardosia disabled:opacity-40"
                  }`}
                >
                  {CLASSES[c].rotulo}
                </button>
              ))}
            </div>
          </Campo>

          <div
            className={`grid gap-3 ${cotas ? "grid-cols-[8rem_1fr]" : "grid-cols-1"}`}
          >
            {cotas && (
              <Campo label="Código">
                <input
                  name="codigo"
                  placeholder={form.classe === "cripto" ? "BTC" : "MXRF11"}
                  value={form.codigo}
                  onChange={mudar}
                  className={CAMPO}
                />
              </Campo>
            )}
            <Campo label="Nome">
              <input
                name="nome"
                placeholder={cotas ? "Ex.: Maxi Renda" : "Ex.: CDB Santander"}
                value={form.nome}
                onChange={mudar}
                required
                autoFocus
                className={CAMPO}
              />
            </Campo>
          </div>

          <Campo label={cotas ? "Corretora / exchange" : "Banco / instituição"}>
            <input
              name="instituicao"
              placeholder={cotas ? "Ex.: Nu Invest" : "Ex.: Santander"}
              value={form.instituicao}
              onChange={mudar}
              className={CAMPO}
            />
          </Campo>

          {!cotas && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Rentabilidade">
                  <input
                    name="rentabilidade"
                    placeholder="100% do CDI"
                    value={form.rentabilidade}
                    onChange={mudar}
                    className={CAMPO}
                  />
                </Campo>
                <Campo label="Liquidez">
                  <Seletor
                    name="liquidez"
                    value={form.liquidez}
                    onChange={mudar}
                  >
                    {Object.entries(LIQUIDEZ).map(([v, r]) => (
                      <option key={v} value={v}>
                        {r}
                      </option>
                    ))}
                  </Seletor>
                </Campo>
              </div>
              {form.classe === "renda_fixa" && (
                <Campo label="Vencimento (opcional)">
                  <input
                    type="date"
                    name="vencimento"
                    value={form.vencimento}
                    onChange={mudar}
                    className={CAMPO}
                  />
                </Campo>
              )}
              <p className="rounded-lg bg-nevoa px-3 py-2 text-sm text-muda">
                {podeSerReserva(form)
                  ? "🛟 Pode guardar a reserva de emergência (renda fixa com liquidez diária ou D+1)."
                  : "Não entra na reserva de emergência: ela só aceita renda fixa com liquidez diária ou D+1."}
              </p>
            </>
          )}
          {cotas && (
            <p className="text-sm text-muda">
              Cotas e preço médio vêm das compras que você lançar em “Novo
              aporte”. Renda variável não entra em metas.
            </p>
          )}

          {erro && <p className="text-sm text-erro">{erro}</p>}

          {confirmar && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
              <span>
                Desativar? Ela some da página quando não tiver mais dinheiro
                nela.
              </span>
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
                  onClick={mudarAtiva}
                  disabled={salvando}
                  className="font-semibold"
                >
                  Sim, desativar
                </button>
              </div>
            </div>
          )}

          <div className="mt-2 flex gap-3">
            {editando && inativa && (
              <button
                type="button"
                onClick={mudarAtiva}
                disabled={salvando}
                className="inline-flex w-full items-center justify-center rounded-lg border border-ardosia px-4 py-2.5 font-semibold text-ardosia transition hover:bg-celeste/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Reativar
              </button>
            )}
            {editando && !inativa && (
              <button
                type="button"
                onClick={() => setConfirmar(true)}
                disabled={confirmar || salvando}
                className="inline-flex w-full items-center justify-center rounded-lg border border-erro px-4 py-2.5 font-semibold text-erro transition hover:bg-erro-fundo focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Desativar
              </button>
            )}
            <Button type="button" variante="secundario" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" carregando={salvando}>
              {editando ? "Salvar alterações" : "Criar aplicação"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
