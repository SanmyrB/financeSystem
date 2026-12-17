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

// De onde saiu / para onde foi: cartão no crédito, carteira no resto.
// Gasto da casa pago com o dinheiro de alguém: de quem foi o dinheiro
// (autores: Map de nomesDosMembros, só na Família)
export function nomeDaConta(l, nomes, autores = null) {
  if (pagoComDinheiroProprio(l))
    return autores ? quemPagou(l, autores).rotulo : "Dinheiro de quem pagou";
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

// Conta do lançamento como texto único: "carteira:1", "cartao:2" ou, no
// gasto pago com o dinheiro de alguém, "dinheiro:<quem pagou>"
export function chaveConta(l, autores = null) {
  if (pagoComDinheiroProprio(l))
    return `dinheiro:${autores ? quemPagou(l, autores).chave : (l.pago_por ?? AUTOR_APAGADO)}`;
  return l.forma_pagamento === "credito"
    ? `cartao:${l.cartao_id}`
    : `carteira:${l.carteira_id}`;
}

// Contas que aparecem no mês, para o filtro: [{ chave, nome }]
export function contasDoMes(lista, contas, autores = null) {
  const mapa = new Map();
  for (const l of lista) {
    if (pagoComDinheiroProprio(l)) {
      mapa.set(chaveConta(l, autores), nomeDaConta(l, contas, autores));
      continue;
    }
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

// ---------- Quem lançou (só no espaço Família) ----------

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

export const AUTOR_SAIU = "saiu";
export const AUTOR_APAGADO = "apagado";

// Quem lançou: { chave, rotulo, frase, nome, eu }
//   chave: o id da pessoa, ou AUTOR_SAIU / AUTOR_APAGADO (para o filtro)
//   rotulo: para a coluna e o filtro ("Você", "Ana", "Saiu da Família")
//   frase: para o meio de uma frase ("Lançado por você.")
//   nome: para a planilha, que pode ir para a outra pessoa (sem "Você")
// O autor fica vazio quando a conta dele é apagada. Quem saiu da Família
// não está mais entre os membros, e o nome dele deixa de ser visível.
export function autorDe(l, autores) {
  if (!l.criado_por)
    return {
      chave: AUTOR_APAGADO,
      rotulo: "Conta apagada",
      frase: "alguém que apagou a conta",
      nome: "Conta apagada",
      eu: false,
    };
  const membro = autores.get(l.criado_por);
  if (!membro)
    return {
      chave: AUTOR_SAIU,
      rotulo: "Saiu da Família",
      frase: "alguém que saiu da Família",
      nome: "Saiu da Família",
      eu: false,
    };
  return {
    chave: l.criado_por,
    rotulo: membro.eu ? "Você" : membro.nome,
    frase: membro.eu ? "você" : membro.nome,
    nome: membro.nome,
    eu: membro.eu,
  };
}

// Quem lançou algo no mês, para o filtro: [{ chave, rotulo }], com você
// primeiro, os outros membros em ordem alfabética e, no fim, quem saiu e
// as contas apagadas
export function autoresDoMes(lista, autores) {
  const mapa = new Map();
  for (const l of lista) {
    const a = autorDe(l, autores);
    mapa.set(a.chave, a);
  }
  const peso = (a) =>
    a.eu ? 0 : a.chave === AUTOR_SAIU ? 2 : a.chave === AUTOR_APAGADO ? 3 : 1;
  return [...mapa.values()]
    .sort(
      (a, b) => peso(a) - peso(b) || a.rotulo.localeCompare(b.rotulo, "pt-BR"),
    )
    .map(({ chave, rotulo }) => ({ chave, rotulo }));
}

// ---------- Gasto da casa pago com o dinheiro de alguém ----------
// (supabase/acerto-etapa-1.sql e MODELO-DO-ACERTO.md)

// Na Família: gasto sem conta nem cartão, pago com o dinheiro de quem
// lançou. pago_por fica vazio quando essa pessoa apaga a conta.
export const pagoComDinheiroProprio = (l) =>
  l.tipo === "saida" && !l.carteira_id && !l.cartao_id;

// No espaço pessoal de quem pagou: a saída da conta ou do cartão dele.
// Valor, data e descrição seguem o gasto da Família.
export const ehReflexo = (l) => !!l.reflexo_de;

// Quem pagou: { chave, rotulo, planilha, eu, membro }
//   rotulo: para a coluna Conta ("Seu dinheiro", "Dinheiro de Ana")
//   planilha: para o arquivo, que pode ir para a outra pessoa (sem "Seu")
export function quemPagou(l, autores) {
  if (!l.pago_por)
    return {
      chave: AUTOR_APAGADO,
      rotulo: "Dinheiro de conta apagada",
      planilha: "Dinheiro de conta apagada",
      eu: false,
      membro: false,
    };
  const membro = autores.get(l.pago_por);
  if (!membro)
    return {
      chave: AUTOR_SAIU,
      rotulo: "Dinheiro de quem saiu",
      planilha: "Dinheiro de quem saiu",
      eu: false,
      membro: false,
    };
  return {
    chave: l.pago_por,
    rotulo: membro.eu ? "Seu dinheiro" : `Dinheiro de ${membro.nome}`,
    planilha: `Dinheiro de ${membro.nome}`,
    eu: membro.eu,
    membro: true,
  };
}

// Valor, data e exclusão do gasto pago com o dinheiro de alguém ficam com
// quem pagou. Se essa pessoa saiu da Família ou apagou a conta, quem ficou
// pode. (O banco tem as mesmas regras.)
export function podeMudarValor(l, autores) {
  if (!pagoComDinheiroProprio(l) || !autores) return true;
  const q = quemPagou(l, autores);
  return q.eu || !q.membro;
}

// filtros: { busca, tipo: "todos" | "entrada" | "saida",
//            categoria: "" | id, conta: "" | chaveConta, forma: "" | forma,
//            autor: "" | chave de autorDe }
// autores (Map de nomesDosMembros, só na Família): libera o filtro por quem
// lançou e a busca pelo nome de quem lançou
export function filtrar(lista, filtros, nomes, autores = null) {
  const termo = semAcento(filtros.busca.trim());
  return lista.filter((l) => {
    if (filtros.tipo !== "todos" && l.tipo !== filtros.tipo) return false;
    if (filtros.categoria && String(l.categoria_id) !== filtros.categoria)
      return false;
    if (filtros.conta && chaveConta(l, autores) !== filtros.conta) return false;
    if (filtros.forma && l.forma_pagamento !== filtros.forma) return false;
    const autor = autores ? autorDe(l, autores) : null;
    if (filtros.autor && autor?.chave !== filtros.autor) return false;
    if (!termo) return true;
    const texto = [
      l.descricao,
      l.categorias?.nome,
      nomeDaConta(l, nomes, autores),
      autor?.nome,
      autor?.rotulo,
    ]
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

// Só entrada e saída entram na seleção (as mesmas que se editam). O
// reflexo de um gasto da casa fica de fora: muda pela Família.
export const selecionaveis = (lista) =>
  lista.filter((l) => ehEditavel(l) && !ehReflexo(l));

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
// autores (Map de nomesDosMembros, opcional): acrescenta "Lançado por",
// para a tabela da Família
export function gerarCSV(lista, nomes, { espacos, autores } = {}) {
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
    ...(autores ? ["Lançado por"] : []),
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
    ...(autores ? [texto(autorDe(l, autores).nome)] : []),
    texto(TIPOS[l.tipo] ?? l.tipo),
    texto(l.categorias?.nome ?? ""),
    texto(
      pagoComDinheiroProprio(l) && autores
        ? quemPagou(l, autores).planilha
        : nomeDaConta(l, nomes),
    ),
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
//   dinheiroProprio: gasto da casa pago com o dinheiro de alguém (Família)
//   reflexo: a saída desse gasto no espaço pessoal de quem pagou
export const paraRascunho = (l) => ({
  dinheiroProprio: pagoComDinheiroProprio(l),
  reflexo: ehReflexo(l),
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
  // Sem conta da Família: a conta é de quem pagou, no espaço dele
  if (r.dinheiroProprio) return n;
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
  // O reflexo não tem categoria: a categoria fica no gasto da Família
  if (!r.reflexo && !r.categoria_id) return "Escolha uma categoria.";
  if (paraNumero(r.valor) <= 0) return "Informe um valor maior que zero.";
  if (r.dinheiroProprio) return "";
  if (r.forma_pagamento === "credito" && !r.cartao_id)
    return "Escolha um cartão.";
  if (r.forma_pagamento !== "credito" && !r.carteira_id)
    return "Escolha uma carteira.";
  return "";
}

// Rascunho -> campos do update (crédito usa cartão; o resto usa carteira).
// Gasto da casa pago com o dinheiro de alguém: a conta, a forma e o tipo
// não mudam pela Família. Reflexo: só a conta, o cartão e a forma mudam.
export function paraBanco(r) {
  const credito = r.forma_pagamento === "credito";
  if (r.dinheiroProprio)
    return {
      data: r.data,
      descricao: r.descricao.trim(),
      valor: paraNumero(r.valor),
      categoria_id: Number(r.categoria_id),
    };
  if (r.reflexo)
    return {
      forma_pagamento: r.forma_pagamento,
      carteira_id: credito ? null : Number(r.carteira_id),
      cartao_id: credito ? Number(r.cartao_id) : null,
    };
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
