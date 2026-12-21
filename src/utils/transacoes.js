// Cálculos e textos da página Transações (a página só exibe)
import { sobraDoMes } from "./metricas";
import { paraNumero as lerValor } from "./numero";

export const FORMAS = {
  debito: "Débito",
  credito: "Crédito",
  pix: "Pix",
  dinheiro: "Dinheiro",
  boleto: "Boleto",
};

export const TIPOS = {
  entrada: "Entrada",
  saida: "Saída",
  aporte: "Aporte",
  resgate: "Resgate",
  transferencia: "Transferência",
  pagamento_fatura: "Pagamento de fatura",
};

// Valor em reais (utils/moeda.js). Nas telas, use o hook useMoeda, que
// respeita o "ocultar valores"
export { brl } from "./moeda";

// "2026-11-05" -> "05/11"
export const diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

// Só entrada e saída abrem no modal. Transferência e pagamento de fatura
// têm regras próprias (o pagamento se desfaz na página Carteira).
export const ehEditavel = (l) => l.tipo === "entrada" || l.tipo === "saida";

export function motivoBloqueio(l) {
  if (l.tipo === "pagamento_fatura")
    return "Pagamento de fatura: desfaça na página Carteira";
  if (l.tipo === "transferencia") return "Transferência não é editável aqui";
  return "";
}

// Texto da parcela: "2/10"
export const textoParcela = (l) =>
  l.parcela
    ? `${l.parcela}/${l.compras_parceladas?.total_parcelas ?? "?"}`
    : "";

// De onde saiu / para onde foi: cartão no crédito, carteira no resto
export function nomeDaConta(l, nomes) {
  const achar = (lista, id) => lista.find((x) => x.id === id)?.nome ?? "—";
  if (l.forma_pagamento === "credito") return achar(nomes.cartoes, l.cartao_id);
  const origem = achar(nomes.carteiras, l.carteira_id);
  if (l.tipo === "transferencia")
    return `${origem} → ${achar(nomes.carteiras, l.carteira_destino_id)}`;
  return origem;
}

// Entrada soma; saída e pagamento de fatura diminuem; transferência é neutra
export function sinal(l) {
  if (l.tipo === "entrada") return 1;
  if (l.tipo === "transferencia") return 0;
  return -1;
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

const semAcento = (t) =>
  (t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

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

// ---------- Nomes das pessoas da Família ----------

// membros: [{ id, nome, eu }] (services/familia.js, buscarFamilia).
// Devolve Map id -> { nome, eu }, com o nome curto: o primeiro nome, ou o
// nome inteiro quando dois membros têm o mesmo primeiro nome.
export function nomesDosMembros(membros) {
  const primeiro = (nome) => (nome ?? "").trim().split(/\s+/)[0] || "Sem nome";
  const vezes = new Map();
  for (const m of membros)
    vezes.set(primeiro(m.nome), (vezes.get(primeiro(m.nome)) ?? 0) + 1);
  return new Map(
    membros.map((m) => [
      m.id,
      {
        nome:
          vezes.get(primeiro(m.nome)) > 1
            ? (m.nome ?? "").trim() || "Sem nome"
            : primeiro(m.nome),
        eu: !!m.eu,
      },
    ]),
  );
}

// Quem saiu da Família (o saldo dessa pessoa fica numa linha só,
// utils/divisao.js)
export const AUTOR_SAIU = "saiu";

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

// ---------- Exportar CSV ----------

// CSV no formato que o Excel em português abre direto:
// ";" separa colunas, vírgula decimal, BOM para os acentos.
// espacos ([{ id, nome }], opcional): acrescenta a coluna "Espaço", para a
// planilha com os lançamentos de todos os espaços (utils/exportacao.js)
export function gerarCSV(lista, nomes, { espacos } = {}) {
  const celula = (v) => {
    const t = String(v ?? "");
    return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  // Texto escrito por alguém (descrição, nomes) que começa com = + - @ ou
  // tab/CR o Excel roda como fórmula, mesmo entre aspas: um membro da Família
  // poderia mandar dados da planilha para fora. O ' na frente faz o Excel
  // mostrar como texto. Não vale para Data e Valor, que o app monta.
  const texto = (v) => {
    const t = String(v ?? "");
    return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  };
  const espaco = (id) => espacos.find((e) => e.id === id)?.nome ?? "—";
  const cabecalho = [
    ...(espacos ? ["Espaço"] : []),
    "Data",
    "Descrição",
    "Tipo",
    "Categoria",
    "Conta",
    "Forma",
    "Parcela",
    "Valor",
  ];
  const linhas = lista.map((l) => [
    ...(espacos ? [texto(espaco(l.espaco_id))] : []),
    l.data.split("-").reverse().join("/"),
    texto(l.descricao),
    texto(TIPOS[l.tipo] ?? l.tipo),
    texto(l.categorias?.nome ?? ""),
    texto(nomeDaConta(l, nomes)),
    texto(FORMAS[l.forma_pagamento] ?? l.forma_pagamento),
    texto(textoParcela(l)),
    (sinal(l) * Number(l.valor)).toFixed(2).replace(".", ","),
  ]);
  return (
    "\uFEFF" +
    [cabecalho, ...linhas].map((c) => c.map(celula).join(";")).join("\r\n")
  );
}

// Faz o navegador baixar um texto como arquivo
export function baixarArquivo(conteudo, nome, tipo = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

// Totais de uma lista de lançamentos: { entradas, gastos, aportes, antes,
// depois }. Mesma conta da sobra do Dashboard e do Orçamento (sobraDoMes):
// pagamento de fatura não é gasto (o gasto já foi contado na compra) e
// aporte / saída do grupo Investimento não é gasto (fica em "aportes").
export const totais = (lista) => sobraDoMes(lista);

// ---------- Edição direto na tabela ----------

// Formas que cada tipo aceita (crédito só para saída)
export const formasDoTipo = (tipo) =>
  Object.keys(FORMAS).filter((f) => tipo === "saida" || f !== "credito");

// Vazio ou inválido conta como 0 (a validação pede valor maior que zero)
const paraNumero = (v) => lerValor(v) || 0;

// Lançamento do banco -> rascunho da linha (ids como texto por causa dos <select>)
export const paraRascunho = (l) => ({
  tipo: l.tipo,
  data: l.data,
  descricao: l.descricao ?? "",
  categoria_id: l.categoria_id ? String(l.categoria_id) : "",
  valor: Number(l.valor).toFixed(2).replace(".", ","),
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
  if (paraNumero(r.valor) <= 0) return "Informe um valor maior que zero.";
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
    valor: paraNumero(r.valor),
    forma_pagamento: r.forma_pagamento,
    categoria_id: Number(r.categoria_id),
    carteira_id: credito ? null : Number(r.carteira_id),
    cartao_id: credito ? Number(r.cartao_id) : null,
  };
}
