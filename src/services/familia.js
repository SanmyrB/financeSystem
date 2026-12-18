import { supabase } from "./connectionLogin";
import { espacoAtivo, espacoIndividual, escolherEspaco } from "./espacoAtivo";
import { comCache, gravacao, TUDO } from "./cache";
import { mensagemDoErro } from "../utils/erros";

// ---------------------------------------------------------------------
// Espaço "Família": criar, convidar por link, aceitar e sair.
// As regras ficam no banco (supabase/familia.sql); aqui só chamamos.
// Quem mostra a Família escuta o evento "familia-mudou" para recarregar.
// Criar, entrar e sair mexem em espaços inteiros: apagam o cache das
// leituras (gravacao, services/cache.js).
// ---------------------------------------------------------------------

const avisarMudanca = () => window.dispatchEvent(new Event("familia-mudou"));

// O SQL da Família ainda não foi rodado (função não existe)
const semSql = (err) => err?.code === "PGRST202" || err?.code === "42883";

// Erros do banco já vêm em português (raise exception); o resto, genérico
export function mensagemFamilia(err) {
  // Detalhe completo no console (código e mensagem do banco) para diagnóstico
  console.error("Família:", err?.code, err?.message, err?.details ?? "", err?.hint ?? "");
  if (semSql(err))
    return "A Família ainda não está disponível. Falta rodar o SQL supabase/familia.sql.";
  return mensagemDoErro(err, "concluir");
}

// { id, nome, membros: [{ id, nome, papel, eu }] } ou null se não houver
export async function buscarFamilia() {
  const { data: id, error } = await supabase.rpc("minha_familia");
  if (error) {
    if (semSql(error)) return null;
    throw error;
  }
  if (!id) return null;

  const [espaco, membros, sessao] = await Promise.all([
    supabase.from("espacos").select("id, nome").eq("id", id).single(),
    supabase
      .from("espaco_membros")
      .select("user_id, papel, entrou_em")
      .eq("espaco_id", id)
      .order("entrou_em"),
    supabase.auth.getSession(),
  ]);
  if (espaco.error) throw espaco.error;
  if (membros.error) throw membros.error;

  const ids = membros.data.map((m) => m.user_id);
  const { data: perfis, error: erroPerfis } = await supabase
    .from("perfis")
    .select("id, nome")
    .in("id", ids);
  if (erroPerfis) throw erroPerfis;
  const nomes = Object.fromEntries(perfis.map((p) => [p.id, p.nome]));
  const eu = sessao.data.session?.user?.id;

  return {
    id,
    nome: espaco.data.nome,
    membros: membros.data.map((m) => ({
      id: m.user_id,
      nome: nomes[m.user_id] || "Sem nome",
      papel: m.papel,
      eu: m.user_id === eu,
    })),
  };
}

export const criarFamilia = gravacao(TUDO, async (nome) => {
  const { data, error } = await supabase.rpc("criar_familia", { p_nome: nome });
  if (error) throw error;
  avisarMudanca();
  return data;
});

export const renomearFamilia = gravacao(["espacos"], async (id, nome) => {
  const { error } = await supabase.rpc("renomear_familia", {
    p_espaco: id,
    p_nome: nome,
  });
  if (error) throw error;
  avisarMudanca();
});

// ---------- Convite ----------
export const linkDoConvite = (codigo) =>
  `${window.location.origin}/convite/${codigo}`;

// Link ainda válido e não usado: { codigo, expira_em } ou null
export async function buscarConviteAtivo(espacoId) {
  const { data, error } = await supabase
    .from("espaco_convites")
    .select("codigo, expira_em")
    .eq("espaco_id", espacoId)
    .is("usado_por", null)
    .gt("expira_em", new Date().toISOString())
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// Gera um link novo (o anterior deixa de valer)
export const criarConvite = gravacao(["espaco_convites"], async (espacoId) => {
  const { data, error } = await supabase.rpc("criar_convite", {
    p_espaco: espacoId,
  });
  if (error) throw error;
  return data[0];
});

export const cancelarConvite = gravacao(["espaco_convites"], async (codigo) => {
  const { error } = await supabase
    .from("espaco_convites")
    .delete()
    .eq("codigo", codigo);
  if (error) throw error;
});

// { situacao, familia, convidado_por, expira_em }
// situacao: ok | invalido | expirado | usado | ja_membro | outra_familia | cheio
export async function verConvite(codigo) {
  const { data, error } = await supabase.rpc("ver_convite", {
    p_codigo: codigo,
  });
  if (error) throw error;
  return data[0];
}

// Entra na Família e já passa a usá-la
export const aceitarConvite = gravacao(TUDO, async (codigo) => {
  const { data: espaco, error } = await supabase.rpc("aceitar_convite", {
    p_codigo: codigo,
  });
  if (error) throw error;
  limparConvitePendente();
  await escolherEspaco(espaco);
  avisarMudanca();
  return espaco;
});

// Sai da Família. Se ela estava em uso, volta para o espaço individual.
export const sairDaFamilia = gravacao(TUDO, async (id) => {
  const { error } = await supabase.rpc("sair_da_familia", { p_espaco: id });
  if (error) throw error;
  if ((await espacoAtivo()) === id) await escolherEspaco(await espacoIndividual());
  avisarMudanca();
});

// ---------- Divisão dos gastos da casa (supabase/acerto-etapa-1.sql) ----------
// As regras ficam no banco: partes inteiras que somam 100, uma para cada
// pessoa da Família, a partir deste mês ou de um seguinte. Quem propõe já
// aceita; vale quando todas aceitam. Veja utils/divisao.js.

const DIVISAO = ["divisoes", "divisao_aceites"];

// A tabela ainda não existe: falta rodar o SQL
const semTabela = (err) =>
  err?.code === "42P01" || err?.code === "PGRST205" || err?.code === "PGRST200";

// Propostas e divisões combinadas da Família, ou null se o SQL ainda não foi
// rodado: [{ id, valido_desde, partes, proposto_por, criado_em,
// combinada_em, aceites: [id de quem aceitou] }]
export const buscarDivisoes = comCache("divisoes", DIVISAO, async (_espaco, familiaId) => {
  const { data, error } = await supabase
    .from("divisoes")
    .select(
      "id, valido_desde, partes, proposto_por, criado_em, combinada_em, divisao_aceites(user_id)",
    )
    .eq("espaco_id", familiaId)
    .order("criado_em", { ascending: false });
  if (error) {
    if (semTabela(error)) return null;
    throw error;
  }
  return data.map(({ divisao_aceites, ...d }) => ({
    ...d,
    aceites: (divisao_aceites ?? []).map((a) => a.user_id),
  }));
});

// mes: "AAAA-MM"; partes: { id: 60, ... }
export const proporDivisao = gravacao(DIVISAO, async (familiaId, mes, partes) => {
  const { error } = await supabase
    .from("divisoes")
    .insert({ espaco_id: familiaId, valido_desde: `${mes}-01`, partes });
  if (error) throw error;
});

export const aceitarDivisao = gravacao(DIVISAO, async (id) => {
  const { error } = await supabase
    .from("divisao_aceites")
    .insert({ divisao_id: id });
  if (error) throw error;
});

// Retirar a própria proposta ou recusar a de outra pessoa. Uma divisão já
// combinada não é apagada (o banco recusa).
// Recusar ou retirar apaga também o aviso da proposta no sino
// (supabase/avisos-divisao.sql)
export const apagarProposta = gravacao([...DIVISAO, "avisos"], async (id) => {
  const { error } = await supabase.from("divisoes").delete().eq("id", id);
  if (error) throw error;
});

// ---------- Saldo da casa e acertos (supabase/acerto-etapa-2.sql) ----------
// O saldo é acumulado (MODELO-DO-ACERTO.md): lê os gastos da casa pagos com
// o dinheiro de alguém de todos os meses. As contas ficam em utils/divisao.js.

const ACERTOS = ["acertos"];

// Saídas da Família sem conta nem cartão (pagas com o dinheiro de alguém),
// de todos os meses. O Supabase devolve no máximo 1000 linhas por vez (ou
// menos, conforme o projeto): lê em páginas até vir uma vazia.
export const buscarGastosDaCasa = comCache(
  "gastosDaCasa",
  ["lancamentos", "categorias"],
  async (_espaco, familiaId) => {
    const linhas = [];
    for (;;) {
      const { data, error } = await supabase
        .from("lancamentos")
        .select("id, data, valor, tipo, privado, carteira_id, cartao_id, pago_por, categorias(grupo)")
        .eq("espaco_id", familiaId)
        .eq("tipo", "saida")
        .is("carteira_id", null)
        .is("cartao_id", null)
        .order("id")
        .range(linhas.length, linhas.length + 999);
      if (error) throw error;
      if (!data?.length) return linhas;
      linhas.push(...data);
    }
  },
);

// Acertos da Família, do mais novo para o mais antigo, ou null se o SQL
// ainda não foi rodado: [{ id, de, para, valor, data, registrado_por, criado_em }]
export const buscarAcertos = comCache("acertos", ACERTOS, async (_espaco, familiaId) => {
  const { data, error } = await supabase
    .from("acertos")
    .select("id, de, para, valor, data, registrado_por, criado_em")
    .eq("espaco_id", familiaId)
    .order("data", { ascending: false })
    .order("id", { ascending: false });
  if (error) {
    if (semTabela(error)) return null;
    throw error;
  }
  return data;
});

// acerto: { de, para, valor, data: "AAAA-MM-DD" }. O banco confere as
// regras (quem registra é uma das duas pessoas, as duas da Família...).
export const registrarAcerto = gravacao(ACERTOS, async (familiaId, acerto) => {
  const { error } = await supabase.from("acertos").insert({
    espaco_id: familiaId,
    de: acerto.de,
    para: acerto.para,
    valor: acerto.valor,
    data: acerto.data,
  });
  if (error) throw error;
});

// Só quem pagou ou quem recebeu apaga: para os outros, o banco não apaga nada
export const apagarAcerto = gravacao(ACERTOS, async (id) => {
  const { data, error } = await supabase
    .from("acertos")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data?.length)
    throw { code: "P0001", message: "Só quem pagou ou quem recebeu apaga o acerto." };
});

// ---------- Convite aberto antes de entrar na conta ----------
// Guardado no navegador para voltar ao convite depois do login/cadastro
const CHAVE_PENDENTE = "convite_pendente";

// O código vem da URL, e o app navega para /convite/<código> depois do login.
// Os códigos do banco são 64 caracteres hexadecimais (familia.sql,
// criar_convite); aqui basta não deixar passar "/", "." ou "%", que mudariam
// o caminho (um "../.." levava a um redirecionamento sem fim).
const CODIGO_SEGURO = /^[A-Za-z0-9_-]{1,128}$/;
export const codigoConviteValido = (codigo) =>
  CODIGO_SEGURO.test(String(codigo ?? ""));

export function guardarConvitePendente(codigo) {
  if (!codigoConviteValido(codigo)) return;
  try {
    localStorage.setItem(CHAVE_PENDENTE, codigo);
  } catch {
    // sem localStorage: a pessoa abre o link de novo
  }
}

// Um valor fora do formato (gravado por uma versão antiga) é descartado
export function lerConvitePendente() {
  try {
    const codigo = localStorage.getItem(CHAVE_PENDENTE);
    if (codigo == null || codigoConviteValido(codigo)) return codigo;
    localStorage.removeItem(CHAVE_PENDENTE);
    return null;
  } catch {
    return null;
  }
}

export function limparConvitePendente() {
  try {
    localStorage.removeItem(CHAVE_PENDENTE);
  } catch {
    // nada a fazer
  }
}
