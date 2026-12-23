import { useId, useState } from "react";
import Input from "./input";
import { SEM_OLHO, tipoDaSenha } from "./senhaVisivel";

// Campo de senha com a caixa "Mostrar senha" logo abaixo (Entrar, Criar
// conta, apagar a conta), sem o olho do Edge (SEM_OLHO, senhaVisivel.js).
// Recebe as mesmas props do Input (o type é dela).
export default function CampoSenha({ className = "", ...props }) {
  const [mostrar, setMostrar] = useState(false);

  return (
    <div className="flex flex-col">
      <Input
        {...props}
        type={tipoDaSenha(mostrar)}
        className={`${SEM_OLHO} ${className}`}
      />
      <CaixaMostrarSenha marcado={mostrar} onMudar={setMostrar} />
    </div>
  );
}

// A caixa sozinha, para um grupo de campos (veja senhaVisivel.js)
export function CaixaMostrarSenha({ marcado, onMudar, rotulo = "Mostrar senha" }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 pb-1 text-sm text-grafite">
      <input
        id={id}
        type="checkbox"
        checked={marcado}
        onChange={(e) => onMudar(e.target.checked)}
        className="h-4 w-4 shrink-0 accent-ardosia"
      />
      <label htmlFor={id}>{rotulo}</label>
    </div>
  );
}
