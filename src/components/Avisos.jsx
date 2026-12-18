import { useSyncExternalStore } from "react";
import { CheckCircle2 } from "lucide-react";
import { avisoAtual, executarAcao, inscreverAvisos } from "../utils/avisos";

// Mostra a confirmação de utils/avisos.js (montado em pages/home.jsx)
export default function Avisos() {
  const aviso = useSyncExternalStore(inscreverAvisos, avisoAtual, avisoAtual);
  return (
    // A região fica sempre na página, para o leitor de tela anunciar o texto
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 sm:bottom-6 lg:justify-end lg:pr-8"
    >
      {aviso && (
        <div
          key={aviso.id}
          className="flex items-center gap-2 rounded-xl bg-ardosia px-4 py-3 text-sm font-semibold text-cartao shadow-lg"
        >
          <CheckCircle2 size={18} aria-hidden />
          <span>{aviso.texto}</span>
          {aviso.acao && (
            <button
              type="button"
              onClick={() =>
                executarAcao(
                  aviso,
                  "Não deu para desfazer. Restaure pela Lixeira, em Transações.",
                )
              }
              className="pointer-events-auto -my-1 ml-2 rounded-lg px-2.5 py-1 font-bold text-cartao underline underline-offset-4 transition hover:bg-cartao/15 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60"
            >
              {aviso.acao.rotulo}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
