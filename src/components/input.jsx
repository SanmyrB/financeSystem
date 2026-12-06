import { useId } from "react";

export default function Input({
  label,
  erro,
  ajuda,
  className = "",
  ...props
}) {
  const id = useId();
  const idMensagem = `${id}-msg`;

  return (
    <div className="flex flex-col gap-1.5 py-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-grafite">
          {label}
        </label>
      )}
      <input
        id={id}
        aria-invalid={!!erro}
        aria-describedby={erro || ajuda ? idMensagem : undefined}
        className={`rounded-lg border bg-superficie px-3.5 py-2.5 text-grafite
          placeholder:text-muda transition
          focus:outline-none focus:ring-4
          disabled:cursor-not-allowed disabled:bg-nevoa disabled:text-muda
          ${
            erro
              ? "border-erro focus:ring-erro-fundo"
              : "border-borda hover:border-ardosia focus:border-ardosia focus:ring-celeste/40"
          }
          ${className}`}
        {...props}
      />
      {(erro || ajuda) && (
        <p
          id={idMensagem}
          className={`text-sm ${erro ? "text-erro" : "text-muda"}`}
        >
          {erro || ajuda}
        </p>
      )}
    </div>
  );
}
