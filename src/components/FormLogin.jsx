import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { entrar } from "../services/perfil";
import { ROTAS } from "../utils/rotas";
import Input from "./input";
import CampoSenha from "./CampoSenha";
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
    try {
      await entrar(formData.email, formData.password);
    } catch {
      // Qualquer falha vira a mesma frase, que não diz se o e-mail tem conta
      setEnviando(false);
      setErro("E-mail ou senha inválidos.");
      return;
    }
    setEnviando(false);
    navigate(ROTAS.home);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2"
    >
      <h1 className="mb-4 text-[1.75rem] font-medium">Entrar</h1>
      <Input
        label="E-mail"
        type="email"
        name="email"
        required
        value={formData.email}
        onChange={handleChange}
      />
      <CampoSenha
        label="Senha"
        name="password"
        required
        value={formData.password}
        onChange={handleChange}
        erro={erro}
      />
      <Link
        to={ROTAS.redefinirSenha}
        className="my-2 text-sm text-secundaria hover:underline"
      >
        Esqueceu a senha?
      </Link>
      <Button type="submit" carregando={enviando}>
        Entrar
      </Button>
    </form>
  );
}
