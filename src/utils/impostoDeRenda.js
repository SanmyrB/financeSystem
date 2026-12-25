// ---------------------------------------------------------------------
// Resumo para o Imposto de Renda (sem acesso ao banco). As regras estão
// em MODELO-DO-IMPOSTO-DE-RENDA.md.
//
// O A Par organiza, não declara: nada aqui calcula imposto nem usa valor
// da lei (limites, alíquotas, faixas, grupos e códigos da Receita). O
// resumo junta o que já está no app e diz de onde veio; a fonte oficial é
// o informe do banco, da corretora e do empregador.
//
// Só o espaço pessoal: a declaração é de cada pessoa.
// Datas sempre "AAAA-MM-DD" (comparar texto = comparar datas).
// ---------------------------------------------------------------------
import { saldosDasCarteiras } from "./carteira";
import { SEM_CATEGORIA } from "./categorias";
import { dataBR } from "./datas";
import { montarCSV, textoDoCSV } from "./exportacao";
import { CLASSES, ORDEM_CLASSES, ehCotas, posicao, qtd } from "./investimentos";
import { arredondarCentavos, paraCampo, valor as num } from "./numero";
import { normalizar } from "./texto";

// ---------- O ano ----------
export const fimDoAno = (ano) => `${ano}-12-31`;
const inicioDoAno = (ano) => `${ano}-01-01`;

// A declaração entregue neste ano é a do ano passado
export const anoPadrao = (hoje) => Number(hoje.slice(0, 4)) - 1;

// Os anos que dá para escolher, do mais novo para o mais antigo: do atual
// (para ir conferindo antes de acabar) até o do primeiro lançamento.
// O ano passado sempre está na lista, porque é o que vem escolhido.
// primeiraData: "AAAA-MM-DD" do primeiro lançamento, ou vazio.
export const anosParaEscolher = (hoje, primeiraData) => {
  const atual = Number(hoje.slice(0, 4));
  const primeiro = Math.min(
    primeiraData ? Number(primeiraData.slice(0, 4)) : atual,
    atual - 1,
  );
  return Array.from({ length: atual - primeiro + 1 }, (_, i) => atual - i);
};

// Até que dia o resumo conta: 31/12, ou hoje se o ano ainda não acabou
export const dataDoResumo = (ano, hoje) =>
  fimDoAno(ano) < hoje ? fimDoAno(ano) : hoje;

const porNome = (a, b) => a.nome.localeCompare(b.nome, "pt-BR");

// ---------- Parte 1: contas em 31/12 ----------
// Benefício (VA/VR) é um crédito do empregador, não uma conta da pessoa.
// Dinheiro em espécie tem regra própria na declaração: fica numa linha à
// parte. Contas de investimento e de fundo de reserva podem guardar o
// mesmo dinheiro de uma aplicação (aviso "declare uma vez só").
const PODE_REPETIR = ["investimento", "fundo_reserva"];

// carteiras: todas, inclusive as desativadas [{ id, nome, tipo,
// saldo_inicial, ativa }]. movimentos: lançamentos que não são de crédito
// (os mesmos da Carteira; a compra no crédito só mexe na conta quando a
// fatura é paga, e se vier alguma, fica de fora). ate: o último dia que
// conta.
export function contasNoFimDoAno(carteiras, movimentos, ate) {
  const ateODia = movimentos.filter(
    (m) => m.data <= ate && m.forma_pagamento !== "credito",
  );
  const { carteiras: lista } = saldosDasCarteiras(
    carteiras,
    ateODia,
    ate.slice(0, 7),
  );
  const linhas = lista
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      tipo: c.tipo,
      ativa: c.ativa !== false,
      saldo: arredondarCentavos(c.saldo),
      podeRepetir: PODE_REPETIR.includes(c.tipo),
    }))
    // Desativada sem dinheiro naquele dia: já estava fechada
    .filter((c) => c.ativa || c.saldo !== 0)
    .sort(porNome);
  const contas = linhas.filter(
    (c) => c.tipo !== "dinheiro" && c.tipo !== "beneficio",
  );
  const especie = linhas.filter((c) => c.tipo === "dinheiro");
  const somar = (l) => arredondarCentavos(l.reduce((s, c) => s + c.saldo, 0));
  return {
    contas,
    especie,
    beneficios: linhas.filter((c) => c.tipo === "beneficio"),
    total: somar([...contas, ...especie]),
  };
}

// ---------- Parte 2: investimentos em 31/12 ----------
// Código de BDR na B3: 4 letras ou números e 31 a 39 (AAPL34). Ações têm
// um número só (PETR4) ou 11 (units).
export const ehCodigoDeBDR = (codigo) =>
  /^[A-Z0-9]{4}3[1-9]$/i.test(String(codigo ?? "").trim());

// Nome da unidade, no singular e no plural
function unidade(aplicacao) {
  if (aplicacao.classe === "acao")
    return ehCodigoDeBDR(aplicacao.codigo) ? ["BDR", "BDRs"] : ["ação", "ações"];
  if (aplicacao.classe === "fii" || aplicacao.classe === "etf")
    return ["cota", "cotas"];
  return null; // cripto: só a quantidade
}

// "PETR4 (Petrobras)", "PETR4" ou "Petrobras"
function nomeDoAtivo({ nome, codigo }) {
  const n = String(nome ?? "").trim();
  const c = String(codigo ?? "").trim();
  if (!c) return n;
  return n && n.toUpperCase() !== c.toUpperCase() ? `${c} (${n})` : c;
}

// O texto do campo Discriminação da ficha Bens e direitos, com o que a
// aplicação já guarda. O que não foi preenchido fica de fora.
//   cotas: "100 ações PETR4 (Petrobras), XP"
//   saldo: "CDB, 110% do CDI, vence em 15/03/2028, Santander"
//   encerrada no ano: "PETR4 (Petrobras), tudo vendido em 2026, XP"
export function discriminacao(aplicacao, pos, ano, encerrada = false) {
  const instituicao = String(aplicacao.instituicao ?? "").trim();
  let principal;
  if (ehCotas(aplicacao.classe)) {
    const ativo = nomeDoAtivo(aplicacao);
    if (encerrada) principal = `${ativo}, tudo vendido em ${ano}`;
    else {
      const un = unidade(aplicacao);
      const nomeUn = un ? ` ${pos.cotas === 1 ? un[0] : un[1]}` : "";
      principal = `${qtd(pos.cotas)}${nomeUn} ${ativo}`;
    }
  } else {
    const partes = [
      String(aplicacao.nome ?? "").trim(),
      String(aplicacao.rentabilidade ?? "").trim(),
      aplicacao.vencimento ? `vence em ${dataBR(aplicacao.vencimento)}` : "",
      encerrada ? `resgatado em ${ano}` : "",
    ];
    principal = partes.filter(Boolean).join(", ");
  }
  return [principal, instituicao].filter(Boolean).join(", ");
}

// Ordem das classes: a das abas de Metas e investimentos (CLASSES)
const ordemDaClasse = (ordem, classe) => {
  const i = ordem.indexOf(classe);
  return i < 0 ? ordem.length : i;
};
const porClasseENome = (a, b) =>
  ordemDaClasse(ORDEM_CLASSES, a.classe) -
    ordemDaClasse(ORDEM_CLASSES, b.classe) || porNome(a, b);

// Na parte 2, a ordem do título "Ações, BDRs, FIIs, ETFs e cripto", com as
// encerradas no ano por último
const ORDEM_DA_PARTE_2 = ["renda_fixa", "fundo", "acao", "fii", "etf", "cripto"];
const naOrdemDaParte2 = (a, b) =>
  a.encerrada - b.encerrada ||
  ordemDaClasse(ORDEM_DA_PARTE_2, a.classe) -
    ordemDaClasse(ORDEM_DA_PARTE_2, b.classe) ||
  porNome(a, b);

// Cada aplicação como estava no fim do dia "ate". Entra a que tinha
// dinheiro nesse dia e a que foi encerrada no ano (teve movimento no ano e
// terminou com zero). A que só começou depois, ou acabou antes do ano,
// fica de fora.
// Renda fixa e fundo: o último saldo informado até o dia, com a data.
// Cotas: a quantidade e o custo pelo preço médio (o valor que vai na
// declaração, não o de mercado).
export function investimentosNoFimDoAno(
  aplicacoes,
  movimentos,
  atualizacoes,
  ano,
  ate,
) {
  const inicio = inicioDoAno(ano);
  const linhas = [];
  for (const a of aplicacoes) {
    const pos = posicao(a, movimentos, atualizacoes, ate);
    const cotas = ehCotas(a.classe);
    const tem = cotas ? pos.cotas > 0 : pos.valor > 0;
    const mexeuNoAno = movimentos.some(
      (m) => m.aplicacao_id === a.id && m.data >= inicio && m.data <= ate,
    );
    if (!tem && !mexeuNoAno) continue;
    const encerrada = !tem;
    const base = {
      id: a.id,
      nome: a.nome,
      classe: a.classe,
      rotuloClasse: CLASSES[a.classe]?.rotulo ?? a.classe,
      encerrada,
      discriminacao: discriminacao(a, pos, ano, encerrada),
    };
    linhas.push(
      cotas
        ? {
            ...base,
            modo: "cotas",
            cotas: encerrada ? 0 : pos.cotas,
            custo: encerrada ? 0 : arredondarCentavos(pos.aportado),
            precoMedio: encerrada ? null : pos.precoMedio,
          }
        : {
            ...base,
            modo: "saldo",
            valor: encerrada ? 0 : pos.valor,
            atualizadoEm: pos.atualizadoEm,
            // Aportado menos resgatado até o dia
            aportado: arredondarCentavos(pos.aportado),
          },
    );
  }
  linhas.sort(naOrdemDaParte2);
  return {
    saldo: linhas.filter((l) => l.modo === "saldo"),
    cotas: linhas.filter((l) => l.modo === "cotas"),
    temAcao: linhas.some((l) => l.classe === "acao"),
  };
}

// ---------- Parte 3: proventos recebidos no ano ----------
// Nome do provento de cada classe que tem provento (CLASSES.provento)
const NOME_DO_PROVENTO = {
  fii: "Rendimentos de FII",
  acao: "Dividendos e JCP",
};

// Total por aplicação, com o nome do provento da classe (rendimentos de
// FII; dividendos e JCP de ações, juntos no A Par).
export function proventosDoAno(aplicacoes, movimentos, ano, ate) {
  const inicio = inicioDoAno(ano);
  const porId = new Map();
  for (const m of movimentos) {
    if (m.tipo !== "provento" || m.data < inicio || m.data > ate) continue;
    porId.set(m.aplicacao_id, (porId.get(m.aplicacao_id) ?? 0) + num(m.valor));
  }
  return aplicacoes
    .filter((a) => porId.has(a.id))
    .map((a) => ({
      id: a.id,
      nome: nomeDoAtivo(a),
      classe: a.classe,
      rotulo: NOME_DO_PROVENTO[a.classe] ?? "Proventos",
      instituicao: String(a.instituicao ?? "").trim(),
      total: arredondarCentavos(porId.get(a.id)),
    }))
    .sort(porClasseENome);
}

// ---------- Parte 4: pagamentos do ano ----------
// saidas: lançamentos do tipo "saida" com data no ano, com a categoria
// (categorias: { nome, grupo }) e, na compra parcelada, a compra
// (compras_parceladas: { valor_total, total_parcelas }).
//
// A compra parcelada aparece uma vez só, com a data da compra (a da 1ª
// parcela), o valor total e o número de parcelas: o recibo costuma ser do
// total. As outras parcelas não aparecem, nem as de uma compra do ano
// anterior. A data é a da compra, não o vencimento da fatura (que é como
// Transações conta a compra no crédito).
// Aportes antigos numa categoria de investimento ficam de fora.
export function itensDePagamento(saidas, ano, ate) {
  const inicio = inicioDoAno(ano);
  const itens = [];
  for (const l of saidas) {
    if (l.tipo !== "saida" || l.data < inicio || l.data > ate) continue;
    if (l.categorias?.grupo === "investimento") continue;
    let valorDoItem = num(l.valor);
    let parcelas = null;
    if (l.compra_parcelada_id != null) {
      if (Number(l.parcela) !== 1) continue;
      valorDoItem = num(l.compras_parceladas?.valor_total) || valorDoItem;
      parcelas = Number(l.compras_parceladas?.total_parcelas) || null;
    }
    itens.push({
      id: l.id,
      data: l.data,
      descricao: l.descricao ?? "",
      valor: arredondarCentavos(valorDoItem),
      parcelas: parcelas > 1 ? parcelas : null,
      categoria: l.categoria_id ?? SEM_CATEGORIA,
      nomeCategoria: l.categorias?.nome ?? "Sem categoria",
    });
  }
  return itens.sort(
    (a, b) =>
      a.data.localeCompare(b.data) ||
      a.descricao.localeCompare(b.descricao, "pt-BR") ||
      (a.id ?? 0) - (b.id ?? 0),
  );
}

// As categorias para escolher na tela, com o total do ano: [{ chave,
// nome, total, quantos }], em ordem de nome
export function categoriasDosPagamentos(itens) {
  const porChave = new Map();
  for (const i of itens) {
    const c = porChave.get(i.categoria) ?? {
      chave: i.categoria,
      nome: i.nomeCategoria,
      total: 0,
      quantos: 0,
    };
    c.total += i.valor;
    c.quantos += 1;
    porChave.set(i.categoria, c);
  }
  return [...porChave.values()]
    .map((c) => ({ ...c, total: arredondarCentavos(c.total) }))
    .sort(porNome);
}

// As categorias escolhidas, cada uma com o total e os pagamentos, na ordem
// de escolhidas (lista de chaves: id da categoria ou SEM_CATEGORIA)
export function pagamentosEscolhidos(itens, escolhidas) {
  const porChave = new Map(
    categoriasDosPagamentos(itens).map((c) => [c.chave, c]),
  );
  return escolhidas
    .filter((chave) => porChave.has(chave))
    .map((chave) => ({
      ...porChave.get(chave),
      itens: itens.filter((i) => i.categoria === chave),
    }));
}

// As que já vêm marcadas ao abrir: as de saúde e de educação, pelo nome.
// É só um começo: a pessoa marca e desmarca, e a escolha não é guardada.
const PARA_COMECAR = ["saude", "educa"];
export const categoriasParaComecar = (categorias) =>
  categorias
    .filter((c) => {
      const nome = normalizar(c.nome);
      return PARA_COMECAR.some((p) => nome.includes(p));
    })
    .map((c) => c.chave);

// Ordem das categorias na tela: as que vieram marcadas primeiro, depois as
// de maior total. Fica a mesma enquanto a pessoa marca e desmarca.
export function ordemDasCategorias(categorias, marcadas) {
  const primeiro = new Set(marcadas);
  return [...categorias].sort(
    (a, b) =>
      primeiro.has(b.chave) - primeiro.has(a.chave) ||
      b.total - a.total ||
      porNome(a, b),
  );
}

// ---------- Para juntar antes de declarar ----------
// Lista fixa, sem nenhum dado (MODELO-DO-IMPOSTO-DE-RENDA.md)
export const PARA_JUNTAR = [
  "Os informes de rendimentos do empregador, dos bancos e das corretoras",
  "O informe do plano de saúde",
  "Os recibos e as notas dos pagamentos da parte 4",
  "As notas de corretagem, se houve vendas no ano",
  "A declaração do ano passado e o número do recibo dela (12 dígitos), que a ficha de identificação pede logo no começo",
  "Os documentos do carro e do imóvel, se tiver (documento do veículo, carnê do IPTU)",
  "Os contratos de empréstimo e de financiamento, se tiver",
  "O carnê-leão, se recebeu de pessoa física (aluguel, serviço prestado)",
  "A declaração pré-preenchida, no site da Receita (conta gov.br prata ou ouro)",
];

// ---------- Tudo junto ----------
// dados: { carteiras, movimentosDasCarteiras, aplicacoes, movimentos,
// atualizacoes, saidas } (services/impostoDeRenda.js)
export function montarResumo(dados, ano, hoje) {
  const ate = dataDoResumo(ano, hoje);
  const itens = itensDePagamento(dados.saidas, ano, ate);
  return {
    ano,
    ate,
    anoAcabou: ate === fimDoAno(ano),
    contas: contasNoFimDoAno(dados.carteiras, dados.movimentosDasCarteiras, ate),
    investimentos: investimentosNoFimDoAno(
      dados.aplicacoes,
      dados.movimentos,
      dados.atualizacoes,
      ano,
      ate,
    ),
    proventos: proventosDoAno(dados.aplicacoes, dados.movimentos, ano, ate),
    pagamentos: { itens, categorias: categoriasDosPagamentos(itens) },
  };
}

// ---------- O arquivo (CSV) ----------
const ROTULO_DA_CONTA = {
  conta_corrente: "Conta corrente",
  investimento: "Conta de investimento",
  fundo_reserva: "Fundo de reserva",
  dinheiro: "Dinheiro em espécie",
};

export const PARTES = {
  contas: "1. Contas",
  investimentos: "2. Investimentos",
  proventos: "3. Proventos",
  pagamentos: "4. Pagamentos",
};

// Observação de cada aplicação (na tela e no arquivo)
export function observacaoDoInvestimento(linha) {
  if (linha.encerrada) return "encerrada no ano";
  if (linha.modo === "cotas") return "custo pelo preço médio";
  return linha.atualizadoEm
    ? `saldo informado em ${dataBR(linha.atualizadoEm)}`
    : "sem saldo informado: é o que foi aportado";
}

// O resumo numa planilha, com uma coluna para a parte e outra para a
// Discriminação. Benefícios (VA/VR) ficam de fora. Os pagamentos são só
// os das categorias escolhidas. Texto escrito pela pessoa passa por
// textoDoCSV (não vira fórmula no Excel).
export function csvDoResumo(resumo, escolhidas) {
  const t = textoDoCSV;
  const dia = dataBR(resumo.ate);
  const cabecalho = [
    "Parte",
    "Nome",
    "Discriminação",
    "Data",
    "Quantidade",
    "Valor",
    "Observação",
  ];
  const linhas = [];
  const { contas, especie } = resumo.contas;
  for (const c of [...contas, ...especie]) {
    linhas.push([
      PARTES.contas,
      t(c.nome),
      ROTULO_DA_CONTA[c.tipo] ?? "Conta",
      dia,
      "",
      paraCampo(c.saldo),
      c.podeRepetir
        ? "se for o mesmo dinheiro de uma aplicação, declare uma vez só"
        : "",
    ]);
  }
  const { saldo, cotas } = resumo.investimentos;
  for (const l of [...saldo, ...cotas]) {
    linhas.push([
      PARTES.investimentos,
      t(l.nome),
      t(l.discriminacao),
      dia,
      l.modo === "cotas" ? qtd(l.cotas) : "",
      paraCampo(l.modo === "cotas" ? l.custo : l.valor),
      observacaoDoInvestimento(l),
    ]);
  }
  for (const p of resumo.proventos) {
    linhas.push([
      PARTES.proventos,
      t(p.nome),
      t([p.rotulo, p.instituicao].filter(Boolean).join(", ")),
      "",
      "",
      paraCampo(p.total),
      "",
    ]);
  }
  for (const c of pagamentosEscolhidos(resumo.pagamentos.itens, escolhidas)) {
    for (const i of c.itens) {
      linhas.push([
        PARTES.pagamentos,
        t(i.descricao),
        t(c.nome),
        dataBR(i.data),
        "",
        paraCampo(i.valor),
        i.parcelas ? `compra em ${i.parcelas}x` : "",
      ]);
    }
  }
  return montarCSV([cabecalho, ...linhas]);
}
