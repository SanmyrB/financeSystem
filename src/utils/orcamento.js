// Cálculos e textos da página Orçamento (a página só exibe)
import { situacao, sobraDoMes } from "./metricas";
import { mensagemDoErro } from "./erros";
import { classificacaoDe, SEM_CATEGORIA, tituloDe } from "./categorias";
import { mesDoLancamento } from "./competencia";
import { arredondarCentavos, mediana, valor } from "./numero";

// A situação de cada linha (situacao) fica em utils/metricas.js, junto da
// sobra do mês

// Gasto que vence uma vez por ano (IPVA, IPTU, matrícula): o valor do ano
// vira o orçado de cada mês, em centavos redondos. 1200 -> 100
export const mensalDoAnual = (anual) => arredondarCentavos(anual / 12);

// Seções na ordem da tela, com o título do grupo (utils/categorias.js).
// "meta" = quanto mais perto (ou acima) do orçado, melhor (entrada e
// investimento); "limite" = não pode passar.
const SECOES = [
  ["a_classificar", "limite"],
  ["entrada", "meta"],
  ["fixo", "limite"],
  ["essencial", "limite"],
  ["discricionario", "limite"],
  ["investimento", "meta"],
].map(([chave, modo]) => ({ chave, titulo: tituloDe(chave), modo }));

// ---------- Orçado ----------
// Valor fixo de cada categoria -> [{ categoria_id, valor }], o mesmo formato
// que montarSecoes e o Dashboard usam
export const orcadosDasCategorias = (categorias) =>
  categorias
    .filter((c) => c.valor_orcado != null)
    .map((c) => ({ categoria_id: c.id, valor: Number(c.valor_orcado) }));

// ---------- Realizado ----------
// Total de cada categoria nos lançamentos do mês -> { [categoria_id]: total }.
// Saída sem categoria fica na chave SEM_CATEGORIA; o resto sem categoria
// fica de fora.
export function totalPorCategoria(lancamentos) {
  const r = {};
  for (const l of lancamentos) {
    const chave =
      l.categoria_id ?? (l.tipo === "saida" ? SEM_CATEGORIA : null);
    if (chave === null) continue;
    r[chave] = (r[chave] ?? 0) + valor(l.valor);
  }
  return r;
}

// ---------- Histórico ----------
// Lançamentos dos meses anteriores -> { [categoria_id]: { mediana, meses } }
// Conta só os meses em que a categoria teve lançamento (mês sem gasto
// não puxa a mediana para baixo). meses = em quantos meses apareceu.
export function medianaPorCategoria(lancamentos) {
  const porMes = {}; // { categoria_id: { "AAAA-MM": total } }
  for (const l of lancamentos) {
    if (l.categoria_id == null) continue;
    // O mês em que conta (a compra no crédito, o da fatura)
    const mes = mesDoLancamento(l);
    porMes[l.categoria_id] ??= {};
    porMes[l.categoria_id][mes] =
      (porMes[l.categoria_id][mes] ?? 0) + valor(l.valor);
  }
  return Object.fromEntries(
    Object.entries(porMes).map(([id, meses]) => {
      const totais = Object.values(meses);
      return [id, { mediana: mediana(totais), meses: totais.length }];
    }),
  );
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
  const creditoDe = (b) => valor(b.credito_mensal);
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
      (s, c) => s + valor(c.valor_orcado) * parte(b, c.id),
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
      if (l.tipo === "entrada") recebido += valor(l.valor);
      else if (l.tipo === "saida") usado += valor(l.valor);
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
    const v = valor(l.valor);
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
  const semCategoria = realizado[SEM_CATEGORIA] ?? 0;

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

// Quantas categorias ativas ainda estão "A classificar"
export const pendentes = (categorias) =>
  categorias.filter((c) => c.ativa && classificacaoDe(c) === "a_classificar")
    .length;

// Mensagem dos erros ao criar ou mudar uma categoria (quem chama registra
// o erro no console)
export function mensagemDaCategoria(err, acao = "salvar") {
  // Gatilho do banco: só o dono do espaço marca/desmarca "privada"
  // (supabase/seguranca-categorias.sql)
  if (String(err?.message).includes("so_dono_muda_privada"))
    return "Só o dono do espaço pode marcar ou desmarcar uma categoria como privada.";
  return mensagemDoErro(err, acao, {
    23505: "Já existe uma categoria com esse nome.",
    42501: "Você não tem permissão para mudar esta categoria.",
  });
}
