import { supabase } from "./connectionLogin";
import { CHAVES, gravarLocal, lerLocal } from "../utils/armazenamento";

// Cada página tem um tutorial (components/TutorialDaPagina.jsx) que abre
// sozinho uma vez por pessoa. A marca fica no cadastro do login
// (user_metadata.tutorial_<página>), para não repetir em outro aparelho, e
// também no navegador, para valer mesmo se a gravação no Supabase falhar.
// Uma chave por página: o Supabase junta as chaves novas às que já existem.
const campo = (pagina) => `tutorial_${pagina}`;

export function tutorialJaVisto(session, pagina) {
  const usuario = session?.user;
  if (!usuario) return true;
  if (usuario.user_metadata?.[campo(pagina)]) return true;
  return lerLocal(CHAVES.tutorialVisto(usuario.id, pagina)) != null;
}

export async function marcarTutorialVisto(session, pagina) {
  const usuario = session?.user;
  if (!usuario || usuario.user_metadata?.[campo(pagina)]) return;
  const agora = new Date().toISOString();
  // Sem localStorage, fica só a marca no Supabase
  gravarLocal(CHAVES.tutorialVisto(usuario.id, pagina), agora);
  const { error } = await supabase.auth.updateUser({
    data: { [campo(pagina)]: agora },
  });
  if (error) console.error("Não foi possível guardar o tutorial:", error);
}
