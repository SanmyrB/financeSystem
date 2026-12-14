import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../services/connectionLogin";
import Input from "./input";
import Button from "./button";

export default function FormLogin() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword(formData);
    setEnviando(false);
    if (error) {
      setErro("E-mail ou senha inválidos.");
      return;
    }
    navigate("/home");
  }

  async function handleForgotPassword(e) {
    e.preventDefault();
    navigate("/reset-password");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full flex-col justify-center gap-2 px-10"
    >
      <h1 className="mb-4 text-3xl">Entrar</h1>
      <Input
        label="E-mail"
        type="email"
        name="email"
        required
        value={formData.email}
        onChange={handleChange}
      />
      <Input
        label="Senha"
        type="password"
        name="password"
        required
        value={formData.password}
        onChange={handleChange}
        erro={erro}
      />
      <a
        href="#"
        onClick={handleForgotPassword}
        className="my-2 text-sm text-secundaria hover:underline"
      >
        Esqueceu a senha?
      </a>
      <Button type="submit" carregando={enviando}>
        Entrar
      </Button>
    </form>
  );
}
