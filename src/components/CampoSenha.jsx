import { useId, useState } from "react";
import Input from "./input";

// Campo de senha da tela de entrada, com a caixa "Mostrar senha" logo
// abaixo. O olho que o Edge põe no campo fica escondido (.sem-olho, em
// theme/tailwind.css): a caixa é o jeito de ver a senha em todo navegador.
// Recebe as mesmas props do Input (o type é dela).
export default function CampoSenha({ className = "", ...props }) {
  const id = useId();
  const [mostrar, setMostrar] = useState(false);

  return (
    <div className="flex flex-col">
      <Input
        {...props}
        type={mostrar ? "text" : "password"}
        className={`sem-olho ${className}`}
      />
      <div className="flex items-center gap-2 pb-1 text-sm text-grafite">
        <input
          id={id}
          type="checkbox"
          checked={mostrar}
          onChange={(e) => setMostrar(e.target.checked)}
          className="h-4 w-4 shrink-0 accent-ardosia"
        />
        <label htmlFor={id}>Mostrar senha</label>
      </div>
    </div>
  );
}
