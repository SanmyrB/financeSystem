import { useState } from "react";
import { supabase } from "../services/connectionLogin";
import { avaliarSenha } from "../utils/passwordStrenght";
import Input from "./input";
import Button from "./button";

export default function FormCadastro() {
  const [formData, setFormData] = useState({
    completeName: "",
    email: "",
    password: "",
  });
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const senha = avaliarSenha(formData.password);

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!senha.forte) return;
    setEnviando(true);
    const { error } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: { data: { Complete_Name: formData.completeName } },
    });
    setEnviando(false);
    setMensagem(
      error
        ? error.message
        : "Enviamos um link de confirmação para o seu email.",
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full flex-col justify-center gap-2 px-10"
    >
      <h1 className="mb-4 text-3xl">Criar conta</h1>
      <Input
        label="Nome completo"
        name="completeName"
        required
        value={formData.completeName}
        onChange={handleChange}
      />
      <Input
        label="Email"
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
        erro={
          formData.password && !senha.forte
            ? "Use 12+ caracteres, maiúscula, minúscula, número e símbolo"
            : ""
        }
      />
      <Button
        type="submit"
        disabled={!senha.forte}
        carregando={enviando}
        className="mt-2"
      >
        Criar conta
      </Button>
      {mensagem && <p className="text-sm text-muda">{mensagem}</p>}
    </form>
  );
}
