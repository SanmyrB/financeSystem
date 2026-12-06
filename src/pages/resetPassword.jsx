import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../services/connectionLogin";
import Input from "../components/input";
import Button from "../components/button";

const ResetPassword = () => {
  let navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
  });
  const [enviando, setEnviando] = useState(false);

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setEnviando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(
      formData.email,
      {
        redirectTo: window.location.origin + "/new-password",
      },
    );
    setEnviando(false);
    if (error) {
      console.error("Error resetting password:", error);
      return;
    }
    navigate("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="relative min-h-[416px] w-full max-w-3xl overflow-hidden rounded-2xl bg-cartao shadow-lg">
        <form
          onSubmit={handleResetPassword}
          className="flex flex-col gap-4 p-10"
        >
          <h1 className="mb-7 text-center text-3xl">Redefinição de Senha</h1>
          <Input
            label="Email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
          />
          <Button type="submit" carregando={enviando}>
            Redefinir Senha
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
