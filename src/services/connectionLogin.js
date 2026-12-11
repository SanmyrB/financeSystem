import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Fluxo PKCE: os links de e-mail (confirmação de cadastro, "Esqueceu a
// senha?", troca de e-mail) chegam com "?code=..." e só viram sessão no
// navegador que fez o pedido. No fluxo antigo (implicit), qualquer link com
// "#access_token=..." abria uma sessão, até a de uma conta de outra pessoa:
// quem recebesse o link trabalharia sem saber na conta dela (login CSRF).
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { flowType: "pkce" },
});

// O link de "Esqueceu a senha?" vira sessão enquanto o cliente acima ainda
// está iniciando, antes de o App começar a ouvir os eventos. Este ouvinte é
// registrado na hora, então o aviso de recuperação não se perde.
export let veioDoLinkDeRecuperacao = false;
supabase.auth.onAuthStateChange((evento) => {
  if (evento === "PASSWORD_RECOVERY") veioDoLinkDeRecuperacao = true;
});
