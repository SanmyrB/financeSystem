import { useCallback, useEffect, useMemo, useState } from "react";
import { Lock, LockOpen, Pencil, Plus, X } from "lucide-react";
import Janela from "./Janela";
import Esqueleto from "./Esqueleto";
import Button from "./button";
import ModalCategoria from "./ModalCategoria";
import {
  atualizarCategoria,
  buscarCategorias,
} from "../services/searchCategory";
import {
  CLASSIFICACOES,
  classificacaoDe,
  mensagemDeErro,
} from "../utils/orcamento";

// Aviso verde (ok) ou vermelho (erro) com botão de fechar
function Aviso({ aviso, onFechar }) {
  if (!aviso) return null;
  return (
    <div
      role={aviso.tipo === "erro" ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm ${
        aviso.tipo === "erro"
          ? "bg-erro-fundo text-erro"
          : "bg-salvia/60 text-grafite"
      }`}
    >
      <span>{aviso.texto}</span>
      <button type="button" onClick={onFechar} aria-label="Fechar aviso">
        <X size={16} />
      </button>
    </div>
  );
}

// Lista de categorias numa janela (aberta pelo botão "Categorias" do
// Orçamento): criar, editar, desativar/reativar e marcar como privada.
// onMudou: avisa a página para recarregar o orçamento.
function Conteudo({ onMudou, onModal }) {
  const [categorias, setCategorias] = useState(null);
  const [mostrarInativas, setMostrarInativas] = useState(false);
  const [modal, setModal] = useState(null); // { categoria? } aberto
  const [avisoCat, setAvisoCat] = useState(null);
  const [versao, setVersao] = useState(0);
  const recarregar = useCallback(() => {
    setVersao((v) => v + 1);
    onMudou?.();
  }, [onMudou]);
  const fecharModal = useCallback(() => setModal(null), []);

  // Enquanto a janelinha de editar está aberta, o Esc fecha só ela
  useEffect(() => onModal(!!modal), [modal, onModal]);

  useEffect(() => {
    buscarCategorias()
      .then(setCategorias)
      .catch((err) =>
        setAvisoCat({ tipo: "erro", texto: mensagemDeErro(err) }),
      );
  }, [versao]);

  // Categorias por classificação, na ordem da página Orçamento
  const grupos = useMemo(() => {
    if (!categorias) return [];
    const visiveis = categorias.filter((c) => c.ativa || mostrarInativas);
    return CLASSIFICACOES.map((cl) => ({
      ...cl,
      itens: visiveis
        .filter((c) => classificacaoDe(c) === cl.valor)
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    })).filter((g) => g.itens.length > 0);
  }, [categorias, mostrarInativas]);
  const qtdInativas = categorias?.filter((c) => !c.ativa).length ?? 0;

  // Muda na tela na hora; se o banco recusar (ex.: não é o dono), volta
  async function mudarCategoria(id, campos) {
    const anterior = categorias;
    setAvisoCat(null);
    setCategorias((cs) =>
      cs.map((c) => (c.id === id ? { ...c, ...campos } : c)),
    );
    try {
      await atualizarCategoria(id, campos);
      onMudou?.();
    } catch (err) {
      setCategorias(anterior);
      setAvisoCat({ tipo: "erro", texto: mensagemDeErro(err) });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muda">
          {categorias
            ? `${categorias.length - qtdInativas} ativas`
            : "Carregando…"}
          {qtdInativas > 0 && (
            <label className="ml-4 inline-flex cursor-pointer items-center gap-2 text-grafite">
              <input
                type="checkbox"
                checked={mostrarInativas}
                onChange={(e) => setMostrarInativas(e.target.checked)}
                className="size-4 accent-ardosia"
              />
              Mostrar desativadas ({qtdInativas})
            </label>
          )}
        </p>
        <Button
          type="button"
          onClick={() => setModal({})}
          icon={<Plus size={16} />}
          className="!w-auto"
        >
          Nova categoria
        </Button>
      </div>
      <p className="-mt-2 text-xs text-muda">
        Privada: os lançamentos dela só aparecem para quem lançou (vale na
        Família).
      </p>

      <Aviso aviso={avisoCat} onFechar={() => setAvisoCat(null)} />

      {!categorias ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Esqueleto key={i} className="block h-11 w-full" />
          ))}
        </div>
      ) : grupos.length === 0 ? (
        <p className="rounded-xl bg-superficie p-6 text-center text-sm text-muda">
          Nenhuma categoria ainda. Crie a primeira em "Nova categoria".
        </p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-x-8 gap-y-5 md:grid-cols-2">
          {grupos.map((g) => (
            <div key={g.valor}>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muda">
                {g.rotulo === "Supérfluo" ? "Supérfluos" : g.rotulo}{" "}
                <span className="font-normal">({g.itens.length})</span>
              </h3>
              <ul className="divide-y divide-borda/40">
                {g.itens.map((c) => (
                  <li
                    key={c.id}
                    className={`flex items-center gap-2 py-2 ${
                      c.ativa ? "" : "opacity-60"
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate text-sm text-grafite">
                      {c.nome}
                      {!c.ativa && (
                        <span className="ml-2 rounded-full bg-nevoa px-2 py-0.5 text-xs text-muda">
                          desativada
                        </span>
                      )}
                    </span>

                    {/* Privada: liga/desliga direto na lista */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={c.privada}
                      onClick={() =>
                        mudarCategoria(c.id, { privada: !c.privada })
                      }
                      title={
                        c.privada
                          ? "Privada: clique para deixar visível"
                          : "Visível: clique para deixar privada"
                      }
                      className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        c.privada
                          ? "bg-latte text-grafite"
                          : "text-muda hover:bg-nevoa"
                      }`}
                    >
                      {c.privada ? (
                        <Lock size={14} />
                      ) : (
                        <LockOpen size={14} />
                      )}
                      <span className="hidden sm:inline">
                        {c.privada ? "Privada" : "Visível"}
                      </span>
                    </button>

                    {c.ativa ? (
                      <button
                        type="button"
                        onClick={() => setModal({ categoria: c })}
                        aria-label={`Editar ${c.nome}`}
                        className="shrink-0 rounded-full p-2 text-ardosia transition hover:bg-celeste/25"
                      >
                        <Pencil size={16} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          mudarCategoria(c.id, { ativa: true })
                        }
                        className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium text-ardosia transition hover:bg-celeste/25"
                      >
                        Reativar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <ModalCategoria
        aberto={!!modal}
        categoria={modal?.categoria}
        onFechar={fecharModal}
        onSalvo={recarregar}
      />
    </div>
  );
}

export default function JanelaCategorias({ aberto, onFechar, onMudou }) {
  const [editando, setEditando] = useState(false);
  const nada = useCallback(() => {}, []);
  return (
    <Janela
      aberto={aberto}
      titulo="Categorias"
      largura="max-w-3xl"
      onFechar={editando ? nada : onFechar}
    >
      <Conteudo onMudou={onMudou} onModal={setEditando} />
    </Janela>
  );
}
