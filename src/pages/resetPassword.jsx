import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../services/connectionLogin";
import Input from "../components/input";
import Button from "../components/button";
import { mensagemErroPerfil } from "../utils/perfil";

const ResetPassword = () => {
  let navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    const { error } = await supabase.auth.resetPasswordForEmail(
      formData.email,
      {
        redirectTo: window.location.origin + "/new-password",
      },
    );
    setEnviando(false);
    if (error) {
      setErro(
        mensagemErroPerfil(error, "Não foi possível enviar o link. Tente novamente."),
      );
      return;
    }
    // A tela de login mostra o aviso (authPage.jsx)
    navigate("/", {
      state: {
        aviso:
          "Se esse e-mail tiver conta no A Par, enviamos um link para criar uma senha nova. Confira também a caixa de spam.",
      },
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="relative min-h-[416px] w-full max-w-3xl overflow-hidden rounded-2xl bg-cartao shadow-lg">
        <form
          onSubmit={handleResetPassword}
          className="flex flex-col gap-4 p-10"
        >
          <h1 className="text-center text-3xl">Redefinir senha</h1>
          <p className="mb-3 text-center text-sm text-muda">
            Informe o e-mail da sua conta. Enviamos um link para você criar uma
            senha nova.
          </p>
          <Input
            label="E-mail"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
            erro={erro}
          />
          <Button type="submit" carregando={enviando}>
            Enviar link
          </Button>
          <a href="/" className="my-2 text-sm text-ardosia hover:underline">
            Voltar para o login
          </a>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
