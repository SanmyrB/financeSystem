import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import FormLogin from "../components/FormLogin";
import FormCadastro from "../components/FormCadastro";
import Button from "../components/button";

const ANIMACAO = "transition-all duration-[600ms] ease-in-out";

export default function AuthPage({ inicioCadastro = false }) {
  const [modoCadastro, setModoCadastro] = useState(inicioCadastro);
  // Aviso deixado por outra tela (ex.: "Sua conta foi apagada.")
  const aviso = useLocation().state?.aviso;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      {aviso && (
        <p
          role="status"
          className="w-full max-w-3xl rounded-xl bg-salvia/60 px-4 py-3 text-sm text-grafite"
        >
          {aviso}
        </p>
      )}
      <div className="relative min-h-[560px] w-full max-w-3xl overflow-hidden rounded-2xl bg-cartao shadow-lg">
        <div
          inert={modoCadastro}
          className={`absolute inset-y-0 left-0 z-20 w-1/2 ${ANIMACAO}
            ${modoCadastro ? "translate-x-full opacity-0" : "opacity-100"}`}
        >
          <FormLogin />
        </div>

        <div
          inert={!modoCadastro}
          className={`absolute inset-y-0 left-0 w-1/2 ${ANIMACAO}
            ${modoCadastro ? "z-30 translate-x-full opacity-100" : "z-10 opacity-0"}`}
        >
          <FormCadastro />
        </div>

        <div
          className={`absolute inset-y-0 left-1/2 z-40 w-1/2 bg-ardosia text-cartao ${ANIMACAO}
            ${modoCadastro ? "-translate-x-full rounded-r-[90px]" : "rounded-l-[90px]"}`}
        >
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-4 px-10 text-center ${ANIMACAO}
              ${modoCadastro ? "pointer-events-none opacity-0" : "opacity-100"}`}
          >
            <h2 className="text-3xl text-cartao">Olá!</h2>
            <p>
              Ainda não tem conta? Cadastre-se e comece a organizar as finanças
              a dois.
            </p>
            <Button variante="contorno" onClick={() => setModoCadastro(true)}>
              Criar conta
            </Button>
          </div>

          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-4 px-10 text-center ${ANIMACAO}
              ${modoCadastro ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            <h2 className="text-3xl text-cartao">Bem-vindo de volta</h2>
            <p>Já tem conta? Entre para controlar visualizar suas finanças.</p>
            <Button variante="contorno" onClick={() => setModoCadastro(false)}>
              Entrar
            </Button>
          </div>
        </div>
      </div>
      <nav className="flex gap-4 text-sm text-muda">
        <Link to="/termos" className="hover:text-ardosia hover:underline">
          Termos de Uso
        </Link>
        <Link to="/privacidade" className="hover:text-ardosia hover:underline">
          Política de Privacidade
        </Link>
      </nav>
    </div>
  );
}
