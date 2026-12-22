import { useState } from "react";
import { pedirLinkDeSenha } from "../services/perfil";
import Input from "../components/input";
import Button from "../components/button";
import TelaDeEntrada from "../components/TelaDeEntrada";
import { useIrParaEntrada } from "../hooks/useEntrada";
import { mensagemErroPerfil } from "../utils/perfil";
import { ROTAS } from "../utils/rotas";

const ResetPassword = () => {
  const irParaEntrada = useIrParaEntrada();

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
    try {
      await pedirLinkDeSenha(formData.email);
    } catch (error) {
      console.error(error);
      setEnviando(false);
      setErro(
        mensagemErroPerfil(
          error,
          "Não foi possível enviar o link. Tente de novo em alguns instantes.",
        ),
      );
      return;
    }
    setEnviando(false);
    irParaEntrada(
      "Se esse e-mail tiver conta no A Par, enviamos um link para criar uma senha nova. Confira também a caixa de spam.",
    );
  }

  return (
    <TelaDeEntrada>
      <form onSubmit={handleResetPassword} className="flex flex-col gap-4">
        <h1 className="text-[1.75rem] font-medium">Redefinir senha</h1>
        <p className="mb-2 text-sm text-muda">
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
        <a
          href={ROTAS.entrada}
          className="mt-2 w-fit rounded text-sm font-semibold text-ardosia underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
        >
          Voltar para o login
        </a>
      </form>
    </TelaDeEntrada>
  );
};

export default ResetPassword;
