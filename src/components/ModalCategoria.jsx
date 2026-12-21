import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { X } from "lucide-react";
import Button from "./button";
import { atualizarCategoria, criarCategoria } from "../services/searchCategory";
import {
  CLASSIFICACOES,
  camposDaClassificacao,
  classificacaoDe,
  mensagemDeErro,
} from "../utils/orcamento";
import { avisar } from "../utils/avisos";

// Mesmo visual do ModalCarteira
const CAMPO =
  "h-11 w-full appearance-auto rounded-lg border border-borda bg-superficie px-3.5 text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

function Campo({ label, dica, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-grafite">{label}</span>
      {children}
      {dica && <span className="text-xs text-muda">{dica}</span>}
    </div>
  );
}

const inicial = (categoria) => ({
  nome: categoria?.nome ?? "",
  classificacao: categoria ? classificacaoDe(categoria) : "essencial",
  privada: categoria?.privada ?? false,
});

// Na Família só há categorias de saída, e nenhuma é privada (os gastos
// vêm das categorias pessoais divididas, supabase/familia-janela-migracao.sql)
const CLASSES_DA_FAMILIA = CLASSIFICACOES.filter((c) => c.tipo === "saida");

// categoria (opcional): quando vem, o modal edita essa categoria
export default function ModalCategoria({
  aberto,
  onFechar,
  onSalvo,
  categoria,
}) {
  const editando = !!categoria;
  // Os espaços vêm de pages/home.jsx
  const naFamilia = !!useOutletContext()?.naFamilia;
  const [form, setForm] = useState(() => inicial(categoria));
  const [confirmarDesativar, setConfirmarDesativar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Ao abrir (ou trocar de categoria): preenche o formulário
  const [abertoAntes, setAbertoAntes] = useState(aberto);
  const [categoriaAntes, setCategoriaAntes] = useState(categoria);
  if (aberto !== abertoAntes || categoria !== categoriaAntes) {
    setAbertoAntes(aberto);
    setCategoriaAntes(categoria);
    if (aberto) {
      setForm(inicial(categoria));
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
    const { name, value, type, checked } = e.target;
    setForm((p) => ({ ...p, [name]: type === "checkbox" ? checked : value }));
  };

  async function gravar(campos, aviso) {
    setSalvando(true);
    setErro("");
    try {
      if (editando) await atualizarCategoria(categoria.id, campos);
      else await criarCategoria(campos);
      avisar(aviso ?? (editando ? "Alterações salvas" : "Categoria criada"));
      onSalvo?.();
      onFechar();
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setSalvando(false);
    }
  }

  function salvar(e) {
    e.preventDefault();
    if (!form.nome.trim()) return setErro("Dê um nome para a categoria.");
    gravar({
      nome: form.nome.trim(),
      privada: form.privada,
      ...camposDaClassificacao(form.classificacao),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-cartao p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-medium text-ardosia">
            {editando ? "Editar categoria" : "Nova categoria"}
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
          <Campo label="Nome">
            <input
              name="nome"
              placeholder="Ex.: Academia"
              value={form.nome}
              onChange={mudar}
              required
              autoFocus
              className={CAMPO}
            />
          </Campo>

          <Campo
            label="Classificação"
            dica="Fixo: não muda de mês para mês. Essencial: precisa, mas o valor varia. Supérfluo: dá para cortar."
          >
            <select
              name="classificacao"
              value={form.classificacao}
              onChange={mudar}
              className={CAMPO}
            >
              {(naFamilia ? CLASSES_DA_FAMILIA : CLASSIFICACOES).map((c) => (
                <option key={c.valor} value={c.valor}>
                  {c.rotulo}
                </option>
              ))}
            </select>
          </Campo>

          {!naFamilia && (
            <label className="flex cursor-pointer items-start gap-2 text-sm text-grafite">
              <input
                type="checkbox"
                name="privada"
                checked={form.privada}
                onChange={mudar}
                className="mt-0.5 size-4 accent-ardosia"
              />
              <span>
                Categoria privada
                <span className="block text-xs text-muda">
                  Os lançamentos dela ficam só com você, e ela não pode ser
                  dividida com a Família.
                </span>
              </span>
            </label>
          )}

          {erro && <p className="text-sm text-erro">{erro}</p>}

          {editando &&
            (!categoria.ativa ? (
              <button
                type="button"
                onClick={() => gravar({ ativa: true }, "Categoria reativada")}
                disabled={salvando}
                className="self-start text-sm font-medium text-secundaria hover:underline"
              >
                Reativar categoria
              </button>
            ) : confirmarDesativar ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
                <span>
                  Desativar? Os lançamentos antigos continuam com ela.
                </span>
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
                    onClick={() => gravar({ ativa: false }, "Categoria desativada")}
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
                Desativar categoria
              </button>
            ))}

          <div className="mt-2 flex gap-3">
            <Button type="button" variante="secundario" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" carregando={salvando}>
              {editando ? "Salvar alterações" : "Criar categoria"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
