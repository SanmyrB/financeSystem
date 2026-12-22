import { supabase } from "./connectionLogin";
import { comCache, gravacao, juntas } from "./cache";
import { buscarGastosDivididos } from "./janelaDaFamilia";

// ---------- Divisão dos gastos da casa (supabase/acerto-etapa-1.sql) ----------
// As regras ficam no banco: partes inteiras que somam 100, uma para cada
// pessoa da Família, a partir deste mês ou de um seguinte. Quem propõe já
// aceita; vale quando todas aceitam. Veja utils/divisao.js.

const DIVISAO = ["divisoes", "divisao_aceites"];

// Propostas e divisões combinadas da Família: [{ id, valido_desde, partes, proposto_por, criado_em,
// combinada_em, aceites: [id de quem aceitou] }]
export const buscarDivisoes = comCache("divisoes", DIVISAO, async (_espaco, familiaId) => {
  const { data, error } = await supabase
    .from("divisoes")
    .select(
      "id, valido_desde, partes, proposto_por, criado_em, combinada_em, divisao_aceites(user_id)",
    )
    .eq("espaco_id", familiaId)
    .order("criado_em", { ascending: false });
  if (error) throw error;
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

// ---------- Saldo da casa e acertos ----------
// O saldo é acumulado (MODELO-DO-ACERTO.md): lê os gastos divididos de
// todos os meses (a janela, mais abaixo), o registro fixo de quem saiu e os
// acertos. As contas ficam em utils/divisao.js (saldoPorPar).

const ACERTOS = ["acertos"];

// Acertos da Família, do mais novo para o mais antigo: [{ id, de, para, valor, data, registrado_por, criado_em }]
export const buscarAcertos = comCache("acertos", ACERTOS, async (_espaco, familiaId) => {
  const { data, error } = await supabase
    .from("acertos")
    .select("id, de, para, valor, data, registrado_por, criado_em")
    .eq("espaco_id", familiaId)
    .order("data", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw error;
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

// O registro fixo de quem saiu da Família ou apagou a conta (gravado pelo
// banco na saída): [{ user_id, saiu_em, gastos: [{ mes, participantes,
// valor, quantidade }] }]. Ninguém grava pelo app: muda quando alguém sai.
export const buscarSaidasDaFamilia = comCache(
  "saidasDaFamilia",
  ["familia_saidas", "espaco_membros"],
  async (_espaco, familiaId) => {
    const { data, error } = await supabase
      .from("familia_saidas")
      .select("user_id, saiu_em, gastos")
      .eq("familia_id", familiaId)
      .order("id");
    if (error) throw error;
    return data;
  },
);

// Tudo o que o saldo da casa precisa (utils/divisao.js, saldoPorPar):
// { gastos, saidas, divisoes, acertos }
export const buscarDadosDoSaldo = juntas(
  [buscarGastosDivididos, buscarSaidasDaFamilia, buscarDivisoes, buscarAcertos],
  ([gastos, saidas, divisoes, acertos]) => ({ gastos, saidas, divisoes, acertos }),
);

