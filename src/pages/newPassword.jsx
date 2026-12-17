import { useEffect, useState } from "react";
import { supabase } from "../services/connectionLogin";
import Input from "../components/input";
import Button from "../components/button";
import { avaliarSenha } from "../utils/passwordStrenght";
import { Link, useNavigate } from "react-router-dom";
import TelaDeEntrada from "../components/TelaDeEntrada";
import { mensagemErroPerfil } from "../utils/perfil";

// Com o fluxo PKCE (ver connectionLogin.js), o link só abre a sessão no
// mesmo navegador em que a redefinição foi pedida, e só uma vez
const LINK_NAO_ABRIU =
  "Este link não abriu aqui. Ele pode ter expirado, já ter sido usado ou ter sido aberto em outro navegador. Peça um novo link e abra-o no mesmo navegador em que fez o pedido.";

// onSenhaAlterada: libera o app da trava de recuperação (ver App.jsx)
const NewPassword = ({ onSenhaAlterada }) => {
  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  // Sem sessão, o link não serviu: avisa antes de a pessoa digitar a senha
  const [semSessao, setSemSessao] = useState(false);

  useEffect(() => {
    let ativo = true;
    // getSession espera o cliente terminar de ler o link
    supabase.auth.getSession().then(({ data }) => {
      if (ativo && !data.session) setSemSessao(true);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const senha = avaliarSenha(formData.password);

  let navigate = useNavigate();

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }
  async function handleNewPassword(e) {
    e.preventDefault();
    if (!senha.forte || formData.password !== formData.confirmPassword) return;
    setEnviando(true);
    setErro("");
    const { error } = await supabase.auth.updateUser({
      password: formData.password,
    });
    setEnviando(false);
    if (error) {
      // Senha igual à atual, senha recusada pelo servidor etc. dizem o
      // motivo; o resto (sessão perdida, link vencido) cai no aviso do link
      setErro(mensagemErroPerfil(error, LINK_NAO_ABRIU));
      return;
    }
    onSenhaAlterada?.();
    await supabase.auth.signOut();
    // A tela de login mostra o aviso (authPage.jsx)
    navigate("/", {
      state: { aviso: "Senha alterada. Entre com a senha nova." },
    });
  }

  // A sessão aberta pelo link só serve para trocar a senha: quem desiste sai
  async function handleVoltar() {
    await supabase.auth.signOut();
    navigate("/");
  }

  if (semSessao) {
    return (
      <TelaDeEntrada>
        <div className="flex flex-col gap-4">
          <h1 className="mb-2 text-[1.75rem] font-semibold">
            Crie uma senha nova
          </h1>
          <p role="alert" className="text-sm text-erro">
            {LINK_NAO_ABRIU}
          </p>
          <Link
            to="/reset-password"
            className="w-fit rounded text-sm font-semibold text-ardosia underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
          >
            Pedir um novo link
          </Link>
          <Link
            to="/"
            className="w-fit rounded text-sm font-semibold text-ardosia underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
          >
            Voltar para o login
          </Link>
        </div>
      </TelaDeEntrada>
    );
  }

  return (
    <TelaDeEntrada>
      <form className="flex flex-col gap-4" onSubmit={handleNewPassword}>
        <h1 className="mb-2 text-[1.75rem] font-semibold">
          Crie uma senha nova
        </h1>
        <Input
          label="Senha nova"
          type="password"
          name="password"
          value={formData.password}
          onChange={handleChange}
          required
          erro={
            formData.password && !senha.forte
              ? "Use 12+ caracteres, maiúscula, minúscula, número e símbolo"
              : ""
          }
        />
        <Input
          label="Confirmar senha"
          type="password"
          name="confirmPassword"
          value={formData.confirmPassword}
          onChange={handleChange}
          required
          erro={
            formData.confirmPassword &&
            formData.confirmPassword !== formData.password
              ? "As senhas não coincidem"
              : ""
          }
        />
        {erro && (
          <p role="alert" className="text-sm text-erro">
            {erro}
          </p>
        )}
        <Button type="submit" carregando={enviando}>
          Salvar senha nova
        </Button>
        <button
          type="button"
          onClick={handleVoltar}
          className="mt-2 w-fit rounded text-left text-sm font-semibold text-ardosia underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
        >
          Voltar para o login
        </button>
      </form>
    </TelaDeEntrada>
  );
};

export default NewPassword;
