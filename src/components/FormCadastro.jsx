import { useState } from "react";
import { supabase } from "../services/connectionLogin";
import { avaliarSenha } from "../utils/passwordStrenght";
import { dadosDoAceite } from "../utils/legal";
import { mensagemErroPerfil } from "../utils/perfil";
import Input from "./input";
import Button from "./button";
import CaixaAceite from "./CaixaAceite";

export default function FormCadastro() {
  const [formData, setFormData] = useState({
    completeName: "",
    email: "",
    password: "",
  });
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aceito, setAceito] = useState(false);
  const senha = avaliarSenha(formData.password);

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!senha.forte || !aceito) return;
    setEnviando(true);
    // O aceite dos termos vai junto do cadastro (ver utils/legal.js)
    const { error } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: {
        data: { Complete_Name: formData.completeName, ...dadosDoAceite() },
      },
    });
    setEnviando(false);
    setMensagem(
      error
        ? mensagemErroPerfil(error, "Não foi possível criar a conta. Tente de novo em alguns instantes.")
        : "Enviamos um link de confirmação para o seu e-mail.",
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2"
    >
      <h1 className="mb-4 text-[1.75rem] font-semibold">Criar conta</h1>
      <Input
        label="Nome completo"
        name="completeName"
        required
        value={formData.completeName}
        onChange={handleChange}
      />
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
        erro={
          formData.password && !senha.forte
            ? "Use 12+ caracteres, maiúscula, minúscula, número e símbolo"
            : ""
        }
      />
      <CaixaAceite marcado={aceito} onMudar={setAceito} />
      <Button
        type="submit"
        disabled={!senha.forte || !aceito}
        carregando={enviando}
        className="mt-2"
      >
        Criar conta
      </Button>
      {mensagem && <p className="text-sm text-muda">{mensagem}</p>}
    </form>
  );
}
