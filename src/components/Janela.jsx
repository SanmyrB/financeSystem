import { useEffect } from "react";
import { X } from "lucide-react";

// Moldura das janelas (mesmo visual de "Nova carteira"): fundo escurecido,
// título, botão de fechar e Esc fecha. Clicar fora NÃO fecha (em nenhuma
// janela do app): um clique sem querer fazia perder o que foi digitado.
// largura: classe max-w-* (padrão max-w-lg)
export default function Janela({
  aberto,
  titulo,
  onFechar,
  largura = "max-w-lg",
  children,
}) {
  useEffect(() => {
    if (!aberto) return;
    const esc = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`max-h-[95vh] w-full ${largura} overflow-y-auto rounded-t-2xl bg-cartao p-6 shadow-xl sm:rounded-2xl`}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-medium text-ardosia">{titulo}</h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="rounded-full p-1 text-muda hover:bg-nevoa"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
