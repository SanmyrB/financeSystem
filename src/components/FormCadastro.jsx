import { useState } from "react";
import { criarConta } from "../services/perfil";
import { REGRA_DA_SENHA, avaliarSenha } from "../utils/passwordStrenght";
import { mensagemErroPerfil } from "../utils/perfil";
import Input from "./input";
import CampoSenha from "./CampoSenha";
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
    try {
      await criarConta({
        nome: formData.completeName,
        email: formData.email,
        senha: formData.password,
      });
      setMensagem("Enviamos um link de confirmação para o seu e-mail.");
    } catch (error) {
      console.error(error);
      setMensagem(
        mensagemErroPerfil(
          error,
          "Não foi possível criar a conta. Tente de novo em alguns instantes.",
        ),
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2"
    >
      <h1 className="mb-4 text-[1.75rem] font-medium">Criar conta</h1>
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
      <CampoSenha
        label="Senha"
        name="password"
        required
        value={formData.password}
        onChange={handleChange}
        erro={
          formData.password && !senha.forte
            ? `Use ${REGRA_DA_SENHA}`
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
