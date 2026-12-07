import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// O link de "Esqueceu a senha?" chega com "#access_token=...&type=recovery".
// O cliente do Supabase lê e apaga esse trecho ao iniciar, então ele é lido
// antes de o cliente ser criado.
const parametrosDoLink = new URLSearchParams(window.location.hash.slice(1));
export const veioDoLinkDeRecuperacao =
  parametrosDoLink.get("type") === "recovery" &&
  parametrosDoLink.has("access_token");

export const supabase = createClient(supabaseUrl, supabaseKey);
