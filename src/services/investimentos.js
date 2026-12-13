import { supabase } from "./connectionLogin";
import {
  hojeISO,
  janelaMesesFechados,
  montarPagina,
} from "../utils/investimentos";
import { espacoAtivo } from "./espacoAtivo";
import { lerEmPaginas } from "../utils/paginacao";

// Tudo aqui é do espaço em uso
const meuEspaco = espacoAtivo;

const CAMPOS_APLICACAO =
  "id, nome, classe, codigo, instituicao, rentabilidade, liquidez, vencimento, ativa";
const CAMPOS_META =
  "id, nome, icone, tipo, valor_alvo, meses_reserva, prazo, ativa";

// ---------- Leitura ----------
export async function buscarAplicacoes() {
  const { data, error } = await supabase
    .from("aplicacoes")
    .select(CAMPOS_APLICACAO)
    .eq("espaco_id", await meuEspaco())
    .order("nome");
  if (error) throw error;
  return data;
}

export async function buscarMetas() {
  const { data, error } = await supabase
    .from("metas")
    .select(CAMPOS_META)
    .eq("espaco_id", await meuEspaco())
    .order("nome");
  if (error) throw error;
  return data;
}

// Aportes, resgates e proventos (todos: a posição começa do zero).
// As listas longas daqui são lidas em páginas (utils/paginacao.js); o id
// desempata a ordem, para ela ser estável entre as páginas.
export async function buscarMovimentosInvestimento() {
  const espaco = await meuEspaco();
  return lerEmPaginas((opcoes) =>
    supabase
      .from("lancamentos")
      .select(
        "id, data, descricao, tipo, valor, quantidade, aplicacao_id, meta_id, carteira_id, criado_em",
        opcoes,
      )
      .eq("espaco_id", espaco)
      .not("aplicacao_id", "is", null)
      .order("data")
      .order("id"),
  );
}

export async function buscarAtualizacoes() {
  const espaco = await meuEspaco();
  return lerEmPaginas((opcoes) =>
    supabase
      .from("aplicacao_atualizacoes")
      .select("id, aplicacao_id, data, saldo, preco, criado_em", opcoes)
      .eq("espaco_id", espaco)
      .order("data")
      .order("id"),
  );
}

// Saídas entre inicio e fim (fim exclusivo) para o gasto médio da reserva.
// Inclui crédito (pela data da compra) e o que foi pago com benefício.
export async function buscarGastosReserva(inicio, fim) {
  const espaco = await meuEspaco();
  return lerEmPaginas((opcoes) =>
    supabase
      .from("lancamentos")
      .select("data, valor, categorias(grupo)", opcoes)
      .eq("espaco_id", espaco)
      .eq("tipo", "saida")
      .gte("data", inicio)
      .lt("data", fim)
      .order("id"),
  );
}

// Carteiras de onde sai / para onde volta o dinheiro (sem benefícios)
export async function buscarCarteirasDeConta() {
  const { data, error } = await supabase
    .from("carteiras")
    .select("id, nome, tipo")
    .eq("espaco_id", await meuEspaco())
    .eq("ativa", true)
    .in("tipo", ["conta_corrente", "dinheiro"])
    .order("nome");
  if (error) throw error;
  return data;
}

// Tudo o que a página (e o Orçamento/Dashboard) precisa de uma vez.
// Gastos: 7 meses fechados = janela atual (6) + a anterior, para mostrar
// quanto o alvo da reserva mudou.
export async function buscarDadosInvestimentos(hoje = hojeISO()) {
  const janela = janelaMesesFechados(hoje, 7);
  const [aplicacoes, metas, movimentos, atualizacoes, gastos] =
    await Promise.all([
      buscarAplicacoes(),
      buscarMetas(),
      buscarMovimentosInvestimento(),
      buscarAtualizacoes(),
      buscarGastosReserva(janela.inicio, janela.fim),
    ]);
  return { aplicacoes, metas, movimentos, atualizacoes, gastos };
}

// Metas ativas já calculadas (valor, sugerido por mês...), para o
// Orçamento e o Dashboard
export async function buscarMetasCalculadas(hoje = hojeISO()) {
  const dados = await buscarDadosInvestimentos(hoje);
  return montarPagina(dados, hoje).metas;
}

// ---------- Aplicações ----------
export async function criarAplicacao(campos) {
  const { data, error } = await supabase
    .from("aplicacoes")
    .insert({ ...campos, espaco_id: await meuEspaco() })
    .select(CAMPOS_APLICACAO)
    .single();
  if (error) throw error;
  return data;
}

// Para desativar: atualizarAplicacao(id, { ativa: false })
export async function atualizarAplicacao(id, campos) {
  const { error } = await supabase
    .from("aplicacoes")
    .update(campos)
    .eq("id", id);
  if (error) throw error;
}

// ---------- Metas ----------
export async function criarMeta(campos) {
  const { data, error } = await supabase
    .from("metas")
    .insert({ ...campos, espaco_id: await meuEspaco() })
    .select(CAMPOS_META)
    .single();
  if (error) throw error;
  return data;
}

// Para encerrar: atualizarMeta(id, { ativa: false })
export async function atualizarMeta(id, campos) {
  const { error } = await supabase.from("metas").update(campos).eq("id", id);
  if (error) throw error;
}

// ---------- Movimentos ----------
// { data, tipo: aporte | resgate | provento, valor, aplicacao_id,
//   carteira_id, meta_id?, quantidade?, descricao }
export async function registrarMovimento(movimento) {
  const { error } = await supabase.from("lancamentos").insert({
    ...movimento,
    forma_pagamento: "debito",
    espaco_id: await meuEspaco(),
  });
  if (error) throw error;
}

export async function excluirMovimento(id) {
  const { error } = await supabase.from("lancamentos").delete().eq("id", id);
  if (error) throw error;
}

// "Hoje vale X" ou "a cota está a X". Um registro por aplicação por dia:
// salvar de novo no mesmo dia troca o valor. O espaço vem da aplicação.
// criado_em vai junto para valer a hora do ÚLTIMO salvamento: é com ela que
// o cálculo decide se um aporte do mesmo dia já está no saldo (ver posicao).
export async function registrarAtualizacao({
  aplicacao_id,
  data,
  saldo,
  preco,
}) {
  const { error } = await supabase.from("aplicacao_atualizacoes").upsert(
    {
      aplicacao_id,
      data,
      saldo: saldo ?? null,
      preco: preco ?? null,
      criado_em: new Date().toISOString(),
    },
    { onConflict: "aplicacao_id,data" },
  );
  if (error) throw error;
}

export async function excluirAtualizacao(id) {
  const { error } = await supabase
    .from("aplicacao_atualizacoes")
    .delete()
    .eq("id", id);
  if (error) throw error;
}
