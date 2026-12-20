import { supabase } from "./connectionLogin";
import { espacoAtivo, espacoIndividual, escolherEspaco } from "./espacoAtivo";
import { comCache, gravacao, TUDO } from "./cache";
import { mensagemDoErro } from "../utils/erros";
import { lerEmPaginas } from "../utils/paginacao";
import { inicioDaLeitura } from "../utils/competencia";
import {
  categoriasPorNome,
  gastoDaJanela,
  separarJanelaPorMes,
} from "../utils/compartilhamentos";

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

// ---------- Saldo da casa e acertos ----------
// O saldo é acumulado (MODELO-DO-ACERTO.md): lê os gastos divididos de
// todos os meses (a janela, mais abaixo), o registro fixo de quem saiu e os
// acertos. As contas ficam em utils/divisao.js (saldoPorPar).

const ACERTOS = ["acertos"];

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

// ---------- O que cada um divide com a Família (supabase/familia-janela.sql) ----------
// Modelo 2 (MODELO-DO-ACERTO.md): cada pessoa escolhe quais categorias do
// espaço pessoal são da casa, e com quem. O banco confere as regras (só as
// próprias categorias de saída, não privadas, com quem é da Família) e só
// mostra a cada pessoa os compartilhamentos dela. Contas em
// utils/compartilhamentos.js.

const COMPARTILHAMENTOS = ["compartilhamentos"];

// Os compartilhamentos de quem está usando o app nesta Família, ou null se o
// SQL ainda não foi rodado: [{ id, categoria_id, com_quem, ate, criado_em }]
export const buscarCompartilhamentos = comCache(
  "compartilhamentos",
  COMPARTILHAMENTOS,
  async (_espaco, familiaId) => {
    const { data, error } = await supabase
      .from("compartilhamentos")
      .select("id, categoria_id, com_quem, ate, criado_em")
      .eq("familia_id", familiaId)
      .order("id");
    if (error) {
      if (semTabela(error)) return null;
      throw error;
    }
    return data;
  },
);

// As categorias do espaço pessoal, qualquer que seja o espaço em uso
// (Configurações abre nos dois)
export const buscarCategoriasPessoais = comCache(
  "categoriasPessoais",
  ["categorias"],
  async () => {
    const { data, error } = await supabase
      .from("categorias")
      .select("id, nome, tipo, grupo, ativa, privada")
      .eq("espaco_id", await espacoIndividual())
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// Os nomes das categorias da Família (a sugestão de nomes iguais)
export const buscarCategoriasDaFamilia = comCache(
  "categoriasDaFamilia",
  ["categorias"],
  async (_espaco, familiaId) => {
    const { data, error } = await supabase
      .from("categorias")
      .select("id, nome, tipo, grupo, ativa")
      .eq("espaco_id", familiaId)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// Liga uma categoria pessoal: a Família passa a ver os gastos dela,
// inclusive os antigos. comQuem: ids das pessoas da Família.
export const dividirCategoria = gravacao(
  COMPARTILHAMENTOS,
  async (familiaId, categoriaId, comQuem) => {
    const { error } = await supabase
      .from("compartilhamentos")
      .insert({ familia_id: familiaId, categoria_id: categoriaId, com_quem: comQuem });
    if (error) throw error;
  },
);

// Para de dividir: os gastos até o mês anterior continuam na Família. O
// banco grava sempre o mês anterior ao de hoje, qualquer que seja a data
// enviada.
export const pararDeDividir = gravacao(COMPARTILHAMENTOS, async (id) => {
  const hoje = new Date();
  const mes = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-01`;
  const { error } = await supabase
    .from("compartilhamentos")
    .update({ ate: mes })
    .eq("id", id);
  if (error) throw error;
});

// Volta a dividir: a Família vê de novo todos os gastos da categoria
export const voltarADividir = gravacao(COMPARTILHAMENTOS, async (id) => {
  const { error } = await supabase
    .from("compartilhamentos")
    .update({ ate: null })
    .eq("id", id);
  if (error) throw error;
});

export const mudarComQuem = gravacao(COMPARTILHAMENTOS, async (id, comQuem) => {
  const { error } = await supabase
    .from("compartilhamentos")
    .update({ com_quem: comQuem })
    .eq("id", id);
  if (error) throw error;
});

// Desfaz por completo (ligada neste mês): a Família deixa de ver até os
// gastos antigos da categoria
export const desfazerDivisao = gravacao(COMPARTILHAMENTOS, async (id) => {
  const { error } = await supabase.from("compartilhamentos").delete().eq("id", id);
  if (error) throw error;
});

// Cria uma categoria de saída no espaço pessoal (com o nome de uma
// categoria da Família) e devolve { id, nome }
export const criarCategoriaPessoal = gravacao(["categorias"], async ({ nome, grupo }) => {
  const { data, error } = await supabase
    .from("categorias")
    .insert({ espaco_id: await espacoIndividual(), nome, tipo: "saida", grupo })
    .select("id, nome")
    .single();
  if (error) throw error;
  return data;
});

// ---------- A janela da Família (modelo 2) ----------
// O Início e as Transações da Família mostram os gastos que cada pessoa
// divide, lidos pela função familia_gastos (supabase/familia-janela.sql): o
// banco só devolve os gastos em que quem chama participa, sem a descrição.
// Use só com a Família como espaço em uso (o primeiro argumento das
// leituras, services/cache.js). Os gastos das outras pessoas mudam sem
// gravação deste navegador: o cache atualiza quando fica velho.

const JANELA = [
  "lancamentos",
  "categorias",
  "cartoes",
  "compras_parceladas",
  "compartilhamentos",
];

// Gastos com data da compra em [inicio, fim), ou de todos os meses sem as
// datas, no formato de lançamento (utils/compartilhamentos.js,
// gastoDaJanela), lidos em páginas
async function lerJanela(familia, inicio = null, fim = null) {
  const [linhas, categorias] = await Promise.all([
    lerEmPaginas((opcoes) => {
      let q = supabase.rpc("familia_gastos", { p_familia: familia }, opcoes);
      if (inicio) q = q.gte("data", inicio);
      if (fim) q = q.lt("data", fim);
      return q.order("data", { ascending: false }).order("id", { ascending: false });
    }),
    supabase.from("categorias").select("nome, tipo, grupo").eq("espaco_id", familia),
  ]);
  if (categorias.error) throw categorias.error;
  const porNome = categoriasPorNome(categorias.data);
  return linhas.map((l) => gastoDaJanela(l, porNome));
}

// O que conta no mês [inicio, fim) e o que tem data nele: { lista, porData },
// como buscarTransacoes (a compra no crédito conta no vencimento da fatura)
export const buscarJanelaDoMes = comCache("janelaDoMes", JANELA, async (familia, inicio, fim) =>
  separarJanelaPorMes(await lerJanela(familia, inicioDaLeitura(inicio), fim), inicio, fim),
);

// Só o que conta em [inicio, fim), para o ritmo de gastos (como buscarGastosEntre)
export const buscarJanelaEntre = comCache("janelaEntre", JANELA, async (familia, inicio, fim) =>
  separarJanelaPorMes(await lerJanela(familia, inicioDaLeitura(inicio), fim), inicio, fim).lista,
);

// Pela data da compra, para a revisão da semana (como buscarLancamentos)
export const buscarJanelaPorData = comCache("janelaPorData", JANELA, (familia, inicio, fim) =>
  lerJanela(familia, inicio, fim),
);

// As metas da Família. familiaId explícito: o aporte para elas é lançado
// no espaço pessoal (components/ModalMovimento.jsx)
export const buscarMetasDaFamilia = comCache(
  "metasDaFamilia",
  ["metas"],
  async (_espaco, familiaId) => {
    const { data, error } = await supabase
      .from("metas")
      .select("id, nome, icone, tipo, valor_alvo, meses_reserva, prazo, ativa")
      .eq("espaco_id", familiaId)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// Os aportes e resgates de cada pessoa para as metas da Família em uso,
// sem a aplicação, a conta e a descrição (familia_aportes)
export const buscarAportesDaFamilia = comCache(
  "aportesDaFamilia",
  ["lancamentos", "metas", "espaco_membros"],
  (familia) =>
    lerEmPaginas((opcoes) =>
      supabase
        .rpc("familia_aportes", { p_familia: familia }, opcoes)
        .order("data", { ascending: false })
        .order("id", { ascending: false }),
    ),
);

// As compras no crédito da janela que contam de "desde" ("AAAA-MM-01") em
// diante, inclusive as parcelas futuras, para a Carteira da Família
export const buscarComprasDaCasaNoCredito = comCache(
  "comprasDaCasaNoCredito",
  JANELA,
  async (familia, desde) =>
    (await lerJanela(familia, inicioDaLeitura(desde))).filter(
      (g) => g.cartao_id && g.dataQueConta >= desde,
    ),
);

// Todos os gastos divididos, para o saldo da casa. familiaId à parte:
// Configurações (a saída da Família) abre também no espaço pessoal.
export const buscarGastosDivididos = comCache(
  "gastosDivididos",
  JANELA,
  (_espaco, familiaId) => lerJanela(familiaId),
);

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
    if (error) {
      if (semTabela(error)) return [];
      throw error;
    }
    return data;
  },
);

// Primeira data de compra e último dia que conta, para navegar entre os
// meses: { min, max } (como buscarLimitesDeData)
export const buscarLimitesDaJanela = comCache("limitesDaJanela", JANELA, async (familia) => {
  const [primeiro, ultimo] = await Promise.all([
    supabase
      .rpc("familia_gastos", { p_familia: familia })
      .select("data")
      .order("data", { ascending: true })
      .limit(1),
    supabase
      .rpc("familia_gastos", { p_familia: familia })
      .select("data_que_conta")
      .order("data_que_conta", { ascending: false })
      .limit(1),
  ]);
  if (primeiro.error) throw primeiro.error;
  if (ultimo.error) throw ultimo.error;
  return { min: primeiro.data?.[0]?.data, max: ultimo.data?.[0]?.data_que_conta };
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
