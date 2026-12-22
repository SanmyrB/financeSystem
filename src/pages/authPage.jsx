import { useState } from "react";
import FormLogin from "../components/FormLogin";
import FormCadastro from "../components/FormCadastro";
import TelaDeEntrada from "../components/TelaDeEntrada";
import { useAvisoDaEntrada } from "../hooks/useEntrada";

// Login e cadastro no mesmo lugar: o link de baixo troca o formulário
export default function AuthPage() {
  const [modoCadastro, setModoCadastro] = useState(false);
  // Aviso deixado por outra tela (ex.: "Sua conta foi apagada.")
  const aviso = useAvisoDaEntrada();

  return (
    <TelaDeEntrada aviso={aviso}>
      {modoCadastro ? <FormCadastro /> : <FormLogin />}
      <p className="mt-6 border-t border-borda/40 pt-5 text-sm text-muda">
        {modoCadastro ? "Já tem conta? " : "Ainda não tem conta? "}
        <button
          type="button"
          onClick={() => setModoCadastro((m) => !m)}
          className="rounded font-semibold text-ardosia underline underline-offset-4 hover:text-ardosia-forte focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
        >
          {modoCadastro ? "Entrar" : "Criar conta"}
        </button>
      </p>
    </TelaDeEntrada>
  );
}
