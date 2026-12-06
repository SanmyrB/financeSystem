// ---------------------------------------------------------------------
// Importação do extrato no primeiro acesso (sem acesso ao banco)
// Recebe os movimentos lidos por utils/extrato.js e decide o que cada um
// vira no app. Valores em centavos, como no extrato.
//
// Regras (decididas com o dono do sistema):
//  * pagamento da fatura do cartão -> saída na categoria "Fatura do cartão";
//  * aplicação em CDB/RDB -> aporte numa aplicação de renda fixa criada na
//    importação; resgate dela -> resgate (se for maior que o aportado até
//    ali, vai para o saldo, porque o banco não aceita resgatar a mais);
//  * Pix/TED entre contas do próprio titular -> não vira lançamento: o
//    valor entra no saldo inicial da conta (o saldo de hoje bate com o do
//    banco e a renda do mês não fica inflada);
//  * o resto vira entrada/saída. A categoria é sugerida pelo tipo da linha
//    ou por palavras do estabelecimento; o usuário confirma por grupo
//    (mesmo estabelecimento/pessoa). Sem categoria também vale.
// ---------------------------------------------------------------------

// "Supermercado São Luís" -> "supermercado sao luis"
export const normalizar = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// Categoria criada só se o extrato tiver pagamento de fatura
export const CATEGORIA_FATURA = {
  chave: "fatura_cartao",
  nome: "Fatura do cartão",
  classificacao: "essencial",
  fixa: true,
};

// Aplicação criada para os aportes em CDB/RDB do extrato
export const aplicacaoDoExtrato = (modelo) => ({
  chave: "cdb_extrato",
  nome: modelo === "santander" ? "CDB Santander" : "CDB do banco",
  classe: "renda_fixa",
  instituicao: modelo === "santander" ? "Santander" : null,
});

// Tipo da linha (1ª linha da descrição no extrato)
const TIPOS = [
  { rx: /pagamento (de )?(fatura|cartao)/, acao: "fatura" },
  { rx: /remuneracao|rendimento|juros sobre saldo/, sugestao: "rendimentos" },
  { rx: /^resgate/, acao: "resgate" },
  { rx: /^aplicacao/, acao: "aporte" },
  {
    rx: /credito de salario|salario|liquido de vencimento|proventos de folha/,
    sugestao: "salario",
  },
];

// Palavras do estabelecimento -> categoria padrão (chave)
const PALAVRAS = [
  [/\buber\b|99 ?app|99 ?pop|\b99\b|cabify|metro|bilhete unico/, "transporte"],
  [/\bposto\b|ipiranga|shell|petrobras|br mania|combust/, "combustivel"],
  [/droga|raia|farma|pague menos|panvel/, "farmacia"],
  [
    /supermerc|supermarket|mercado|hiper|atacad|carrefour|assai|pao de acucar|hortifruti|sacolao|acougue|padaria/,
    "mercado",
  ],
  [
    /restaurante|hamburg|burger|pizza|ifood|cozinha|confeitaria|frango|\bbar\b|beers|lanch|cafe|sushi|churrasc|mc ?donald|outback|delivery/,
    "restaurantes",
  ],
  [/\bclaro\b|\bvivo\b|\btim\b|telecom|\boi\b|net servicos|internet/, "celular"],
  [/imobiliaria|aluguel|quinto andar/, "aluguel"],
  [/condominio/, "condominio"],
  [/energia|enel|cpfl|cemig|light|copel|celesc|sabesp|saneamento|agua/, "luz_agua"],
  [
    /netflix|spotify|prime video|amazon prime|disney|hbo|max\.com|youtube|apple\.com|google one|deezer|globoplay/,
    "assinaturas",
  ],
  [/unimed|amil|hapvida|sulamerica|bradesco saude|notredame|plano de saude/, "plano_saude"],
  [/hospital|clinica|laborat|odonto|medic|dentista/, "saude"],
  [/escola|faculdade|universidade|curso|udemy|alura/, "educacao"],
  [/cine|cinema|ingresso|sympla|teatro|show|esportes|academia|smart ?fit/, "lazer"],
  [/aereas|airlines|azul|\bgol\b|latam|hotel|booking|airbnb|decolar/, "viagens"],
  [
    /boticario|riachuelo|renner|c ?& ?a\b|shopee|magalu|magazine|americanas|mercado ?livre|amazon|ri happy|shein|zara/,
    "compras",
  ],
  [/flores|presente/, "presentes"],
  [/detran|receita federal|justica|prefeitura|tribunal|\biptu\b|\bipva\b|darf|tarifa|anuidade/, "taxas"],
];

// Pix/TED para o próprio titular? Compara o nome (o extrato corta nomes
// longos, então o 2º nome pode vir pela metade).
export function ehOTitular(contraparte, titular) {
  const t = normalizar(titular).split(" ").filter(Boolean);
  const c = normalizar(contraparte).split(" ").filter(Boolean);
  if (!t.length || !c.length || t[0] !== c[0]) return false;
  if (t[1] && c[1]) return t[1].startsWith(c[1]) || c[1].startsWith(t[1]);
  return true;
}

const ehTransferencia = (tipo) => /^(pix|ted|doc|transferencia)/.test(tipo);

// O que um movimento vira:
// { acao: "lancamento" | "aporte" | "resgate" | "saldo",
//   tipo: "entrada" | "saida", forma, sugestao (chave | null),
//   automatico (true = o usuário não escolhe categoria), motivo,
//   grupo (chave do agrupamento), rotulo }
export function classificar(m, titular) {
  const tipoLinha = normalizar(m.tipo);
  const contra = normalizar(m.contraparte);
  const tipo = m.valor >= 0 ? "entrada" : "saida";
  const forma = /^pix/.test(tipoLinha)
    ? "pix"
    : /boleto/.test(tipoLinha)
      ? "boleto"
      : "debito";
  const rotulo = m.contraparte || m.tipo;
  const base = { tipo, forma, sugestao: null, automatico: false, rotulo };

  if (ehTransferencia(tipoLinha) && m.contraparte && ehOTitular(m.contraparte, titular))
    return {
      ...base,
      acao: "saldo",
      automatico: true,
      grupo: "auto:titular",
      rotulo: "Transferências entre contas suas",
      motivo:
        "Não contam como renda nem gasto: o valor entra no saldo inicial da conta.",
    };

  for (const t of TIPOS) {
    if (!t.rx.test(tipoLinha)) continue;
    if (t.acao === "fatura")
      return {
        ...base,
        acao: "lancamento",
        sugestao: CATEGORIA_FATURA.chave,
        automatico: true,
        grupo: "auto:fatura",
        rotulo: "Pagamento da fatura do cartão",
        motivo: `Vira gasto na categoria "${CATEGORIA_FATURA.nome}".`,
      };
    if (t.acao === "aporte" || t.acao === "resgate")
      return {
        ...base,
        acao: t.acao,
        automatico: true,
        grupo: "auto:aplicacao",
        rotulo: "Aplicações e resgates (CDB/RDB)",
        motivo:
          "Viram aportes e resgates numa aplicação de renda fixa, na página Investimentos.",
      };
    return {
      ...base,
      acao: "lancamento",
      sugestao: t.sugestao,
      grupo: `tipo:${t.sugestao}:${tipo}`,
      rotulo: m.tipo,
      motivo: "Sugerido pelo tipo da linha.",
    };
  }

  // O nome do estabelecimento e, se não houver, o tipo ("conta celular")
  const palavra = PALAVRAS.find(([rx]) => rx.test(`${contra} ${tipoLinha}`));
  return {
    ...base,
    acao: "lancamento",
    sugestao: tipo === "saida" ? (palavra?.[1] ?? null) : null,
    grupo: `nome:${contra || tipoLinha}:${tipo}`,
    motivo: palavra && tipo === "saida" ? "Sugerido pelo nome." : "",
  };
}

// Grupos para a tela de revisão, do maior total para o menor:
// [{ chave, rotulo, tipo, automatico, motivo, sugestao, qtd, total, linhas }]
// total em centavos, positivo; linhas = movimentos do grupo
export function agrupar(extrato, titular = extrato.titular) {
  const mapa = new Map();
  for (const m of extrato.movimentos) {
    const c = classificar(m, titular);
    const g = mapa.get(c.grupo) ?? {
      chave: c.grupo,
      rotulo: c.rotulo,
      tipo: c.tipo,
      automatico: c.automatico,
      motivo: c.motivo,
      sugestao: c.sugestao,
      qtd: 0,
      total: 0,
      linhas: [],
    };
    g.qtd += 1;
    g.total += Math.abs(m.valor);
    g.linhas.push({ ...m, ...c });
    mapa.set(c.grupo, g);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}

export const temFatura = (extrato) =>
  !!extrato &&
  extrato.movimentos.some((m) => classificar(m, extrato.titular).grupo === "auto:fatura");

// Categoria escolhida para um grupo: a escolha do usuário (null = sem
// categoria) ou a sugestão, se a categoria sugerida estiver em uso.
export function categoriaDoGrupo(grupo, escolhas, chavesEmUso) {
  if (grupo.automatico) return grupo.sugestao;
  if (escolhas && Object.hasOwn(escolhas, grupo.chave)) {
    const escolhida = escolhas[grupo.chave];
    return escolhida && chavesEmUso.has(escolhida) ? escolhida : null;
  }
  return grupo.sugestao && chavesEmUso.has(grupo.sugestao)
    ? grupo.sugestao
    : null;
}

const descricaoDe = (m) =>
  [m.tipo, m.contraparte].filter(Boolean).join(" · ").slice(0, 200);

// O que vai para o banco (concluir_configuracao):
// { saldoInicial (reais), lancamentos: [...], aplicacoes: [...] }
export function montarImportacao(extrato, escolhas, chavesEmUso) {
  const grupos = agrupar(extrato);
  const categoriaPorGrupo = Object.fromEntries(
    grupos.map((g) => [g.chave, categoriaDoGrupo(g, escolhas, chavesEmUso)]),
  );
  const aplicacao = aplicacaoDoExtrato(extrato.modelo);

  let saldo = extrato.resumo.saldoInicial; // centavos
  let naAplicacao = 0; // centavos aportados - resgatados até a linha
  const lancamentos = [];
  for (const m of extrato.movimentos) {
    const c = classificar(m, extrato.titular);
    const valor = Math.abs(m.valor);
    let acao = c.acao;
    if (acao === "resgate" && valor > naAplicacao) acao = "saldo";
    if (acao === "saldo") {
      saldo += m.valor;
      continue;
    }
    if (acao === "aporte") naAplicacao += valor;
    if (acao === "resgate") naAplicacao -= valor;
    const investimento = acao === "aporte" || acao === "resgate";
    lancamentos.push({
      data: m.data,
      descricao: descricaoDe(m),
      tipo: investimento ? acao : c.tipo,
      valor: valor / 100,
      forma_pagamento: investimento ? "debito" : c.forma,
      categoria: investimento ? null : categoriaPorGrupo[c.grupo],
      aplicacao: investimento ? aplicacao.chave : null,
    });
  }

  return {
    saldoInicial: saldo / 100,
    lancamentos,
    aplicacoes: lancamentos.some((l) => l.aplicacao) ? [aplicacao] : [],
  };
}
