import { supabase } from "./connectionLogin";

// Cada página tem um tutorial (components/TutorialDaPagina.jsx) que abre
// sozinho uma vez por pessoa. A marca fica no cadastro do login
// (user_metadata.tutorial_<página>), para não repetir em outro aparelho, e
// também no navegador, para valer mesmo se a gravação no Supabase falhar.
// Uma chave por página: o Supabase junta as chaves novas às que já existem.
const campo = (pagina) => `tutorial_${pagina}`;
const chaveLocal = (usuarioId, pagina) =>
  `tutorial-visto:${usuarioId}:${pagina}`;

export function tutorialJaVisto(session, pagina) {
  const usuario = session?.user;
  if (!usuario) return true;
  if (usuario.user_metadata?.[campo(pagina)]) return true;
  try {
    return localStorage.getItem(chaveLocal(usuario.id, pagina)) != null;
  } catch {
    return false;
  }
}

export async function marcarTutorialVisto(session, pagina) {
  const usuario = session?.user;
  if (!usuario || usuario.user_metadata?.[campo(pagina)]) return;
  const agora = new Date().toISOString();
  try {
    localStorage.setItem(chaveLocal(usuario.id, pagina), agora);
  } catch {
    // navegador sem localStorage: fica só a marca no Supabase
  }
  const { error } = await supabase.auth.updateUser({
    data: { [campo(pagina)]: agora },
  });
  if (error) console.error("Não foi possível guardar o tutorial:", error);
}
