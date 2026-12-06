import { useCallback, useEffect, useMemo, useState } from "react";
import { Lock, LockOpen, Pencil, Plus, X } from "lucide-react";
import Cabecalho from "../components/Cabecalho";
import Esqueleto from "../components/Esqueleto";
import Input from "../components/input";
import Button from "../components/button";
import ModalCategoria from "../components/ModalCategoria";
import EscolhaTema from "../components/EscolhaTema";
import {
  buscarPerfil,
  salvarNome,
  trocarEmail,
  trocarSenha,
} from "../services/perfil";
import {
  atualizarCategoria,
  buscarCategorias,
} from "../services/searchCategory";
import {
  CLASSIFICACOES,
  classificacaoDe,
  mensagemDeErro,
} from "../utils/orcamento";
import {
  emailValido,
  mensagemErroPerfil,
  validarTrocaSenha,
} from "../utils/perfil";

const SENHA_VAZIA = { atual: "", nova: "", confirmar: "" };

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

const SettingsPage = ({ session }) => {
  // ---------- Perfil ----------
  const [perfil, setPerfil] = useState(null);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState(SENHA_VAZIA);
  const [salvando, setSalvando] = useState(null); // "nome" | "email" | "senha"
  const [avisoPerfil, setAvisoPerfil] = useState(null);

  // ---------- Categorias ----------
  const [categorias, setCategorias] = useState(null);
  const [mostrarInativas, setMostrarInativas] = useState(false);
  const [modal, setModal] = useState(null); // { categoria? } aberto
  const [avisoCat, setAvisoCat] = useState(null);
  const [versao, setVersao] = useState(0);
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  const fecharModal = useCallback(() => setModal(null), []);

  useEffect(() => {
    buscarPerfil()
      .then((p) => {
        setPerfil(p);
        setNome(p.nome);
        setEmail(p.email);
      })
      .catch((err) =>
        setAvisoPerfil({ tipo: "erro", texto: mensagemErroPerfil(err) }),
      );
  }, []);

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

  // ---------- Ações do perfil ----------
  async function executar(qual, acao, ok) {
    setSalvando(qual);
    setAvisoPerfil(null);
    try {
      await acao();
      setAvisoPerfil({ tipo: "ok", texto: ok });
      return true;
    } catch (err) {
      setAvisoPerfil({ tipo: "erro", texto: mensagemErroPerfil(err) });
      return false;
    } finally {
      setSalvando(null);
    }
  }

  async function gravarNome(e) {
    e.preventDefault();
    const n = nome.trim();
    if (!n)
      return setAvisoPerfil({ tipo: "erro", texto: "Informe o seu nome." });
    const ok = await executar(
      "nome",
      () => salvarNome(perfil.id, n),
      "Nome atualizado.",
    );
    if (ok) setPerfil((p) => ({ ...p, nome: n }));
  }

  async function gravarEmail(e) {
    e.preventDefault();
    const novo = email.trim().toLowerCase();
    if (!emailValido(novo))
      return setAvisoPerfil({
        tipo: "erro",
        texto: "Esse e-mail não é válido.",
      });
    const ok = await executar(
      "email",
      () => trocarEmail(novo),
      `Enviamos um link de confirmação para ${novo}. A troca vale depois que você clicar nele.`,
    );
    if (ok) setPerfil((p) => ({ ...p, emailNovo: novo }));
  }

  async function gravarSenha(e) {
    e.preventDefault();
    const erro = validarTrocaSenha(senha);
    if (erro) return setAvisoPerfil({ tipo: "erro", texto: erro });
    const ok = await executar(
      "senha",
      () => trocarSenha(perfil.email, senha.atual, senha.nova),
      "Senha alterada.",
    );
    if (ok) setSenha(SENHA_VAZIA);
  }

  // ---------- Ações das categorias ----------
  // Muda na tela na hora; se o banco recusar (ex.: não é o dono), volta
  async function mudarCategoria(id, campos) {
    const anterior = categorias;
    setAvisoCat(null);
    setCategorias((cs) =>
      cs.map((c) => (c.id === id ? { ...c, ...campos } : c)),
    );
    try {
      await atualizarCategoria(id, campos);
    } catch (err) {
      setCategorias(anterior);
      setAvisoCat({ tipo: "erro", texto: mensagemDeErro(err) });
    }
  }

  const mudouNome = perfil && nome.trim() !== perfil.nome;
  const mudouEmail =
    perfil && email.trim().toLowerCase() !== perfil.email.toLowerCase();

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho
        titulo="Configurações"
        subtitulo="Seu perfil, a aparência e as categorias do sistema."
        session={session}
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
        {/* ---------------- Perfil ---------------- */}
        <section className="flex flex-col gap-5 rounded-2xl bg-cartao p-4 shadow-sm md:p-6">
          <h2 className="text-lg font-semibold">Perfil</h2>
          <Aviso aviso={avisoPerfil} onFechar={() => setAvisoPerfil(null)} />

          {!perfil ? (
            <div className="flex flex-col gap-4">
              <Esqueleto className="block h-11 w-full" />
              <Esqueleto className="block h-11 w-full" />
              <Esqueleto className="block h-32 w-full" />
            </div>
          ) : (
            <>
              <form onSubmit={gravarNome} className="flex items-end gap-3">
                <div className="flex-1">
                  <Input
                    label="Nome"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    autoComplete="name"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={!mudouNome}
                  carregando={salvando === "nome"}
                  className="mb-1.5 !w-auto"
                >
                  Salvar
                </Button>
              </form>

              <form onSubmit={gravarEmail} className="flex flex-col">
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <Input
                      label="E-mail"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={!mudouEmail}
                    carregando={salvando === "email"}
                    className="mb-1.5 !w-auto"
                  >
                    Trocar
                  </Button>
                </div>
                {perfil.emailNovo && (
                  <p className="text-xs text-muda">
                    Aguardando confirmação de{" "}
                    <strong className="text-grafite">{perfil.emailNovo}</strong>
                    . Até lá o login continua com {perfil.email}.
                  </p>
                )}
              </form>

              <form
                onSubmit={gravarSenha}
                className="flex flex-col gap-1 border-t border-borda/50 pt-4"
              >
                <h3 className="text-base font-semibold">Trocar senha</h3>
                <Input
                  label="Senha atual"
                  type="password"
                  value={senha.atual}
                  onChange={(e) =>
                    setSenha((s) => ({ ...s, atual: e.target.value }))
                  }
                  autoComplete="current-password"
                />
                <Input
                  label="Nova senha"
                  type="password"
                  value={senha.nova}
                  onChange={(e) =>
                    setSenha((s) => ({ ...s, nova: e.target.value }))
                  }
                  autoComplete="new-password"
                  ajuda="12+ caracteres, com maiúscula, minúscula, número e símbolo."
                />
                <Input
                  label="Confirmar nova senha"
                  type="password"
                  value={senha.confirmar}
                  onChange={(e) =>
                    setSenha((s) => ({ ...s, confirmar: e.target.value }))
                  }
                  autoComplete="new-password"
                  erro={
                    senha.confirmar && senha.confirmar !== senha.nova
                      ? "As senhas não coincidem"
                      : ""
                  }
                />
                <Button
                  type="submit"
                  disabled={!senha.atual || !senha.nova}
                  carregando={salvando === "senha"}
                  className="mt-2 sm:!w-auto sm:self-start"
                >
                  Trocar senha
                </Button>
              </form>
            </>
          )}
        </section>

        {/* ---------------- Aparência ---------------- */}
        <section className="flex flex-col gap-4 rounded-2xl bg-cartao p-4 shadow-sm md:p-6">
          <div>
            <h2 className="text-lg font-semibold">Aparência</h2>
            <p className="text-sm text-muda">Tema claro ou escuro.</p>
          </div>
          <EscolhaTema />
        </section>
        </div>

        {/* ---------------- Categorias ---------------- */}
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl bg-cartao p-4 shadow-sm md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              Categorias{" "}
              {categorias && (
                <span className="text-sm font-normal text-muda">
                  ({categorias.length - qtdInativas} ativas)
                </span>
              )}
            </h2>
            <div className="flex items-center gap-4">
              {qtdInativas > 0 && (
                <label className="flex cursor-pointer items-center gap-2 text-sm text-grafite">
                  <input
                    type="checkbox"
                    checked={mostrarInativas}
                    onChange={(e) => setMostrarInativas(e.target.checked)}
                    className="size-4 accent-ardosia"
                  />
                  Mostrar desativadas ({qtdInativas})
                </label>
              )}
              <Button
                type="button"
                onClick={() => setModal({})}
                icon={<Plus size={16} />}
                className="!w-auto"
              >
                Nova
              </Button>
            </div>
          </div>
          <p className="-mt-2 text-xs text-muda">
            O valor orçado de cada uma fica na página Orçamento. Privada: os
            lançamentos dela só aparecem para quem lançou (vale no modo casal).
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
              Nenhuma categoria ainda. Crie a primeira em "Nova".
            </p>
          ) : (
            <div className="flex flex-col gap-5">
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
        </section>
      </div>

      <ModalCategoria
        aberto={!!modal}
        categoria={modal?.categoria}
        onFechar={fecharModal}
        onSalvo={recarregar}
      />
    </div>
  );
};

export default SettingsPage;
