import { Link } from "react-router-dom";
import { dataDaVersao } from "../utils/legal";

// Moldura das páginas públicas de Termos de Uso e Política de Privacidade
export default function DocumentoLegal({ titulo, children }) {
  return (
    <div className="flex min-h-screen justify-center p-4 sm:py-10">
      <article className="w-full max-w-3xl rounded-2xl bg-cartao p-6 text-grafite shadow-lg sm:p-10">
        <Link to="/" className="text-sm text-ardosia hover:underline">
          ← Voltar para o A Par
        </Link>
        <h1 className="mt-4 text-3xl">{titulo}</h1>
        <p className="mt-1 text-sm text-muda">
          Versão de {dataDaVersao()}
        </p>
        <div className="mt-6 flex flex-col gap-6 leading-relaxed">{children}</div>
        <nav className="mt-10 flex flex-wrap gap-x-4 gap-y-1 border-t border-borda/50 pt-4 text-sm">
          <Link to="/termos" className="text-ardosia hover:underline">
            Termos de Uso
          </Link>
          <Link to="/privacidade" className="text-ardosia hover:underline">
            Política de Privacidade
          </Link>
        </nav>
      </article>
    </div>
  );
}

export function Secao({ titulo, children }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

export function Lista({ children }) {
  return <ul className="flex list-disc flex-col gap-1 pl-5">{children}</ul>;
}
