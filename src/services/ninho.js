import { supabase } from "./connectionLogin";
import { CAMPO, CAMPO_DESLIGADO, registrarOlhada } from "../utils/ninho";
import { momento } from "../utils/datas";

// O ninho do Renato fica no cadastro do login (user_metadata.ninho), como
// a marca do tutorial (services/tutorial.js). Regras em utils/ninho.js.
// Grava no máximo uma vez por dia: as outras aberturas do Início não
// chamam o Supabase.

// Uma gravação por pessoa e por dia, mesmo se o Início montar duas vezes
const pedidos = new Map();

// O ninho já com a olhada de agora, a partir da sessão do navegador
// (sem rede): é o que o Início mostra enquanto grava
export function ninhoDeHoje(session) {
  return registrarOlhada(session?.user?.user_metadata?.[CAMPO]).ninho;
}

// A olhada de agora, gravada no cadastro se hoje ainda não tinha contado.
// Devolve o ninho gravado (ou null sem ninguém logado).
export async function registrarOlhadaDeHoje() {
  // Sessão guardada no navegador: não consulta a rede
  const { data } = await supabase.auth.getSession();
  const usuario = data.session?.user;
  if (!usuario || usuario.user_metadata?.[CAMPO_DESLIGADO]) return null;
  const agora = new Date();
  const { ninho, mudou } = registrarOlhada(usuario.user_metadata?.[CAMPO], agora);
  if (!mudou) return ninho;

  const chave = `${usuario.id}:${momento(agora).dia}`;
  if (!pedidos.has(chave)) {
    pedidos.set(
      chave,
      gravar(agora).catch((err) => {
        pedidos.delete(chave); // na próxima abertura tenta de novo
        throw err;
      }),
    );
  }
  return pedidos.get(chave);
}

// Liga ou desliga o jogo (Configurações). Só a marca muda: o ninho fica.
export async function ligarJogo(ligado) {
  const { error } = await supabase.auth.updateUser({
    data: { [CAMPO_DESLIGADO]: ligado ? null : true },
  });
  if (error) throw error;
}

async function gravar(agora) {
  // A sessão do navegador pode estar velha (outra aba ou aparelho já
  // marcou outro dia): relê o cadastro antes de gravar, para não apagar
  // o barro de lá
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  const { ninho, mudou } = registrarOlhada(
    data.user?.user_metadata?.[CAMPO],
    agora,
  );
  if (!mudou) return ninho;
  const { error: erroGravar } = await supabase.auth.updateUser({
    data: { [CAMPO]: ninho },
  });
  if (erroGravar) throw erroGravar;
  return ninho;
}
