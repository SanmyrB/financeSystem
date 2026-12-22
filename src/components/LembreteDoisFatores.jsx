import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import ModalPerfil from "./ModalPerfil";
import { tutorialJaVisto } from "../services/tutorial";
import { CHAVES, gravarLocal, lerLocal } from "../utils/armazenamento";
import { fimDaPausa, mostrarLembrete } from "../utils/doisFatores";

// Faixa no topo das páginas internas recomendando a verificação em duas
// etapas, para quem ainda não ativou. "Agora não" esconde por 30 dias neste
// navegador; "Ativar agora" abre Meu perfil direto na seção.
// Espera a pessoa passar pelo tutorial de boas-vindas (o do Início:
// TUTORIAIS.dashboard em utils/tutoriais.js, aberto por pages/dashboard.jsx
// com nome="dashboard"): antes disso, a janela do tutorial cobre a página e a
// faixa só atrapalharia.
export default function LembreteDoisFatores({ session }) {
  const usuario = session?.user;
  const chave = usuario ? CHAVES.lembreteDoisFatores(usuario.id) : null;
  const [pausaAte, setPausaAte] = useState(() => (chave ? lerLocal(chave) : null));
  const [perfil, setPerfil] = useState(false);

  function agoraNao() {
    const fim = fimDaPausa();
    // Sem armazenamento, some só até recarregar
    gravarLocal(chave, fim);
    setPausaAte(fim);
  }

  return (
    <>
      {mostrarLembrete(usuario, pausaAte) && tutorialJaVisto(session, "dashboard") && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-borda/50 bg-cartao px-4 py-3 text-sm md:px-6"
        >
          <span className="flex min-w-0 items-start gap-2 text-grafite">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-ardosia" aria-hidden />
            <span>
              <strong>Proteja a sua conta:</strong> ative a verificação em duas
              etapas. Leva um minuto e impede que alguém entre só com a sua
              senha.
            </span>
          </span>
          <span className="flex shrink-0 gap-3">
            <button
              type="button"
              onClick={agoraNao}
              className="text-muda hover:text-ardosia"
            >
              Agora não
            </button>
            <button
              type="button"
              onClick={() => setPerfil(true)}
              className="rounded-lg bg-ardosia px-3 py-1.5 font-semibold text-cartao hover:bg-ardosia-forte"
            >
              Ativar agora
            </button>
          </span>
        </div>
      )}
      {/* Fica montada mesmo depois de ativar, para a mensagem de sucesso aparecer */}
      <ModalPerfil
        aberto={perfil}
        onFechar={() => setPerfil(false)}
        secaoInicial="doisFatores"
      />
    </>
  );
}
