import { supabase } from "./connectionLogin";

export async function connectionDataBase(tabela) {
  return await supabase
    .from(tabela)
    .select()
    .order("date", { ascending: false });
}
