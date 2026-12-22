import { supabase } from "./connectionLogin";
import {
  MESES_DA_RESERVA,
  janelaMesesFechados,
  montarPagina,
} from "../utils/investimentos";
import { espacoAtivo } from "./espacoAtivo";
import { lerEmPaginas } from "../utils/paginacao";
import { comCache, derivada, gravacao } from "./cache";
import { buscarCarteiras } from "./searchCards";

// Tudo aqui é do espaço em uso.
// Leituras: comCache(nome, tabelas de que dependem, consulta). Gravações:
// gravacao(tabelas em que mexem, função). Veja services/cache.js.

const CAMPOS_APLICACAO =
  "id, nome, classe, codigo, instituicao, rentabilidade, liquidez, vencimento, ativa";
const CAMPOS_META =
  "id, nome, icone, tipo, valor_alvo, meses_reserva, prazo, ativa";

// ---------- Leitura ----------
// As consultas daqui recebem o espaço já resolvido (o mesmo da chave do
// cache) e só são usadas juntas, em buscarDadosInvestimentos.
async function lerAplicacoes(espaco) {
  const { data, error } = await supabase
    .from("aplicacoes")
    .select(CAMPOS_APLICACAO)
    .eq("espaco_id", espaco)
    .order("nome");
  if (error) throw error;
  return data;
}

async function lerMetas(espaco) {
  const { data, error } = await supabase
    .from("metas")
    .select(CAMPOS_META)
    .eq("espaco_id", espaco)
    .order("nome");
  if (error) throw error;
  return data;
}

// Aportes, resgates e proventos (todos: a posição começa do zero).
// As listas longas daqui são lidas em páginas (utils/paginacao.js); o id
// desempata a ordem, para ela ser estável entre as páginas.
function lerMovimentosInvestimento(espaco) {
  return lerEmPaginas((opcoes) =>
    supabase
      .from("lancamentos")
      .select(
        "id, data, descricao, tipo, valor, quantidade, aplicacao_id, meta_id, meta_familia_id, carteira_id, criado_em",
        opcoes,
      )
      .eq("espaco_id", espaco)
      .not("aplicacao_id", "is", null)
      .order("data")
      .order("id"),
  );
}

function lerAtualizacoes(espaco) {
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
function lerGastosReserva(espaco, inicio, fim) {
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

// Carteiras de onde sai / para onde volta o dinheiro (sem benefícios), das
// mesmas carteiras da página Carteira (services/searchCards.js)
const DE_CONTA = ["conta_corrente", "dinheiro"];
export const buscarCarteirasDeConta = derivada(buscarCarteiras, (carteiras) =>
  carteiras
    .filter((c) => DE_CONTA.includes(c.tipo))
    .map(({ id, nome, tipo }) => ({ id, nome, tipo })),
);

// Tudo o que a página (e o Orçamento/Dashboard) precisa de uma vez.
// Gastos: MESES_DA_RESERVA meses fechados e mais um, a janela anterior,
// para mostrar quanto o alvo da reserva mudou. hoje: "AAAA-MM-DD" (entra
// na chave).
const TABELAS_INVESTIMENTOS = [
  "aplicacoes",
  "metas",
  "lancamentos",
  "aplicacao_atualizacoes",
  "categorias",
];
export const buscarDadosInvestimentos = comCache(
  "investimentos",
  TABELAS_INVESTIMENTOS,
  async (espaco, hoje) => {
    const janela = janelaMesesFechados(hoje, MESES_DA_RESERVA + 1);
    const [aplicacoes, metas, movimentos, atualizacoes, gastos] =
      await Promise.all([
        lerAplicacoes(espaco),
        lerMetas(espaco),
        lerMovimentosInvestimento(espaco),
        lerAtualizacoes(espaco),
        lerGastosReserva(espaco, janela.inicio, janela.fim),
      ]);
    return { aplicacoes, metas, movimentos, atualizacoes, gastos };
  },
);

// Metas ativas já calculadas (valor, sugerido por mês...), para o
// Orçamento e o Início. Usa os dados (e o cache) de buscarDadosInvestimentos.
// hoje: "AAAA-MM-DD"
export const buscarMetasCalculadas = derivada(
  buscarDadosInvestimentos,
  (dados, hoje) => montarPagina(dados, hoje).metas,
);

// A página Metas e investimentos inteira (montarPagina), mais as metas como
// estão no banco (cadastradas, para editar). hoje: "AAAA-MM-DD"
export const buscarPaginaDeInvestimentos = derivada(
  buscarDadosInvestimentos,
  (dados, hoje) => ({ ...montarPagina(dados, hoje), cadastradas: dados.metas }),
);

// ---------- Aplicações ----------
export const criarAplicacao = gravacao(["aplicacoes"], async (campos) => {
  const { data, error } = await supabase
    .from("aplicacoes")
    .insert({ ...campos, espaco_id: await espacoAtivo() })
    .select(CAMPOS_APLICACAO)
    .single();
  if (error) throw error;
  return data;
});

// Para desativar: atualizarAplicacao(id, { ativa: false })
export const atualizarAplicacao = gravacao(
  ["aplicacoes"],
  async (id, campos) => {
    const { error } = await supabase
      .from("aplicacoes")
      .update(campos)
      .eq("id", id);
    if (error) throw error;
  },
);

// ---------- Metas ----------
export const criarMeta = gravacao(["metas"], async (campos) => {
  const { data, error } = await supabase
    .from("metas")
    .insert({ ...campos, espaco_id: await espacoAtivo() })
    .select(CAMPOS_META)
    .single();
  if (error) throw error;
  return data;
});

// Para encerrar: atualizarMeta(id, { ativa: false })
export const atualizarMeta = gravacao(["metas"], async (id, campos) => {
  const { error } = await supabase.from("metas").update(campos).eq("id", id);
  if (error) throw error;
});

// ---------- Movimentos ----------
// { data, tipo: aporte | resgate | provento, valor, aplicacao_id,
//   carteira_id, meta_id?, quantidade?, descricao }
export const registrarMovimento = gravacao(
  ["lancamentos"],
  async (movimento) => {
    const { error } = await supabase.from("lancamentos").insert({
      ...movimento,
      forma_pagamento: "debito",
      espaco_id: await espacoAtivo(),
    });
    if (error) throw error;
  },
);

export const excluirMovimento = gravacao(["lancamentos"], async (id) => {
  const { error } = await supabase.from("lancamentos").delete().eq("id", id);
  if (error) throw error;
});

// "Hoje vale X" ou "a cota está a X". Um registro por aplicação por dia:
// salvar de novo no mesmo dia troca o valor. O espaço vem da aplicação.
// criado_em vai junto para valer a hora do ÚLTIMO salvamento: é com ela que
// o cálculo decide se um aporte do mesmo dia já está no saldo (ver posicao).
export const registrarAtualizacao = gravacao(
  ["aplicacao_atualizacoes"],
  async ({ aplicacao_id, data, saldo, preco }) => {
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
  },
);

export const excluirAtualizacao = gravacao(
  ["aplicacao_atualizacoes"],
  async (id) => {
    const { error } = await supabase
      .from("aplicacao_atualizacoes")
      .delete()
      .eq("id", id);
    if (error) throw error;
  },
);
