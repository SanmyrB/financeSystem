import { X } from "lucide-react";

// Aviso verde (ok) ou vermelho (erro), com botão de fechar se onFechar vier.
// aviso: { tipo: "ok" | "erro", texto } ou null
export default function Aviso({ aviso, onFechar }) {
  if (!aviso) return null;
  return (
    <div
      role={aviso.tipo === "erro" ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm ${
        aviso.tipo === "erro"
          ? "bg-erro-fundo text-erro"
          : "bg-salvia/60 text-grafite"
      }`}
    >
      <span>{aviso.texto}</span>
      {onFechar && (
        <button type="button" onClick={onFechar} aria-label="Fechar aviso">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
