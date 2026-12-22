import { supabase } from "./connectionLogin";
import { comConfirmacao, verificarCodigo } from "./doisFatores";
import { temDoisFatores } from "../utils/doisFatores";
import { dadosDoAceite } from "../utils/legal";
import { CHAVES, apagarLocalSe } from "../utils/armazenamento";
import { ROTAS } from "../utils/rotas";
import { nomeDoPerfil } from "../utils/texto";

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
    nome: nomeDoPerfil(perfil, user),
    doisFatores: temDoisFatores(user),
  };
}

// Sai da conta neste navegador. O resto vem do evento SIGNED_OUT (App.jsx
// apaga as respostas da configuração inicial; services/cache.js, o cache) e
// das guardas das rotas, que levam para a entrada.
export const sair = () => supabase.auth.signOut();

// ---------- Entrada (login, cadastro, termos e senha nova) ----------

// Com a verificação em duas etapas ativada, a sessão nasce sem o código e o
// App mostra a tela dele (utils/doisFatores.js)
export async function entrar(email, senha) {
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  });
  if (error) throw error;
}

// O aceite dos termos vai junto do cadastro (utils/legal.js). A conta só
// abre depois do clique no link de confirmação do e-mail.
export async function criarConta({ nome, email, senha }) {
  const { error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: { data: { Complete_Name: nome, ...dadosDoAceite() } },
  });
  if (error) throw error;
}

// Quem já tinha conta aceita a versão nova dos termos. O Supabase devolve a
// sessão atualizada (USER_UPDATED) e o App sai da tela de aceite sozinho.
export async function aceitarTermos() {
  const { error } = await supabase.auth.updateUser({ data: dadosDoAceite() });
  if (error) throw error;
}

// "Esqueceu a senha?": o link do e-mail abre a tela de senha nova. Para não
// revelar quem tem conta, a tela diz o mesmo com ou sem conta.
export async function pedirLinkDeSenha(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + ROTAS.novaSenha,
  });
  if (error) throw error;
}

// Senha nova de quem abriu o link de "Esqueceu a senha?" (a sessão do link
// não tem a senha atual para conferir, ao contrário de trocarSenha)
export async function salvarSenhaNova(senha) {
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) throw error;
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
    { emailRedirectTo: `${window.location.origin}${ROTAS.configuracoes}` },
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

// Chaves do app no navegador ligadas à pessoa (as que levam o id: espaço
// ativo, tutoriais...) e o convite pendente. As do aparelho (tema, olho)
// ficam: não são da conta (utils/armazenamento.js).
function apagarDadosLocais(usuarioId) {
  apagarLocalSe(
    (chave) =>
      chave === CHAVES.convitePendente ||
      (!!usuarioId && chave.includes(usuarioId)),
  );
}
