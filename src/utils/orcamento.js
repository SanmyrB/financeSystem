// Cálculos e textos da página Orçamento (a página só exibe)
import { sobraDoMes } from "./metricas";
import { mensagemDoErro } from "./erros";

// Valor em reais (utils/moeda.js). Nas telas, use o hook useMoeda, que
// respeita o "ocultar valores"
export { brl } from "./moeda";

// "1.234,56" e "12.50" -> número | "" -> null | "abc" -> NaN (ver numero.js)
export { paraNumero } from "./numero";

// 1234.5 -> "1.234,50" | null -> ""
export const paraTexto = (v) =>
  v === null || v === undefined
    ? ""
    : Number(v).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

// Gasto que vence uma vez por ano (IPVA, IPTU, matrícula): o valor do ano
// vira o orçado de cada mês, em centavos redondos. 1200 -> 100
export const mensalDoAnual = (anual) => Math.round((anual / 12) * 100) / 100;

// ---------- Meses ----------
const p = (n) => String(n).padStart(2, "0");

// (2026, 11) -> "2026-11-01" (o banco guarda o mês sempre no dia 1)
export const mesParaData = (ano, mes) => `${ano}-${p(mes)}-01`;

export const mesAnterior = (ano, mes) =>
  mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 };

// Período dos n meses antes de ano/mes: { inicio, fim } (fim exclusivo)
export function janelaHistorico(ano, mes, n = 6) {
  const t = ano * 12 + (mes - 1) - n;
  return {
    inicio: mesParaData(Math.floor(t / 12), (t % 12) + 1),
    fim: mesParaData(ano, mes),
  };
}

// ---------- Classificação ----------
// Na tela é um campo só; no banco vira tipo + grupo da categoria.
// "Supérfluos" é o grupo "discricionario" (mesmo nome usado no Dashboard).
export const CLASSIFICACOES = [
  { valor: "entrada", rotulo: "Entrada", tipo: "entrada", grupo: null },
  { valor: "fixo", rotulo: "Fixo", tipo: "saida", grupo: "fixo" },
  {
    valor: "essencial",
    rotulo: "Essencial",
    tipo: "saida",
    grupo: "essencial",
  },
  {
    valor: "discricionario",
    rotulo: "Supérfluo",
    tipo: "saida",
    grupo: "discricionario",
  },
  {
    valor: "investimento",
    rotulo: "Investimento",
    tipo: "saida",
    grupo: "investimento",
  },
  {
    valor: "a_classificar",
    rotulo: "A classificar",
    tipo: "saida",
    grupo: null,
  },
];

export const classificacaoDe = (c) =>
  c.tipo === "entrada" ? "entrada" : (c.grupo ?? "a_classificar");

export function camposDaClassificacao(valor) {
  const { tipo, grupo } = CLASSIFICACOES.find((x) => x.valor === valor);
  return { tipo, grupo };
}

// Seções na ordem da tela. "meta" = quanto mais perto (ou acima) do
// orçado, melhor (entrada e investimento); "limite" = não pode passar.
const SECOES = [
  { chave: "a_classificar", titulo: "A classificar", modo: "limite" },
  { chave: "entrada", titulo: "Entradas", modo: "meta" },
  { chave: "fixo", titulo: "Fixos", modo: "limite" },
  { chave: "essencial", titulo: "Essenciais", modo: "limite" },
  { chave: "discricionario", titulo: "Supérfluos", modo: "limite" },
  { chave: "investimento", titulo: "Investimentos", modo: "meta" },
];

// A partir de quanto do orçado a barra fica amarela
export const LIMITE_ATENCAO = 0.8;

// ---------- Orçado ----------
// Valor fixo de cada categoria -> [{ categoria_id, valor }], o mesmo formato
// que montarSecoes e o Dashboard usam
export const orcadosDasCategorias = (categorias) =>
  categorias
    .filter((c) => c.valor_orcado != null)
    .map((c) => ({ categoria_id: c.id, valor: Number(c.valor_orcado) }));

// ---------- Realizado ----------
// Lançamentos do mês (só entrada e saída) -> { [categoria_id]: total }
// Saída sem categoria fica na chave "sem".
export function realizadoPorCategoria(lancamentos) {
  const r = {};
  for (const l of lancamentos) {
    const chave = l.categoria_id ?? (l.tipo === "saida" ? "sem" : null);
    if (chave === null) continue;
    r[chave] = (r[chave] ?? 0) + (Number(l.valor) || 0);
  }
  return r;
}

// ---------- Histórico ----------
function mediana(vals) {
  const v = [...vals].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// Lançamentos dos meses anteriores -> { [categoria_id]: { mediana, meses } }
// Conta só os meses em que a categoria teve lançamento (mês sem gasto
// não puxa a mediana para baixo). meses = em quantos meses apareceu.
export function medianaPorCategoria(lancamentos) {
  const porMes = {}; // { categoria_id: { "AAAA-MM": total } }
  for (const l of lancamentos) {
    if (l.categoria_id == null) continue;
    // "mes": o mês em que conta (a compra no crédito, o da fatura; veja
    // utils/competencia.js). Sem ele, o mês da data.
    const mes = l.mes ?? String(l.data).slice(0, 7);
    porMes[l.categoria_id] ??= {};
    porMes[l.categoria_id][mes] =
      (porMes[l.categoria_id][mes] ?? 0) + (Number(l.valor) || 0);
  }
  return Object.fromEntries(
    Object.entries(porMes).map(([id, meses]) => {
      const totais = Object.values(meses);
      return [id, { mediana: mediana(totais), meses: totais.length }];
    }),
  );
}

// Situação de uma linha:
//  sem_orcamento | ok | atencao (>= 80%) | estourou (> 100%) | meta_ok
// Fixo não tem "atenção": chegar em 100% é o esperado (o aluguel vem inteiro).
export function situacao(orcado, realizado, modo, chave) {
  if (!orcado)
    return realizado > 0 && modo === "limite" ? "sem_orcamento" : "ok";
  const pct = realizado / orcado;
  if (modo === "meta") return pct >= 1 ? "meta_ok" : "ok";
  if (pct > 1) return "estourou";
  if (pct >= LIMITE_ATENCAO && chave !== "fixo") return "atencao";
  return "ok";
}

// Junta categorias + orçado + realizado e separa por seção.
// Categoria desativada só aparece se pedir, ou se teve lançamento no mês.
export function montarSecoes(
  categorias,
  orcamentos,
  realizado,
  mostrarInativas = false,
) {
  const orcadoPor = Object.fromEntries(
    orcamentos.map((o) => [o.categoria_id, Number(o.valor)]),
  );

  return SECOES.map(({ chave, titulo, modo }) => {
    const itens = categorias
      .filter((c) => classificacaoDe(c) === chave)
      .filter((c) => c.ativa || mostrarInativas || realizado[c.id] > 0)
      .map((c) => {
        const orcado = orcadoPor[c.id] ?? null;
        const feito = realizado[c.id] ?? 0;
        return {
          ...c,
          orcado,
          realizado: feito,
          restante: (orcado ?? 0) - feito,
          pct: orcado ? feito / orcado : null,
          situacao: situacao(orcado, feito, modo, chave),
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    const orcado = itens.reduce((s, c) => s + (c.orcado ?? 0), 0);
    const feito = itens.reduce((s, c) => s + c.realizado, 0);
    return {
      chave,
      titulo,
      modo,
      itens,
      orcado,
      realizado: feito,
      pct: orcado ? feito / orcado : null,
      situacao: situacao(orcado, feito, modo, chave),
    };
  }).filter((s) => s.itens.length > 0);
}

// Põe as linhas das metas (e "Aportes sem meta") na seção Investimentos,
// criando a seção se ela não existir. linhas: linhasInvestimentoOrcamento()
// de utils/investimentos. Linha sintética não é categoria: não tem
// classificação nem orçado editável aqui (o orçado vem do prazo da meta).
export function incluirMetasNasSecoes(secoes, linhas) {
  if (!linhas.length) return secoes;
  const modo = "meta";
  const chave = "investimento";
  const itens = linhas.map((l) => ({
    ...l,
    restante: (l.orcado ?? 0) - l.realizado,
    pct: l.orcado ? l.realizado / l.orcado : null,
    situacao: situacao(l.orcado, l.realizado, modo, chave),
  }));

  const atual = secoes.find((s) => s.chave === chave);
  const base = atual ?? {
    ...SECOES.find((s) => s.chave === chave),
    itens: [],
  };
  const todos = [...itens, ...base.itens];
  const orcado = todos.reduce((s, c) => s + (c.orcado ?? 0), 0);
  const feito = todos.reduce((s, c) => s + c.realizado, 0);
  const nova = {
    ...base,
    itens: todos,
    orcado,
    realizado: feito,
    pct: orcado ? feito / orcado : null,
    situacao: situacao(orcado, feito, modo, chave),
  };
  return atual
    ? secoes.map((s) => (s === atual ? nova : s))
    : [...secoes, nova];
}

// ---------- Benefícios (VA, VR, VT) ----------
// Benefício só paga o que está ligado a ele (VA -> Mercado...). Por isso a
// sobra fica em duas:
//  * sobra livre: o que entra fora dos benefícios menos o que sai da conta;
//  * sobra de benefícios: crédito dos benefícios menos o que eles pagam.
// O que o orçado de uma categoria passar do benefício sai da sobra livre.

// Classificações de saída que um benefício pode pagar
const PAGAVEIS = ["fixo", "essencial", "discricionario", "a_classificar"];
export const podeSerPagoPorBeneficio = (c) =>
  c.tipo === "saida" && PAGAVEIS.includes(classificacaoDe(c));

// beneficios: [{ id, nome, credito_mensal }]
// ligacoes:   [{ carteira_id, categoria_id }]
// categorias: com valor_orcado | lancamentos: do mês, com carteira_id
//
// Categoria ligada a MAIS DE UM benefício (ex.: Mercado no VA e no VR):
// o orçado dela é dividido entre eles na proporção do crédito de cada um.
// Antes, o primeiro benefício em ordem alfabética ficava com a categoria
// inteira e o outro aparecia com "sobra" que não existia de verdade.
// Cada benefício traz "compartilhadas": [{ id, nome, com: ["VR"], parte }]
// para a tela avisar.
//
// Devolve { lista: [{ id, nome, credito, recebido, usado, sobraRealizada,
//   entradas: [cat], saidas: [cat], compartilhadas, orcadoCategorias,
//   cobertura, falta, sobraOrcada }], idsCarteira, idsCredito,
//   creditoPorCategoria, totais }
export function montarBeneficios(
  beneficios,
  ligacoes,
  categorias,
  lancamentos,
) {
  const catPor = Object.fromEntries(categorias.map((c) => [c.id, c]));
  const idsCarteira = new Set(beneficios.map((b) => b.id));
  const creditoDe = (b) => Number(b.credito_mensal) || 0;
  const nomePor = Object.fromEntries(beneficios.map((b) => [b.id, b.nome]));

  // Categorias de saída (ativas) ligadas a cada benefício
  const saidasDe = (b) =>
    ligacoes
      .filter((l) => l.carteira_id === b.id)
      .map((l) => catPor[l.categoria_id])
      .filter((c) => c && c.ativa && podeSerPagoPorBeneficio(c))
      .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));

  // Quais benefícios pagam cada categoria: { categoria_id: [benefício] }
  const donos = {};
  for (const b of beneficios)
    for (const c of saidasDe(b)) (donos[c.id] ??= []).push(b);

  // Parte (0 a 1) do orçado da categoria que cabe ao benefício b
  function parte(b, categoriaId) {
    const lista = donos[categoriaId] ?? [];
    if (lista.length <= 1) return 1;
    const total = lista.reduce((s, x) => s + creditoDe(x), 0);
    return total > 0 ? creditoDe(b) / total : 1 / lista.length;
  }

  const idsCredito = new Set();
  const creditoPorCategoria = {}; // { categoria_entrada_id: soma dos créditos }

  const lista = beneficios.map((b) => {
    const ligadas = ligacoes
      .filter((l) => l.carteira_id === b.id)
      .map((l) => catPor[l.categoria_id])
      .filter(Boolean);
    const entradas = ligadas.filter((c) => c.tipo === "entrada");
    const saidas = ligadas
      .filter(podeSerPagoPorBeneficio)
      .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
    const credito = creditoDe(b);

    for (const c of entradas) {
      idsCredito.add(c.id);
      creditoPorCategoria[c.id] = (creditoPorCategoria[c.id] ?? 0) + credito;
    }

    // Quanto do orçado das categorias ligadas é deste benefício
    const ativas = saidasDe(b);
    const orcadoCategorias = ativas.reduce(
      (s, c) => s + (Number(c.valor_orcado) || 0) * parte(b, c.id),
      0,
    );
    const cobertura = Math.min(credito, orcadoCategorias);

    const compartilhadas = ativas
      .filter((c) => (donos[c.id] ?? []).length > 1)
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        com: donos[c.id].filter((x) => x.id !== b.id).map((x) => nomePor[x.id]),
        parte: parte(b, c.id),
      }));

    let recebido = 0;
    let usado = 0;
    for (const l of lancamentos) {
      if (l.carteira_id !== b.id) continue;
      if (l.tipo === "entrada") recebido += Number(l.valor) || 0;
      else if (l.tipo === "saida") usado += Number(l.valor) || 0;
    }

    return {
      id: b.id,
      nome: b.nome,
      credito_mensal: b.credito_mensal,
      credito,
      entradas,
      saidas,
      compartilhadas,
      orcadoCategorias,
      cobertura,
      falta: orcadoCategorias - cobertura, // vai para a sobra livre
      sobraOrcada: credito - cobertura,
      recebido,
      usado,
      sobraRealizada: recebido - usado,
    };
  });

  const soma = (campo) => lista.reduce((s, b) => s + b[campo], 0);
  return {
    lista,
    idsCarteira,
    idsCredito,
    creditoPorCategoria,
    totais: {
      credito: soma("credito"),
      cobertura: soma("cobertura"),
      falta: soma("falta"),
      sobraOrcada: soma("sobraOrcada"),
      recebido: soma("recebido"),
      usado: soma("usado"),
      sobraRealizada: soma("sobraRealizada"),
    },
  };
}

// Orçado de cada categoria, com a categoria de entrada do benefício valendo
// a soma do crédito mensal dos benefícios ligados a ela (um lugar só para
// editar: o card do benefício)
export function orcadosComBeneficios(categorias, creditoPorCategoria) {
  return categorias
    .filter((c) => c.valor_orcado != null || c.id in creditoPorCategoria)
    .map((c) => ({
      categoria_id: c.id,
      valor:
        c.id in creditoPorCategoria
          ? creditoPorCategoria[c.id]
          : Number(c.valor_orcado),
    }));
}

// Realizado fora dos benefícios: lançamentos que não estão numa carteira de
// benefício (compra no crédito conta aqui, porque a fatura sai da conta)
function realizadoLivre(lancamentos, categorias, idsCarteira) {
  const catPor = Object.fromEntries(categorias.map((c) => [c.id, c]));
  const r = { entradas: 0, saidas: 0, investimentos: 0 };
  for (const l of lancamentos) {
    if (idsCarteira.has(l.carteira_id)) continue;
    const v = Number(l.valor) || 0;
    const cat = catPor[l.categoria_id];
    if (l.tipo === "entrada") {
      r.entradas += v;
    } else if (l.tipo === "aporte") {
      r.investimentos += v;
    } else if (cat && classificacaoDe(cat) === "investimento") {
      r.investimentos += v;
    } else {
      r.saidas += v;
    }
  }
  return r;
}

// Totais do topo. Saídas = fixos + essenciais + supérfluos + a classificar
// (+ gasto sem categoria no realizado). Investimento fica à parte.
//
// Sobra do mês (sobra.realizado) usa sobraDoMes, a MESMA conta do Dashboard
// e de Transações: antes de investir é o número principal e "depois" desconta
// os aportes. O orçado segue a mesma regra.
// Com benefícios, a sobra também vem separada em "na conta" (livre) e "nos
// benefícios" (só vale nas categorias ligadas). livre + benefícios = sobra.
export function resumoOrcamento(
  secoes,
  realizado,
  beneficios,
  lancamentos,
  categorias,
) {
  const soma = (filtro, campo) =>
    secoes.filter(filtro).reduce((s, x) => s + x[campo], 0);
  const ehEntrada = (s) => s.chave === "entrada";
  const ehInvest = (s) => s.chave === "investimento";
  const ehSaida = (s) => !ehEntrada(s) && !ehInvest(s);
  const semCategoria = realizado.sem ?? 0;

  const catPor = Object.fromEntries(categorias.map((c) => [c.id, c]));
  const mes = sobraDoMes(lancamentos, (l) => catPor[l.categoria_id]?.grupo);

  const entradas = {
    orcado: soma(ehEntrada, "orcado"),
    realizado: mes.entradas,
  };
  const saidas = {
    orcado: soma(ehSaida, "orcado"),
    realizado: mes.gastos,
  };
  const investimentos = {
    orcado: soma(ehInvest, "orcado"),
    realizado: mes.aportes,
  };
  const antesOrcado = entradas.orcado - saidas.orcado;
  const sobra = {
    orcado: antesOrcado,
    realizado: mes.antes,
    depoisOrcado: antesOrcado - investimentos.orcado,
    depoisRealizado: mes.depois,
  };

  const base = { entradas, saidas, investimentos, sobra, semCategoria };
  if (!beneficios || beneficios.lista.length === 0)
    return { ...base, temBeneficios: false };

  const t = beneficios.totais;
  const creditoNasEntradas = Object.values(
    beneficios.creditoPorCategoria,
  ).reduce((s, v) => s + v, 0);
  const livre = realizadoLivre(lancamentos, categorias, beneficios.idsCarteira);

  return {
    ...base,
    temBeneficios: true,
    // Sobra antes de investir que está na conta (dá para usar em qualquer coisa)
    sobraLivre: {
      orcado:
        entradas.orcado - creditoNasEntradas - (saidas.orcado - t.cobertura),
      realizado: livre.entradas - livre.saidas,
    },
    // Sobra que está nos benefícios (só paga as categorias ligadas)
    sobraBeneficios: { orcado: t.sobraOrcada, realizado: t.sobraRealizada },
  };
}

// ---------- Regra 50/30/20 ----------
export const METAS_PADRAO = {
  necessidades: 50,
  superfluos: 30,
  investimentos: 20,
};

// Partes da regra e quais seções entram em cada uma.
// "modo" igual ao das barras: limite = não pode passar; meta = quanto mais, melhor.
const PARTES_REGRA = [
  {
    chave: "necessidades",
    rotulo: "Necessidades",
    secoes: ["fixo", "essencial"],
    modo: "limite",
  },
  {
    chave: "superfluos",
    rotulo: "Supérfluos",
    secoes: ["discricionario", "a_classificar"],
    modo: "limite",
  },
  {
    chave: "investimentos",
    rotulo: "Investimentos",
    secoes: ["investimento"],
    modo: "meta",
  },
];

// Regra 50/30/20 do mês. Base = renda total: o que entrou no mês; se ainda
// não entrou nada, as entradas previstas (baseOrcada = true).
// Saída sem categoria conta em Supérfluos (mesma regra do Dashboard).
// Devolve { renda, baseOrcada, partes: [{ chave, rotulo, meta, valor, pct,
//   orcado, pctOrcado, limite, restante, situacao }], inicioMeta }
export function regra503020(secoes, realizado, resumo, metas = METAS_PADRAO) {
  const baseOrcada = !(resumo.entradas.realizado > 0);
  const renda = baseOrcada ? resumo.entradas.orcado : resumo.entradas.realizado;
  const somaDe = (chaves, campo) =>
    secoes
      .filter((s) => chaves.includes(s.chave))
      .reduce((t, s) => t + s[campo], 0);

  let acumulado = 0;
  const partes = PARTES_REGRA.map(({ chave, rotulo, secoes: chaves, modo }) => {
    const meta = metas[chave];
    const valor =
      somaDe(chaves, "realizado") +
      (chave === "superfluos" ? (realizado.sem ?? 0) : 0);
    const orcado = somaDe(chaves, "orcado");
    const limite = (renda * meta) / 100;
    const inicioMeta = acumulado; // onde a meta desta parte começa na faixa (%)
    acumulado += meta;
    return {
      chave,
      rotulo,
      meta,
      inicioMeta,
      valor,
      orcado,
      pct: renda ? (valor / renda) * 100 : 0,
      pctOrcado: renda ? (orcado / renda) * 100 : 0,
      limite,
      restante: limite - valor,
      situacao: situacao(limite, valor, modo, chave),
    };
  });
  return { renda, baseOrcada, partes };
}

// Valida os percentuais digitados: inteiros de 0 a 100 que somam 100
export function validarMetas(m) {
  const vals = [m.necessidades, m.superfluos, m.investimentos].map(Number);
  if (vals.some((v) => !Number.isInteger(v) || v < 0 || v > 100))
    return "Use números inteiros de 0 a 100.";
  const soma = vals.reduce((a, b) => a + b, 0);
  if (soma !== 100) return `A soma precisa dar 100 (hoje dá ${soma}).`;
  return "";
}

// Quantas categorias ativas ainda estão "A classificar"
export const pendentes = (categorias) =>
  categorias.filter((c) => c.ativa && classificacaoDe(c) === "a_classificar")
    .length;

// Mensagem amigável para erros do Supabase
export function mensagemDeErro(err, acao = "salvar") {
  console.error(err);
  // Gatilho do banco: só o dono do espaço marca/desmarca "privada"
  if (String(err?.message).includes("so_dono_muda_privada"))
    return "Só o dono do espaço pode marcar ou desmarcar uma categoria como privada.";
  return mensagemDoErro(err, acao, {
    23505: "Já existe uma categoria com esse nome.",
    42501: "Você não tem permissão para mudar esta categoria.",
  });
}
