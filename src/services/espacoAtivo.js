import { supabase } from "./connectionLogin";
import { usuarioAtual } from "./sessao";
import { CHAVES, gravarLocal, lerLocal } from "../utils/armazenamento";
import { EVENTOS, avisarEvento } from "../utils/eventos";

// ---------------------------------------------------------------------
// Espaço em uso: o individual ("Eu", o padrão) ou o da Família.
//
// A segurança do banco deixa cada pessoa ver TODOS os espaços de que é
// membro. Por isso toda leitura e toda gravação dos serviços passa por
// aqui: sem esse filtro, quem estiver no espaço da Família veria os
// lançamentos pessoais e os da Família misturados.
//
// A escolha fica guardada neste navegador, separada por usuário. Se o
// espaço guardado não existir mais (ou a pessoa saiu dele), volta para o
// individual: ao abrir (descobrir) e quando a Família muda
// (conferirEspacoAtivo).
// ---------------------------------------------------------------------

// Promessa guardada por usuário. Se der erro (ex.: sem internet) ou não
// vier nada, tenta de novo na próxima chamada.
function guardadoPorUsuario(buscar) {
  let guardado = null; // { usuario, promessa, resolvido? }
  const obter = (usuario) => {
    if (guardado?.usuario === usuario) return guardado.promessa;
    const atual = { usuario, promessa: buscar(usuario) };
    guardado = atual;
    atual.promessa.then(
      (valor) => {
        if (valor) atual.resolvido = valor;
        else if (guardado === atual) guardado = null;
      },
      () => {
        if (guardado === atual) guardado = null;
      },
    );
    return atual.promessa;
  };
  obter.agora = () => guardado;
  obter.trocar = (usuario, valor) => {
    guardado = { usuario, promessa: Promise.resolve(valor), resolvido: valor };
  };
  return obter;
}

// O espaço individual: a única chamada a meu_espaco_individual do app
const individualDe = guardadoPorUsuario(async () => {
  const { data, error } = await supabase.rpc("meu_espaco_individual");
  if (error) throw error;
  return data;
});

// O guardado no navegador, se ainda existe e a pessoa é membro (a
// segurança do banco só mostra esses); senão, o individual
const ativoDe = guardadoPorUsuario(async (usuario) => {
  const guardado = usuario ? lerLocal(CHAVES.espacoAtivo(usuario)) : null;
  if (guardado) {
    const { data } = await supabase
      .from("espacos")
      .select("id")
      .eq("id", guardado)
      .maybeSingle();
    if (data) return data.id;
  }
  const individual = await individualDe(usuario);
  if (!individual)
    throw new Error("Não encontramos o seu espaço. Saia e entre de novo.");
  return individual;
});

// id (uuid) do espaço em uso. Pergunta ao banco uma vez por usuário.
export async function espacoAtivo() {
  return ativoDe(await usuarioAtual());
}

// Usuário e espaço em uso, juntos: são a chave do cache das leituras
// (services/cache.js), para nada de um aparecer no outro
export async function escopoAtivo() {
  const usuario = await usuarioAtual();
  return { usuario, espaco: await ativoDe(usuario) };
}

// O mesmo, sem esperar: só se o espaço já é conhecido (senão, null). Serve
// para a página mostrar na hora o que já está no cache.
export function escopoAgora() {
  const guardado = ativoDe.agora();
  return guardado?.resolvido
    ? { usuario: guardado.usuario, espaco: guardado.resolvido }
    : null;
}

// id do espaço individual (o "Eu"), guardado por usuário
export async function espacoIndividual() {
  return individualDe(await usuarioAtual());
}

// Troca o espaço em uso (seletor "Eu / Família" do cabeçalho).
// Quem mostra dados escuta EVENTOS.espacoAtivo para recarregar.
export async function escolherEspaco(id) {
  const usuario = await usuarioAtual();
  if (!usuario) return;
  gravarLocal(CHAVES.espacoAtivo(usuario), id);
  ativoDe.trocar(usuario, id);
  avisarEvento(EVENTOS.espacoAtivo, id);
}

// O espaço em uso deixou de valer (a pessoa saiu da Família, neste ou em
// outro aparelho): volta para o individual. validos: os ids que valem
// agora. Devolve true se trocou.
export async function conferirEspacoAtivo(validos) {
  const [ativo, individual] = await Promise.all([
    espacoAtivo(),
    espacoIndividual(),
  ]);
  if (ativo === individual || validos.includes(ativo)) return false;
  await escolherEspaco(individual);
  return true;
}
