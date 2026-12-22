// ---------------------------------------------------------------------
// Métricas do mês (sem acesso ao banco)
// Lançamento: { data, tipo, valor (sempre positivo), categorias: { nome, grupo } }
//  * entrada  = tipo "entrada";
//  * gasto    = tipo "saida", no débito ou no crédito (a compra no crédito
//    entra no mês em que a fatura vence: utils/competencia.js);
//  * pagamento de fatura e transferência NÃO são gasto (o gasto já é a
//    compra no crédito; a transferência só muda o dinheiro de lugar);
//  * o grupo vem da categoria; saída sem categoria/grupo = supérfluo (discricionario);
//  * investido = aportes (tipo "aporte") + saídas antigas do grupo Investimento.
//    Investir não é gastar: o investido fica fora das saídas e a sobra
//    principal é ANTES dos aportes (ver sobraDoMes).
//    Resgate e provento não entram aqui (aparecem na página de investimentos).
// ---------------------------------------------------------------------
import { SEM_CATEGORIA, tituloDe } from "./categorias";
import { diaDoLancamento } from "./competencia";
import { diasNoMes, somarMes } from "./datas";
import { mediana, valor as num } from "./numero";

const soma = (lista) => lista.reduce((s, x) => s + num(x.valor), 0);

const ehGasto = (x) => x.tipo === "saida";
const grupo = (x) => x.categorias?.grupo ?? "discricionario";

// ---------------------------------------------------------------------
// Sobra do mês: a MESMA conta no Dashboard, no Orçamento e em Transações.
//  * antes   = entradas − gastos (número principal: investir não é gastar);
//  * aportes = aportes (tipo "aporte") + saídas antigas do grupo Investimento;
//  * depois  = antes − aportes (o que ficou na conta depois de investir).
// Benefícios (VA/VR/VT) entram: o crédito é entrada e o que pagam é gasto.
// Transferência, pagamento de fatura, resgate e provento ficam fora.
// grupoDe: como achar o grupo da categoria do lançamento (cada página
// busca os lançamentos de um jeito).
// ---------------------------------------------------------------------
export function sobraDoMes(lanc, grupoDe = grupo) {
  let entradas = 0;
  let gastos = 0;
  let aportes = 0;
  for (const x of lanc) {
    const v = num(x.valor);
    if (x.tipo === "entrada") entradas += v;
    else if (x.tipo === "aporte") aportes += v;
    else if (x.tipo === "saida") {
      if (grupoDe(x) === "investimento") aportes += v;
      else gastos += v;
    }
  }
  const antes = entradas - gastos;
  return { entradas, gastos, aportes, antes, depois: antes - aportes };
}

// ---------------------------------------------------------------------
// Situação de uma linha do orçado (Orçamento e Início):
//  sem_orcamento | ok | atencao (>= 80%) | estourou (> 100%) | meta_ok
// modo: "meta" (quanto mais, melhor) ou "limite" (não pode passar).
// chave: a classificação da linha; só "fixo" muda a regra: chegar em 100%
// é o esperado (o aluguel vem inteiro), então não há "atenção".
// ---------------------------------------------------------------------

// A partir de quanto do orçado a barra fica amarela
export const LIMITE_ATENCAO = 0.8;

export function situacao(orcado, realizado, modo, chave) {
  if (!orcado)
    return realizado > 0 && modo === "limite" ? "sem_orcamento" : "ok";
  const pct = realizado / orcado;
  if (modo === "meta") return pct >= 1 ? "meta_ok" : "ok";
  if (pct > 1) return "estourou";
  if (pct >= LIMITE_ATENCAO && chave !== "fixo") return "atencao";
  return "ok";
}

export function resumo(lanc) {
  const saidas = lanc.filter(ehGasto);
  const porGrupo = (g) => soma(saidas.filter((x) => grupo(x) === g));
  const s = sobraDoMes(lanc);

  const fixos = porGrupo("fixo");
  const essenciais = porGrupo("essencial");
  const discricionarios = porGrupo("discricionario");

  return {
    entradas: s.entradas,
    // Saídas = só gasto. O que foi investido fica em "investiu".
    saidas: s.gastos,
    investiu: s.aportes,
    fixos,
    essenciais,
    discricionarios,
    sobra: s.antes, // antes de investir (número principal)
    sobraDepois: s.depois, // depois dos aportes
  };
}

// Orçado do mês somado por grupo: { entrada, fixo, essencial, discricionario, investimento }
// Saída sem grupo conta como discricionario (mesma regra do resumo).
// orcadoMetas: quanto as metas com prazo pedem por mês (soma no investimento).
export function orcadoPorGrupo(orcamentos, categorias, orcadoMetas = 0) {
  const cat = Object.fromEntries(categorias.map((c) => [c.id, c]));
  const g = {
    entrada: 0,
    fixo: 0,
    essencial: 0,
    discricionario: 0,
    investimento: num(orcadoMetas),
  };
  orcamentos.forEach((o) => {
    const c = cat[o.categoria_id];
    if (!c) return;
    const chave =
      c.tipo === "entrada" ? "entrada" : (c.grupo ?? "discricionario");
    g[chave] += num(o.valor);
  });
  return g;
}

// Cascata da renda até a sobra (Entradas → Fixos → Essenciais →
// Supérfluos → Sobra antes de investir → Investido). Com o orçado (opcional), cada barra ganha:
//  * orcado: quanto foi planejado para ela;
//  * marca: altura da linha tracejada do orçado no gráfico (onde a barra
//    deveria terminar);
//  * situacao/alerta: mesma regra da página Orçamento (80% / passou).
export function cascata(r, orc = null) {
  const extra = (valor, orcado, chave, modo, marca) => {
    if (!orc || !orcado)
      return { orcado: null, marca: null, situacao: "ok", alerta: false };
    const s = situacao(orcado, valor, modo, chave);
    return {
      orcado,
      marca,
      situacao: s,
      alerta: s === "atencao" || s === "estourou",
    };
  };

  let topo = r.entradas;
  const passo = (chave, valor, modo = "limite") => {
    const antes = topo;
    topo -= valor;
    const orcado = orc?.[chave] ?? 0;
    return {
      nome: tituloDe(chave),
      chave,
      base: Math.max(topo, 0),
      valor,
      tipo: "saida",
      ...extra(valor, orcado, chave, modo, Math.max(antes - orcado, 0)),
    };
  };

  // Sobra orçada antes de investir (mesma regra do número principal)
  const sobraOrcada = orc
    ? orc.entrada - orc.fixo - orc.essencial - orc.discricionario
    : 0;

  const barras = [
    {
      nome: tituloDe("entrada"),
      chave: "entrada",
      base: 0,
      valor: r.entradas,
      tipo: "total",
      ...extra(r.entradas, orc?.entrada, "entrada", "meta", orc?.entrada),
    },
    passo("fixo", r.fixos),
    passo("essencial", r.essenciais),
    passo("discricionario", r.discricionarios),
  ];
  // Sobra antes de investir e, depois dela, o que foi investido
  barras.push({
    nome: "Sobra",
    chave: "sobra",
    base: 0,
    valor: Math.max(r.sobra, 0),
    tipo: "total",
    depois: r.sobraDepois,
    ...extra(
      Math.max(r.sobra, 0),
      Math.max(sobraOrcada, 0),
      "sobra",
      "meta",
      Math.max(sobraOrcada, 0),
    ),
  });
  // Investido desce a partir da sobra. Pode passar de zero (investiu mais do
  // que sobrou): a barra vai abaixo do eixo, sem cortar.
  const orcInv = orc?.investimento ?? 0;
  barras.push({
    nome: "Investido",
    chave: "investimento",
    base: r.sobra - r.investiu,
    valor: r.investiu,
    tipo: "aporte",
    depois: r.sobraDepois,
    ...extra(r.investiu, orcInv, "investimento", "meta", r.sobra - orcInv),
  });
  return barras;
}

// Gasto acumulado dia a dia (sem investimento): [valor do dia 1, dia 2, ...]
// Cada gasto entra no dia em que conta (a compra no crédito, no vencimento
// da fatura; veja utils/competencia.js).
function acumulado(lanc, ano, mes) {
  const dias = diasNoMes(ano, mes);
  const porDia = Array(dias).fill(0);
  lanc
    .filter((x) => ehGasto(x) && grupo(x) !== "investimento")
    .forEach((x) => {
      const [a, m, d] = diaDoLancamento(x).split("-").map(Number);
      if (a === ano && m === mes && d >= 1 && d <= dias)
        porDia[d - 1] += num(x.valor);
    });
  let acc = 0;
  return porDia.map((v) => (acc += v));
}

// { ano, mes } de n meses antes de ano/mes
export const mesAntes = (ano, mes, n) => somarMes(ano, mes, -n);

// Ritmo do mês comparado com o "mês típico".
// Mês típico = para cada dia, a mediana do gasto acumulado até aquele dia
// nos meses anteriores que tiveram gasto (até "meses" meses para trás).
// lancMes: gastos do mês escolhido | lancAntes: gastos dos meses anteriores
// diaHoje: no mês atual, a linha do mês para em hoje (null = mês inteiro)
// Devolve { pontos: [{ dia, gasto, tipico }], qtdMeses, diaRef, diferenca }
export function ritmoComparado(
  lancMes,
  lancAntes,
  ano,
  mes,
  meses = 6,
  diaHoje = null,
) {
  const atual = acumulado(lancMes, ano, mes);

  const anteriores = Array.from({ length: meses }, (_, i) => {
    const m = mesAntes(ano, mes, i + 1);
    return acumulado(lancAntes, m.ano, m.mes);
  }).filter((serie) => serie[serie.length - 1] > 0);

  // Mês mais curto: depois do último dia, repete o total dele
  const noDia = (serie, i) => serie[Math.min(i, serie.length - 1)];

  const pontos = atual.map((gasto, i) => ({
    dia: i + 1,
    gasto: diaHoje != null && i + 1 > diaHoje ? null : gasto,
    tipico: anteriores.length
      ? mediana(anteriores.map((serie) => noDia(serie, i)))
      : null,
  }));

  // Dia usado no texto: hoje (mês atual) ou o último dia do mês
  const diaRef = diaHoje ?? atual.length;
  const ref = pontos[diaRef - 1];
  const diferenca = ref && ref.tipico != null ? ref.gasto - ref.tipico : null;

  return { pontos, qtdMeses: anteriores.length, diaRef, diferenca };
}

// Gasto do mês por categoria, comparado com o orçado (mesma regra da
// página Orçamento). orcamentos: [{ categoria_id, valor }] do mês.
// Cada item: { id, categoria, gasto, orcado, pct, restante, situacao, alerta }
//  * alerta = chegou a 80% do orçado (menos Fixos) ou passou do orçado;
//  * os em alerta vêm primeiro (maior % antes), depois o resto por gasto.
export function porCategoria(lanc, orcamentos = []) {
  const orcadoPor = Object.fromEntries(
    orcamentos.map((o) => [o.categoria_id, num(o.valor)]),
  );
  const m = {};
  lanc.filter(ehGasto).forEach((x) => {
    const id = x.categoria_id ?? SEM_CATEGORIA;
    m[id] ??= {
      id,
      categoria: x.categorias?.nome || "Sem categoria",
      grupo: x.categorias?.grupo ?? null,
      gasto: 0,
    };
    m[id].gasto += num(x.valor);
  });

  return Object.values(m)
    .map((c) => {
      const orcado = orcadoPor[c.id] ?? null;
      const modo = c.grupo === "investimento" ? "meta" : "limite";
      const s = situacao(orcado, c.gasto, modo, c.grupo);
      return {
        ...c,
        orcado,
        pct: orcado ? c.gasto / orcado : null,
        restante: orcado != null ? orcado - c.gasto : null,
        situacao: s,
        alerta: s === "atencao" || s === "estourou",
      };
    })
    .sort((a, b) =>
      a.alerta !== b.alerta
        ? a.alerta
          ? -1
          : 1
        : a.alerta
          ? b.pct - a.pct
          : b.gasto - a.gasto,
    );
}
