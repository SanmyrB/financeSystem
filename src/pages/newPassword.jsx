import { useState } from "react";
import { supabase } from "../services/connectionLogin";
import Input from "../components/input";
import Button from "../components/button";
import { avaliarSenha } from "../utils/passwordStrenght";
import { useNavigate } from "react-router-dom";
import TelaDeEntrada from "../components/TelaDeEntrada";

// onSenhaAlterada: libera o app da trava de recuperação (ver App.jsx)
const NewPassword = ({ onSenhaAlterada }) => {
  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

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
      // Com o fluxo PKCE (ver connectionLogin.js), o link só abre a sessão
      // no mesmo navegador em que a redefinição foi pedida
      setErro(
        "Não foi possível alterar a senha. O link pode ter expirado ou ter sido aberto em outro navegador: abra-o no mesmo navegador em que pediu a redefinição, ou peça um novo link.",
      );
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
