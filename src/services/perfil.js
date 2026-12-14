import { supabase } from "./connectionLogin";
import { comConfirmacao, verificarCodigo } from "./doisFatores";
import { temDoisFatores } from "../utils/doisFatores";

// ---------- Perfil (Meu perfil, no menu da conta) ----------

// { id, email, nome, emailNovo, doisFatores } do usuário logado.
// emailNovo: troca de e-mail pedida e ainda não confirmada.
// doisFatores: tem app autenticador confirmado (aí senha e conta pedem o código)
export async function buscarPerfil() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  const user = data.user;

  const { data: perfil, error: erroPerfil } = await supabase
    .from("perfis")
    .select("nome")
    .eq("id", user.id)
    .maybeSingle();
  if (erroPerfil) throw erroPerfil;

  return {
    id: user.id,
    email: user.email,
    emailNovo: user.new_email ?? null,
    nome: perfil?.nome ?? user.user_metadata?.Complete_Name ?? "",
    doisFatores: temDoisFatores(user),
  };
}

// O nome fica em dois lugares: na tabela perfis (banco) e no cadastro do
// login (Complete_Name, que o cabeçalho usa para o "Olá, ...")
export async function salvarNome(id, nome) {
  const { error } = await supabase.from("perfis").update({ nome }).eq("id", id);
  if (error) throw error;
  const { error: erroAuth } = await supabase.auth.updateUser({
    data: { Complete_Name: nome },
  });
  if (erroAuth) throw erroAuth;
}

// O Supabase manda um link para o e-mail atual e outro para o novo ("Secure
// email change", ligado no painel); a troca só vale depois dos dois cliques.
// Assim, quem tiver só a sessão não consegue pôr o próprio e-mail na conta.
export async function trocarEmail(email) {
  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: `${window.location.origin}/home/configuracoes` },
  );
  if (error) throw error;
}

// Confere a senha atual (entrando de novo) antes de trocar. Essa conferência
// roda no navegador e serve para dar a mensagem certa; quem garante é o
// servidor: a senha atual vai junto em current_password, e o Supabase a
// confere quando "Require current password when updating" está ligado
// (Authentication > Providers > Email). Sem isso, quem tivesse só a sessão
// trocaria a senha chamando updateUser direto.
// codigo: só para quem tem verificação em duas etapas. O login de conferência
// nasce em aal1, e o código o leva de volta a aal2 antes de trocar a senha.
export async function trocarSenha(email, senhaAtual, senhaNova, codigo) {
  const trocar = async () => {
    const { error: erroAtual } = await supabase.auth.signInWithPassword({
      email,
      password: senhaAtual,
    });
    if (erroAtual) {
      const e = new Error("senha_atual_errada");
      e.code = "senha_atual_errada";
      throw e;
    }
    if (codigo !== undefined) await verificarCodigo(codigo);
    const { error } = await supabase.auth.updateUser({
      password: senhaNova,
      current_password: senhaAtual,
    });
    if (error) throw error;
  };
  return codigo !== undefined ? comConfirmacao(trocar) : trocar();
}

// Apaga a conta (LGPD, direito de eliminação). Entra de novo com a senha e,
// na sequência, chama apagar_minha_conta (supabase/lgpd-excluir-conta.sql),
// que só aceita um login por senha dos últimos minutos: quem tiver só a
// sessão, sem a senha, não consegue apagar a conta de outra pessoa.
// codigo: só para quem tem verificação em duas etapas (o banco também exige)
export async function apagarConta(email, senha, codigo) {
  const apagar = async () => {
    const { data: login, error: erroSenha } =
      await supabase.auth.signInWithPassword({ email, password: senha });
    if (erroSenha) {
      const e = new Error("senha_atual_errada");
      e.code = "senha_atual_errada";
      throw e;
    }
    if (codigo !== undefined) await verificarCodigo(codigo);
    const { error } = await supabase.rpc("apagar_minha_conta");
    if (error) throw error;

    // A conta não existe mais: limpa a sessão só neste navegador (o servidor
    // já a invalidou) e o que o app guardou dela aqui
    await supabase.auth.signOut({ scope: "local" });
    apagarDadosLocais(login.user?.id);
  };
  return codigo !== undefined ? comConfirmacao(apagar) : apagar();
}

// Chaves do app no navegador ligadas à pessoa (espaço ativo, tutoriais,
// convite pendente). O tema fica: é do aparelho, não da conta.
function apagarDadosLocais(usuarioId) {
  try {
    Object.keys(localStorage)
      .filter(
        (chave) =>
          chave === "convite_pendente" ||
          (usuarioId && chave.includes(usuarioId)),
      )
      .forEach((chave) => localStorage.removeItem(chave));
  } catch {
    // sem localStorage: nada foi guardado
  }
}
