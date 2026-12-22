// Cálculos e textos da página Transações (a página só exibe)
import { paraCampo, paraNumero, valor } from "./numero";
import { semAcento } from "./texto";
import { FORMAS, nomeDaConta, sinal } from "./lancamentos";

// O que cada lançamento é (tipo, forma, sinal, conta) fica em
// utils/lancamentos.js; o CSV e o download, em utils/exportacao.js

// Só entrada e saída abrem no modal. Transferência e pagamento de fatura
// têm regras próprias (o pagamento se desfaz na página Carteira).
export const ehEditavel = (l) => l.tipo === "entrada" || l.tipo === "saida";

export function motivoBloqueio(l) {
  if (l.tipo === "pagamento_fatura")
    return "Pagamento de fatura: desfaça na página Carteira";
  if (l.tipo === "transferencia") return "Transferência não é editável aqui";
  return "";
}

// ---------- Lista agrupada por dia (ordem por data) ----------

const DIAS_DA_SEMANA = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

// Subtítulo do dia: "Quinta, 3 de dezembro" (com o ano, se não é o atual)
export function rotuloDoDia(iso, anoAtual = new Date().getFullYear()) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const data = new Date(ano, mes - 1, dia);
  const nomeMes = data.toLocaleDateString("pt-BR", { month: "long" });
  const doAno = ano !== anoAtual ? ` de ${ano}` : "";
  return `${DIAS_DA_SEMANA[data.getDay()]}, ${dia} de ${nomeMes}${doAno}`;
}

// O que entrou e o que saiu em cada dia, pelo mesmo sinal da lista:
// { "2026-12-03": { entrou, saiu } }
export function totaisPorDia(lista) {
  const centavos = {};
  for (const l of lista) {
    const d = (centavos[l.data] ??= { entrou: 0, saiu: 0 });
    const s = sinal(l);
    if (s > 0) d.entrou += Math.round(Number(l.valor) * 100);
    else if (s < 0) d.saiu += Math.round(Number(l.valor) * 100);
  }
  return Object.fromEntries(
    Object.entries(centavos).map(([dia, d]) => [
      dia,
      { entrou: d.entrou / 100, saiu: d.saiu / 100 },
    ]),
  );
}

// Categorias que aparecem no mês, para o filtro: [{ id, nome }]
export function categoriasDoMes(lista) {
  const mapa = new Map();
  for (const l of lista)
    if (l.categoria_id) mapa.set(l.categoria_id, l.categorias?.nome ?? "—");
  return [...mapa]
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// Conta do lançamento como texto único: "carteira:1" ou "cartao:2"
export function chaveConta(l) {
  return l.forma_pagamento === "credito"
    ? `cartao:${l.cartao_id}`
    : `carteira:${l.carteira_id}`;
}

// Contas que aparecem no mês, para o filtro: [{ chave, nome }]
export function contasDoMes(lista, contas) {
  const mapa = new Map();
  for (const l of lista) {
    const [tipo, id] = chaveConta(l).split(":");
    const fonte = tipo === "cartao" ? contas.cartoes : contas.carteiras;
    const nome = fonte.find((c) => String(c.id) === id)?.nome ?? "—";
    mapa.set(chaveConta(l), tipo === "cartao" ? `${nome} (cartão)` : nome);
  }
  return [...mapa]
    .map(([chave, nome]) => ({ chave, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// Formas de pagamento que aparecem no mês, na ordem de FORMAS
export const formasDoMes = (lista) =>
  Object.keys(FORMAS).filter((f) => lista.some((l) => l.forma_pagamento === f));

// filtros: { busca, tipo: "todos" | "entrada" | "saida",
//            categoria: "" | id, conta: "" | chaveConta, forma: "" | forma }
export function filtrar(lista, filtros, nomes) {
  const termo = semAcento(filtros.busca.trim());
  return lista.filter((l) => {
    if (filtros.tipo !== "todos" && l.tipo !== filtros.tipo) return false;
    if (filtros.categoria && String(l.categoria_id) !== filtros.categoria)
      return false;
    if (filtros.conta && chaveConta(l) !== filtros.conta) return false;
    if (filtros.forma && l.forma_pagamento !== filtros.forma) return false;
    if (!termo) return true;
    const texto = [l.descricao, l.categorias?.nome, nomeDaConta(l, nomes)]
      .map(semAcento)
      .join(" ");
    return texto.includes(termo);
  });
}

// ordem: { campo: "data" | "descricao" | "valor", dir: "asc" | "desc" }
// Valor ordena pelo tamanho (sem sinal): "desc" põe os maiores em cima.
// Empate: o lançamento mais novo primeiro.
export function ordenar(lista, ordem) {
  const fator = ordem.dir === "asc" ? 1 : -1;
  const comparar = {
    data: (a, b) => a.data.localeCompare(b.data),
    descricao: (a, b) =>
      (a.descricao ?? "").localeCompare(b.descricao ?? "", "pt-BR"),
    valor: (a, b) => Number(a.valor) - Number(b.valor),
  }[ordem.campo];
  return [...lista].sort((a, b) => fator * comparar(a, b) || b.id - a.id);
}

// Clicar no mesmo cabeçalho inverte; outro cabeçalho começa em "desc"
// (descrição começa em A→Z)
export const proximaOrdem = (ordem, campo) =>
  ordem.campo === campo
    ? { campo, dir: ordem.dir === "asc" ? "desc" : "asc" }
    : { campo, dir: campo === "descricao" ? "asc" : "desc" };

// ---------- Seleção em lote ----------

// Só entrada e saída entram na seleção (as mesmas que se editam)
export const selecionaveis = (lista) => lista.filter(ehEditavel);

// Tipo comum dos selecionados ("entrada" | "saida"), ou null se misturar.
// Recategorizar só faz sentido com um tipo só.
export function tipoDaSelecao(lista) {
  const tipos = new Set(lista.map((l) => l.tipo));
  return tipos.size === 1 ? [...tipos][0] : null;
}

// ---------- Edição direto na tabela ----------

// Formas que cada tipo aceita (crédito só para saída)
export const formasDoTipo = (tipo) =>
  Object.keys(FORMAS).filter((f) => tipo === "saida" || f !== "credito");

// O valor do campo: vazio ou inválido conta como 0 (a validação pede valor
// maior que zero)
const valorDoCampo = (v) => valor(paraNumero(v));

// Lançamento do banco -> rascunho da linha (ids como texto por causa dos <select>)
export const paraRascunho = (l) => ({
  tipo: l.tipo,
  data: l.data,
  descricao: l.descricao ?? "",
  categoria_id: l.categoria_id ? String(l.categoria_id) : "",
  valor: paraCampo(l.valor),
  forma_pagamento: l.forma_pagamento,
  carteira_id: l.carteira_id ? String(l.carteira_id) : "",
  cartao_id: l.cartao_id ? String(l.cartao_id) : "",
});

// Ao trocar o tipo ou a forma, ajusta o que deixa de fazer sentido
export function ajustarRascunho(r, campos, contas) {
  const n = { ...r, ...campos };
  if (campos.tipo && campos.tipo !== r.tipo) n.categoria_id = "";
  if (n.tipo !== "saida" && n.forma_pagamento === "credito")
    n.forma_pagamento = "debito";
  if (n.forma_pagamento === "credito" && !n.cartao_id)
    n.cartao_id = String(contas.cartoes.find((c) => c.ativo)?.id ?? "");
  if (n.forma_pagamento !== "credito" && !n.carteira_id)
    n.carteira_id = String(contas.carteiras.find((c) => c.ativa)?.id ?? "");
  return n;
}

// Texto do erro, ou "" se o rascunho pode ser salvo
export function validarRascunho(r) {
  if (!r.data) return "Informe a data.";
  if (!r.descricao.trim()) return "Informe a descrição.";
  if (!r.categoria_id) return "Escolha uma categoria.";
  if (valorDoCampo(r.valor) <= 0) return "Informe um valor maior que zero.";
  if (r.forma_pagamento === "credito" && !r.cartao_id)
    return "Escolha um cartão.";
  if (r.forma_pagamento !== "credito" && !r.carteira_id)
    return "Escolha uma carteira.";
  return "";
}

// Rascunho -> campos do update (crédito usa cartão; o resto usa carteira)
export function paraBanco(r) {
  const credito = r.forma_pagamento === "credito";
  return {
    data: r.data,
    descricao: r.descricao.trim(),
    tipo: r.tipo,
    valor: valorDoCampo(r.valor),
    forma_pagamento: r.forma_pagamento,
    categoria_id: Number(r.categoria_id),
    carteira_id: credito ? null : Number(r.carteira_id),
    cartao_id: credito ? Number(r.cartao_id) : null,
  };
}
