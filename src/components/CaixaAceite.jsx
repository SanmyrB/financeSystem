import { useId } from "react";
import { ROTAS } from "../utils/rotas";

// "Li e aceito os Termos de Uso e a Política de Privacidade", com os links
// abrindo em outra aba (para não perder o que já foi preenchido)
export default function CaixaAceite({ marcado, onMudar }) {
  const id = useId();
  const link = (para, texto) => (
    <a
      href={para}
      target="_blank"
      rel="noopener noreferrer"
      className="text-secundaria underline-offset-2 hover:underline"
    >
      {texto}
    </a>
  );

  return (
    <div className="flex items-start gap-2 py-1 text-sm text-grafite">
      <input
        id={id}
        type="checkbox"
        required
        checked={marcado}
        onChange={(e) => onMudar(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-ardosia"
      />
      <label htmlFor={id}>
        Li e aceito os {link(ROTAS.termos, "Termos de Uso")} e a{" "}
        {link(ROTAS.privacidade, "Política de Privacidade")}.
      </label>
    </div>
  );
}
