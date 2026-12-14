import { useState } from "react";
import { supabase } from "../services/connectionLogin";
import Input from "../components/input";
import Button from "../components/button";
import { avaliarSenha } from "../utils/passwordStrenght";
import { useNavigate } from "react-router-dom";

// onSenhaAlterada: libera o app da trava de recuperação (ver App.jsx)
const NewPassword = ({ onSenhaAlterada }) => {
  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  });
  const [enviando, setEnviando] = useState(false);

  const senha = avaliarSenha(formData.password);

  let navigate = useNavigate();

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }
  async function handleNewPassword(e) {
    e.preventDefault();
    if (!senha.forte || formData.password !== formData.confirmPassword) return;
    setEnviando(true);
    const { error } = await supabase.auth.updateUser({
      password: formData.password,
    });
    setEnviando(false);
    if (error) {
      // Com o fluxo PKCE (ver connectionLogin.js), o link só abre a sessão
      // no mesmo navegador em que a redefinição foi pedida
      alert(
        "Não foi possível alterar a senha. O link pode ter expirado ou ter sido aberto em outro navegador: abra-o no mesmo navegador em que pediu a redefinição, ou peça um novo link.",
      );
      return;
    }
    onSenhaAlterada?.();
    alert("Senha alterada!");
    await supabase.auth.signOut();
    navigate("/");
  }

  // A sessão aberta pelo link só serve para trocar a senha: quem desiste sai
  async function handleVoltar() {
    await supabase.auth.signOut();
    navigate("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="relative min-h-[416px] w-full max-w-3xl overflow-hidden rounded-2xl bg-cartao shadow-lg">
        <form className="flex flex-col gap-4 p-10" onSubmit={handleNewPassword}>
          <h1 className="mb-7 text-center text-3xl">Crie uma senha nova</h1>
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
          <Button type="submit" carregando={enviando}>
            Salvar senha nova
          </Button>
          <button
            type="button"
            onClick={handleVoltar}
            className="my-2 text-left text-sm text-ardosia hover:underline"
          >
            Voltar para o login
          </button>
        </form>
      </div>
    </div>
  );
};

export default NewPassword;
