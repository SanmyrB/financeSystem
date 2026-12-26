// ---------------------------------------------------------------------
// Importar o extrato em qualquer mês (sem acesso ao banco)
// Recebe o extrato lido (utils/ofx.js ou utils/csv.js), usa a classificação
// de utils/importacao.js e decide o que vira lançamento na conta escolhida.
//
// Diferenças do primeiro acesso (plano de ação 5.3):
//  * Pix/TED entre contas suas fica de fora: a conta já tem saldo inicial,
//    e como lançamento contaria como renda e como gasto;
//  * pagamento da fatura: quem tem cartão no app fica de fora (paga a
//    fatura pela Carteira, que já lança o pagamento; senão o gasto do
//    cartão contaria duas vezes); quem não tem escolhe a categoria, com
//    "Fatura do cartão" sugerida;
//  * aplicações e resgates (CDB/RDB) ficam de fora por enquanto;
//  * cada grupo pode ficar de fora ("não importar");
//  * duplicados: o que já está na conta (mesma data, valor e sentido)
//    vem desmarcado, e a pessoa pode incluir.
// As categorias são as do espaço da pessoa ({ id, nome, tipo }): a
// sugestão de utils/importacao.js (uma chave do modelo) vale se ela tiver
// uma categoria com o mesmo nome do modelo.
// ---------------------------------------------------------------------
import { CATEGORIA_FATURA, classificar, ehTransferencia } from "./importacao";
import { CATEGORIAS_PADRAO } from "./primeiroAcesso";
import { normalizar } from "./texto";

// Escolha de um grupo que o deixa de fora da importação
export const FORA = "fora";

const FORA_DO_APP = {
  titular: {
    rotulo: "Transferências entre contas suas",
    motivo: "Não contam como renda nem como gasto.",
  },
  aplicacao: {
    rotulo: "Aplicações e resgates (CDB, RDB)",
    motivo: "Por enquanto não entram pela importação: registre em Investimentos.",
  },
  fatura: {
    rotulo: "Pagamento da fatura do cartão",
    motivo:
      "Você paga a fatura pela Carteira, que já lança o pagamento. Importar aqui contaria o gasto duas vezes.",
  },
};

// Nome do modelo de cada chave sugerida ("mercado" -> "Mercado")
const NOME_DO_MODELO = Object.fromEntries(
  [...CATEGORIAS_PADRAO, CATEGORIA_FATURA].map((c) => [c.chave, c.nome]),
);

// Pix/TED com o nome do titular no texto do banco (o OFX e muitos CSV não
// separam o nome de quem recebe): precisa do 1º e do 2º nome juntos
export function mencionaOTitular(texto, titular) {
  const nomes = normalizar(titular).split(" ").filter(Boolean);
  if (nomes.length < 2) return false;
  return ` ${normalizar(texto)} `.includes(` ${nomes[0]} ${nomes[1]}`);
}

const formaDe = (texto) => {
  const t = normalizar(texto);
  return /\bpix\b/.test(t) ? "pix" : /boleto/.test(t) ? "boleto" : "debito";
};

// O que um movimento vira: { grupo, rotulo, tipo, forma, sugestao, fora,
// motivo }. fora: a razão de ficar de fora (FORA_DO_APP) ou null.
export function classificarParaImportar(m, { titular, temCartao }) {
  const c = classificar(m, titular);
  const tipo = m.valor >= 0 ? "entrada" : "saida";
  const base = { tipo, forma: formaDe(m.tipo), sugestao: c.sugestao };
  const deFora = (razao) => ({
    ...base,
    grupo: `fora:${razao}`,
    ...FORA_DO_APP[razao],
    fora: razao,
  });

  const transferenciaSua =
    c.acao === "saldo" ||
    (ehTransferencia(normalizar(m.tipo)) &&
      mencionaOTitular(`${m.tipo} ${m.contraparte}`, titular));
  if (transferenciaSua) return deFora("titular");
  if (c.acao === "aporte" || c.acao === "resgate") return deFora("aplicacao");
  if (c.grupo === "auto:fatura") {
    if (temCartao) return deFora("fatura");
    return {
      ...base,
      grupo: c.grupo,
      rotulo: c.rotulo,
      motivo: "Sugerido pelo texto do banco.",
      fora: null,
    };
  }
  return {
    ...base,
    grupo: c.grupo,
    rotulo: c.rotulo,
    motivo: c.motivo,
    fora: null,
  };
}

// Grupos para a tela de revisão, do maior total para o menor:
// [{ chave, rotulo, tipo, fora, motivo, sugestao, qtd, total, linhas }]
// total em centavos, positivo; linhas = movimentos do grupo
export function agruparParaImportar(extrato, opcoes) {
  const mapa = new Map();
  for (const m of extrato.movimentos) {
    const c = classificarParaImportar(m, opcoes);
    const g = mapa.get(c.grupo) ?? {
      chave: c.grupo,
      rotulo: c.rotulo,
      tipo: c.tipo,
      fora: c.fora,
      motivo: c.motivo,
      sugestao: c.sugestao,
      qtd: 0,
      total: 0,
      linhas: [],
    };
    g.qtd += 1;
    g.total += Math.abs(m.valor);
    g.linhas.push({ ...m, forma: c.forma });
    mapa.set(c.grupo, g);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}

// A categoria da pessoa com o nome do modelo sugerido (id ou null)
export function categoriaSugerida(sugestao, tipo, categorias) {
  const nome = NOME_DO_MODELO[sugestao];
  if (!nome) return null;
  const alvo = normalizar(nome);
  return (
    categorias.find((c) => c.tipo === tipo && normalizar(c.nome) === alvo)
      ?.id ?? null
  );
}

// O que a pessoa escolheu para o grupo:
//   escolhas[chave]: undefined = a sugestão | null = sem categoria |
//   id da categoria | FORA = não importar
// Devolve { fora, categoriaId }.
export function escolhaDoGrupo(grupo, escolhas, categorias) {
  if (grupo.fora) return { fora: true, categoriaId: null };
  const escolha = escolhas?.[grupo.chave];
  if (escolha === FORA) return { fora: true, categoriaId: null };
  if (escolha === undefined)
    return {
      fora: false,
      categoriaId: categoriaSugerida(grupo.sugestao, grupo.tipo, categorias),
    };
  const existe = categorias.some(
    (c) => c.id === escolha && c.tipo === grupo.tipo,
  );
  return { fora: false, categoriaId: existe ? escolha : null };
}

// Sentido do dinheiro de um lançamento do app na carteira (1 entra, -1 sai)
const ENTRAM = ["entrada", "resgate", "provento"];
const SAEM = ["saida", "aporte", "pagamento_fatura"];

// Movimentos do extrato que já estão na conta: mesma data, mesmo valor e
// mesmo sentido de um lançamento dela que ainda não serviu de par (duas
// compras iguais no mesmo dia precisam de dois lançamentos).
// existentes: os lançamentos do período (services/searchData.js,
// buscarLancamentos). Devolve o conjunto das ordens repetidas.
export function acharDuplicados(movimentos, existentes, carteiraId) {
  const livres = new Map();
  for (const l of existentes) {
    if (l.carteira_id !== carteiraId || l.forma_pagamento === "credito")
      continue;
    const sentido = ENTRAM.includes(l.tipo) ? 1 : SAEM.includes(l.tipo) ? -1 : 0;
    if (!sentido) continue;
    const chave = `${l.data}|${sentido * Math.round(Number(l.valor) * 100)}`;
    livres.set(chave, (livres.get(chave) ?? 0) + 1);
  }
  const repetidos = new Set();
  for (const m of movimentos) {
    const chave = `${m.data}|${m.valor}`;
    const n = livres.get(chave) ?? 0;
    if (!n) continue;
    repetidos.add(m.ordem);
    livres.set(chave, n - 1);
  }
  return repetidos;
}

// As linhas que vão para a tabela lancamentos, na ordem do extrato.
// incluidos: as ordens repetidas que a pessoa marcou de volta.
export function montarLancamentos(
  grupos,
  { escolhas, categorias, carteiraId, repetidos = new Set(), incluidos = new Set() },
) {
  const linhas = [];
  for (const g of grupos) {
    const { fora, categoriaId } = escolhaDoGrupo(g, escolhas, categorias);
    if (fora) continue;
    for (const m of g.linhas) {
      if (repetidos.has(m.ordem) && !incluidos.has(m.ordem)) continue;
      linhas.push({
        ordem: m.ordem,
        linha: {
          carteira_id: carteiraId,
          data: m.data,
          descricao: m.descricao.trim().slice(0, 200) || null,
          tipo: g.tipo,
          valor: Math.abs(m.valor) / 100,
          forma_pagamento: m.forma,
          categoria_id: categoriaId,
        },
      });
    }
  }
  return linhas.sort((a, b) => a.ordem - b.ordem).map((l) => l.linha);
}
