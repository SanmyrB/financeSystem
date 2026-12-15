// ---------------------------------------------------------------------
// Previsão da sobra do mês atual (card "Saldo total" do Início).
//
// sobra prevista = entradas esperadas − o que já saiu − fixos que faltam
//
// * Entradas esperadas: para cada categoria de entrada, o que já entrou ou,
//   se ainda não entrou tudo, o esperado (o orçado ou, sem orçado, a mediana
//   dos meses anteriores). Assim a previsão já vale antes do salário cair.
// * O que já saiu: os gastos do mês, pela mesma regra da sobra (a compra no
//   crédito conta no mês em que a fatura vence; investimento não é gasto).
// * Fixos que faltam: para cada categoria de gasto fixo, o que falta para
//   chegar ao esperado (orçado ou mediana).
//
// Os gastos variáveis (essenciais e supérfluos) não entram no número
// principal: ele é o teto do que ainda dá para gastar com eles. A linha
// "comOrcado" mostra a sobra se eles chegarem ao orçado.
//
// Na mediana, mês sem lançamento conta como zero, para que uma entrada ou
// um gasto de uma vez só (13º, IPVA) não vire esperado todo mês. Só entram
// os meses desde o primeiro lançamento, para quem começou há pouco.
// ---------------------------------------------------------------------
import { sobraDoMes } from "./metricas";

const num = (v) => Number(v) || 0;

function mediana(vals) {
  const v = [...vals].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const p = (n) => String(n).padStart(2, "0");

// Meses "AAAA-MM" de [inicio, fim) a partir do mês de "desde" (a data do
// primeiro lançamento). Sem desde, todos.
export function mesesDaJanela(inicio, fim, desde) {
  const meses = [];
  let [ano, mes] = inicio.split("-").map(Number);
  const ate = fim.slice(0, 7);
  const primeiro = desde ? desde.slice(0, 7) : "";
  for (;;) {
    const m = `${ano}-${p(mes)}`;
    if (m >= ate) break;
    if (m >= primeiro) meses.push(m);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
  }
  return meses;
}

// historico: lançamentos dos meses anteriores, com "mes" (o mês em que
// contam; veja services/searchCategory.js). meses: os da janela que valem.
// -> { [categoria_id]: mediana mensal, contando zero no mês sem lançamento }
export function medianaComZeros(historico, meses) {
  if (!meses.length) return {};
  const validos = new Set(meses);
  const porCategoria = {};
  for (const l of historico) {
    const mes = l.mes ?? String(l.data).slice(0, 7);
    if (l.categoria_id == null || !validos.has(mes)) continue;
    porCategoria[l.categoria_id] ??= {};
    porCategoria[l.categoria_id][mes] =
      (porCategoria[l.categoria_id][mes] ?? 0) + num(l.valor);
  }
  return Object.fromEntries(
    Object.entries(porCategoria).map(([id, porMes]) => [
      id,
      mediana(meses.map((m) => porMes[m] ?? 0)),
    ]),
  );
}

// Quanto foi lançado no mês em cada categoria (entradas e saídas)
function realizadoPorCategoria(lancamentos) {
  const r = {};
  for (const l of lancamentos) {
    if (l.categoria_id == null) continue;
    if (l.tipo !== "entrada" && l.tipo !== "saida") continue;
    r[l.categoria_id] = (r[l.categoria_id] ?? 0) + num(l.valor);
  }
  return r;
}

const VARIAVEIS = ["essencial", "discricionario"];

// lancamentos: os que contam no mês atual (services/searchData.js)
// categorias: as do espaço (com tipo, grupo, ativa e valor_orcado)
// historico + meses: para a mediana (veja medianaComZeros)
// Devolve {
//   sobra,               // prevista, antes dos aportes
//   comOrcado,           // se os variáveis chegarem ao orçado (null: nada orçado faltando)
//   entradas,            // esperadas
//   faltaEntrar: [{ nome, valor }],
//   gastos,              // o que já saiu
//   fixosQueFaltam: [{ nome, valor }],
//   fixos,               // total que falta
//   variaveis,           // o que falta do orçado dos variáveis
// }
export function previsaoDaSobra({ lancamentos, categorias, historico, meses }) {
  const realizado = realizadoPorCategoria(lancamentos);
  const mediana = medianaComZeros(historico, meses);
  const esperado = (c) =>
    c.valor_orcado != null ? num(c.valor_orcado) : (mediana[c.id] ?? 0);
  const falta = (c, alvo) => Math.max(0, alvo - (realizado[c.id] ?? 0));
  const porValor = (a, b) => b.valor - a.valor;

  const ativas = categorias.filter((c) => c.ativa !== false);
  const mes = sobraDoMes(lancamentos);

  const faltaEntrar = ativas
    .filter((c) => c.tipo === "entrada")
    .map((c) => ({ nome: c.nome, valor: falta(c, esperado(c)) }))
    .filter((x) => x.valor > 0)
    .sort(porValor);

  const fixosQueFaltam = ativas
    .filter((c) => c.tipo === "saida" && c.grupo === "fixo")
    .map((c) => ({ nome: c.nome, valor: falta(c, esperado(c)) }))
    .filter((x) => x.valor > 0)
    .sort(porValor);

  const variaveis = ativas
    .filter(
      (c) =>
        c.tipo === "saida" &&
        VARIAVEIS.includes(c.grupo) &&
        c.valor_orcado != null,
    )
    .reduce((s, c) => s + falta(c, num(c.valor_orcado)), 0);

  const soma = (xs) => xs.reduce((s, x) => s + x.valor, 0);
  const entradas = mes.entradas + soma(faltaEntrar);
  const fixos = soma(fixosQueFaltam);
  const sobra = entradas - mes.gastos - fixos;

  return {
    sobra,
    comOrcado: variaveis > 0 ? sobra - variaveis : null,
    entradas,
    faltaEntrar,
    gastos: mes.gastos,
    fixosQueFaltam,
    fixos,
    variaveis,
  };
}
