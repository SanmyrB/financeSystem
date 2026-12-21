import { mensagemDoErro } from "./erros";
// ---------------------------------------------------------------------
// Cálculos da página Economia e Investimentos (sem acesso ao banco)
//
// Movimento = lançamento com aplicacao_id:
//   { id, data, tipo: "aporte" | "resgate" | "provento", valor, quantidade,
//     aplicacao_id, meta_id, carteira_id, criado_em }
// Atualização = { aplicacao_id, data, saldo, criado_em } (renda fixa/fundo)
//             ou { aplicacao_id, data, preco, criado_em } (cotas)
// Datas sempre "AAAA-MM-DD" (comparar texto = comparar datas).
// criado_em = quando foi registrado no app (desempata o mesmo dia).
// ---------------------------------------------------------------------
// Valores em reais (utils/moeda.js). Nas telas, use o hook useMoeda, que
// respeita o "ocultar valores"
export { brl, preco } from "./moeda";

// ---------- Classes ----------
// cor: variável do tema (src/theme/tailwind.css), muda no modo escuro
// modo "saldo": você aporta e informa quanto vale | "cotas": quantidade × preço
export const CLASSES = {
  renda_fixa: {
    rotulo: "Renda fixa",
    modo: "saldo",
    provento: null,
    cor: "rgb(var(--cor-ardosia))",
  },
  fundo: { rotulo: "Fundo", modo: "saldo", provento: null, cor: "rgb(var(--cor-celeste))" },
  fii: {
    rotulo: "FII",
    modo: "cotas",
    provento: "Rendimentos",
    cor: "rgb(var(--cor-latte))",
  },
  acao: {
    rotulo: "Ação / BDR",
    modo: "cotas",
    provento: "Dividendos/JCP",
    cor: "rgb(var(--cor-salvia))",
  },
  etf: { rotulo: "ETF", modo: "cotas", provento: null, cor: "rgb(var(--cor-classe-etf))" },
  cripto: { rotulo: "Cripto", modo: "cotas", provento: null, cor: "rgb(var(--cor-secundaria))" },
};
export const ORDEM_CLASSES = Object.keys(CLASSES);

export const LIQUIDEZ = {
  diaria: "Diária",
  d1: "D+1",
  d30: "D+30",
  d60: "D+60",
  d90: "D+90",
  vencimento: "No vencimento",
};

export const ehCotas = (classe) => CLASSES[classe]?.modo === "cotas";
export const temProvento = (classe) => !!CLASSES[classe]?.provento;
// Mesma regra do banco: reserva só em renda fixa com liquidez diária ou D+1
export const podeSerReserva = (a) =>
  a?.classe === "renda_fixa" && ["diaria", "d1"].includes(a.liquidez);
// Renda variável não entra em metas
export const aceitaMeta = (a) => !!a && !ehCotas(a.classe);

// Abas do modal "Novo aporte" para cada classe
export function abasDaClasse(classe) {
  if (!ehCotas(classe))
    return [
      { valor: "aporte", rotulo: "Aporte" },
      { valor: "resgate", rotulo: "Resgate" },
      { valor: "atualizar", rotulo: "Atualizar saldo" },
    ];
  return [
    { valor: "aporte", rotulo: "Compra" },
    { valor: "resgate", rotulo: "Venda" },
    ...(temProvento(classe) ? [{ valor: "provento", rotulo: "Provento" }] : []),
    { valor: "atualizar", rotulo: "Cotação" },
  ];
}

// ---------- Números e datas ----------
const num = (v) => Number(v) || 0;
const arred = (v, casas = 8) => Math.round(v * 10 ** casas) / 10 ** casas;

export const pct = (v) =>
  v == null
    ? "—"
    : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export const qtd = (v) =>
  num(v).toLocaleString("pt-BR", { maximumFractionDigits: 8 });

// "1.234,56" e "12.50" -> número | "" -> null | "abc" -> NaN (ver numero.js)
export { paraNumero } from "./numero";

const p2 = (n) => String(n).padStart(2, "0");
const MESES = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

export const hojeISO = (d = new Date()) =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

// "2026-11-05" -> "05/11/2026"
export const dataBR = (iso) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—";
// "2026-11-05" -> "05/11"
export const diaMes = (iso) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "—";
// "2026-11" ou "2026-11-01" -> "nov/2026"
export const mesAno = (iso) =>
  iso ? `${MESES[Number(iso.slice(5, 7)) - 1]}/${iso.slice(0, 4)}` : "—";
// "2026-11" -> "nov"
export const nomeMes = (iso) => MESES[Number(iso.slice(5, 7)) - 1];

const indiceMes = (iso) =>
  Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;
const mesDoIndice = (i) => `${Math.floor(i / 12)}-${p2((i % 12) + 1)}`;

// Dia anterior: "2026-11-01" -> "2026-10-31"
function diaAntes(iso) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return hojeISO(d);
}

// Período dos n meses FECHADOS antes do mês de "hoje": { inicio, fim } (fim exclusivo)
export function janelaMesesFechados(hoje, n) {
  const atual = indiceMes(hoje);
  return {
    inicio: `${mesDoIndice(atual - n)}-01`,
    fim: `${mesDoIndice(atual)}-01`,
  };
}

// ---------- Posição de uma aplicação ----------
// Momento do registro em ms (0 se não veio do banco)
const instante = (x) => (x.criado_em ? Date.parse(x.criado_em) || 0 : 0);

// Mesma data: o que foi registrado antes vem antes
const porData = (a, b) =>
  a.data < b.data
    ? -1
    : a.data > b.data
      ? 1
      : instante(a) - instante(b) || (a.id ?? 0) - (b.id ?? 0);

// O saldo informado em "u" ainda não incluía o movimento "m"?
//  * data do movimento depois da data do saldo: não incluía;
//  * mesmo dia: só se o movimento foi registrado depois do saldo
//    (você informou o saldo e depois lançou o aporte);
//  * data antes: o saldo do banco já incluía, mesmo que o movimento
//    tenha sido lançado depois no app (registro atrasado).
const foiDepoisDoSaldo = (m, u) =>
  m.data > u.data || (m.data === u.data && instante(m) > instante(u));

// Como a aplicação estava no fim do dia "ate" (null = tudo).
// Renda fixa/fundo:
//   saldo = última atualização + aportes − resgates depois dela
//           (ver foiDepoisDoSaldo; sem atualização: o que foi aportado);
//   depoisDoSaldo = aportes − resgates somados ao saldo informado;
//   aportado = aportes − resgates.
// Cotas (preço médio):
//   compra soma cotas e custo; venda tira cotas pelo preço médio e o que
//   passou do preço médio vira "realizado"; preço atual = cotação ou preço
//   da última compra/venda, o que for mais recente.
export function posicao(aplicacao, movimentos, atualizacoes, ate = null) {
  const dentro = (x) => ate == null || x.data <= ate;
  const movs = movimentos
    .filter((m) => m.aplicacao_id === aplicacao.id && dentro(m))
    .sort(porData);
  const ups = atualizacoes
    .filter((u) => u.aplicacao_id === aplicacao.id && dentro(u))
    .sort(porData);
  const ultima = ups[ups.length - 1] ?? null;
  const proventos = movs
    .filter((m) => m.tipo === "provento")
    .reduce((s, m) => s + num(m.valor), 0);

  if (!ehCotas(aplicacao.classe)) {
    let aportado = 0;
    let depoisDoSaldo = 0;
    for (const m of movs) {
      const v =
        m.tipo === "aporte"
          ? num(m.valor)
          : m.tipo === "resgate"
            ? -num(m.valor)
            : 0;
      aportado += v;
      if (ultima && foiDepoisDoSaldo(m, ultima)) depoisDoSaldo += v;
    }
    const saldo = Math.max(
      arred(ultima ? num(ultima.saldo) + depoisDoSaldo : aportado, 2),
      0,
    );
    const rendimento = saldo - aportado;
    return {
      modo: "saldo",
      valor: saldo,
      aportado,
      rendimento,
      pct: aportado > 0 ? rendimento / aportado : null,
      proventos: 0,
      atualizadoEm: ultima?.data ?? null,
      depoisDoSaldo: arred(depoisDoSaldo, 2),
    };
  }

  let cotas = 0;
  let custo = 0;
  let realizado = 0;
  let ultimoNegocio = null; // { data, preco }
  for (const m of movs) {
    const q = num(m.quantidade);
    if (m.tipo === "aporte" && q > 0) {
      cotas = arred(cotas + q);
      custo += num(m.valor);
      ultimoNegocio = { data: m.data, preco: num(m.valor) / q };
    } else if (m.tipo === "resgate" && q > 0) {
      const medio = cotas > 0 ? custo / cotas : 0;
      const sai = Math.min(q, cotas);
      realizado += num(m.valor) - medio * sai;
      custo -= medio * sai;
      cotas = arred(cotas - sai);
      ultimoNegocio = { data: m.data, preco: num(m.valor) / q };
    }
  }
  if (cotas <= 0) custo = 0;

  const usarCotacao =
    ultima && (!ultimoNegocio || ultima.data >= ultimoNegocio.data);
  const precoAtual = usarCotacao
    ? num(ultima.preco)
    : (ultimoNegocio?.preco ?? 0);
  const valor = arred(cotas * precoAtual, 2);
  const variacao = valor - custo;
  const rendimento = variacao + proventos + realizado;
  return {
    modo: "cotas",
    valor,
    aportado: custo,
    rendimento,
    pct: custo > 0 ? rendimento / custo : null,
    cotas,
    precoMedio: cotas > 0 ? custo / cotas : null,
    precoAtual,
    variacao,
    proventos,
    realizado,
    atualizadoEm: usarCotacao ? ultima.data : (ultimoNegocio?.data ?? null),
  };
}

// Rendimento entre inicio e fim (inclusive): quanto o valor mudou sem
// contar o dinheiro que entrou ou saiu, mais os proventos do período.
export function rendimentoNoPeriodo(
  aplicacao,
  movimentos,
  atualizacoes,
  inicio,
  fim,
) {
  const antes = posicao(aplicacao, movimentos, atualizacoes, diaAntes(inicio));
  const depois = posicao(aplicacao, movimentos, atualizacoes, fim);
  let fluxo = 0;
  let proventos = 0;
  for (const m of movimentos) {
    if (m.aplicacao_id !== aplicacao.id || m.data < inicio || m.data > fim)
      continue;
    if (m.tipo === "aporte") fluxo += num(m.valor);
    else if (m.tipo === "resgate") fluxo -= num(m.valor);
    else if (m.tipo === "provento") proventos += num(m.valor);
  }
  const valorizacao = depois.valor - antes.valor - fluxo;
  return { valorizacao, proventos, total: valorizacao + proventos };
}

// Aplicações com a posição de hoje, separadas em "saldo" e "cotas".
// Desativada só aparece se ainda tiver dinheiro nela.
export function montarCarteiraInvestimentos(
  aplicacoes,
  movimentos,
  atualizacoes,
  hoje,
) {
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  const lista = aplicacoes
    .map((a) => {
      const pos = posicao(a, movimentos, atualizacoes, hoje);
      const mes = rendimentoNoPeriodo(
        a,
        movimentos,
        atualizacoes,
        inicioMes,
        hoje,
      );
      const historico = [
        ...movimentos
          .filter((m) => m.aplicacao_id === a.id)
          .map((m) => ({ ...m, origem: "movimento" })),
        ...atualizacoes
          .filter((u) => u.aplicacao_id === a.id)
          .map((u) => ({ ...u, tipo: "atualizar", origem: "atualizacao" })),
      ].sort((x, y) => -porData(x, y));
      return { ...a, ...pos, rendimentoMes: mes, historico };
    })
    .filter((a) => a.ativa || a.valor > 0)
    .sort((x, y) => y.valor - x.valor);

  const patrimonio = lista.reduce((s, a) => s + a.valor, 0);
  const porClasse = ORDEM_CLASSES.map((classe) => {
    const valor = lista
      .filter((a) => a.classe === classe)
      .reduce((s, a) => s + a.valor, 0);
    return {
      classe,
      ...CLASSES[classe],
      valor,
      pct: patrimonio > 0 ? valor / patrimonio : 0,
    };
  }).filter((c) => c.valor > 0);

  const somar = (f) => lista.reduce((s, a) => s + f(a), 0);
  const naLista = new Set(lista.map((a) => a.id));
  return {
    // Desativadas sem dinheiro: não têm card, só a opção de reativar
    desativadas: aplicacoes
      .filter((a) => !a.ativa && !naLista.has(a.id))
      .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR")),
    saldo: lista.filter((a) => !ehCotas(a.classe)),
    cotas: lista.filter((a) => ehCotas(a.classe)),
    porId: Object.fromEntries(lista.map((a) => [a.id, a])),
    resumo: {
      patrimonio,
      aportado: somar((a) => a.aportado),
      rendimento: somar((a) => a.rendimento),
      mes: {
        valorizacao: somar((a) => a.rendimentoMes.valorizacao),
        proventos: somar((a) => a.rendimentoMes.proventos),
        total: somar((a) => a.rendimentoMes.total),
      },
      porClasse,
    },
  };
}

// ---------- Reserva de emergência ----------
// Gasto mensal = média dos últimos "meses" meses FECHADOS (o mês atual fica
// fora). Conta toda saída (débito, crédito pela data da compra e o que foi
// pago com VA/VR/VT). Aporte, resgate e pagamento de fatura não são saída.
// Mês sem nenhum gasto (antes do histórico começar) não puxa a média.
// gastos: [{ data, valor, categorias: { grupo } }] das últimas meses+1 janelas
export function gastoMedioMensal(gastos, hoje, meses = 6) {
  const atual = indiceMes(hoje);
  const totais = {};
  for (const g of gastos) {
    if (g.categorias?.grupo === "investimento") continue; // lançamento antigo
    const mes = g.data.slice(0, 7);
    totais[mes] = (totais[mes] ?? 0) + num(g.valor);
  }
  const janela = (desloc) =>
    Array.from({ length: meses }, (_, i) =>
      mesDoIndice(atual - meses - desloc + i),
    )
      .map((mes) => ({ mes, total: totais[mes] ?? 0 }))
      .filter((m) => m.total > 0);
  const media = (lista) =>
    lista.length ? lista.reduce((s, m) => s + m.total, 0) / lista.length : null;

  const agora = janela(0);
  const antes = janela(1);
  return {
    media: media(agora),
    mediaAnterior: media(antes),
    meses: agora,
    qtdMeses: agora.length,
  };
}

// ---------- Metas ----------
// Quanto de cada aplicação é de cada meta: a parte dela no que foi aportado
// (aportes − resgates com a meta / aportes − resgates da aplicação),
// aplicada ao valor de hoje. Assim o rendimento também entra na meta.
export function montarMetas(metas, investimentos, movimentos, gasto, hoje) {
  const liquido = {}; // { aplicacao_id: { total, [meta_id]: valor } }
  for (const m of movimentos) {
    if (m.tipo !== "aporte" && m.tipo !== "resgate") continue;
    const v = m.tipo === "aporte" ? num(m.valor) : -num(m.valor);
    const l = (liquido[m.aplicacao_id] ??= { total: 0 });
    l.total += v;
    if (m.meta_id != null) l[m.meta_id] = (l[m.meta_id] ?? 0) + v;
  }

  const atual = indiceMes(hoje);
  return metas
    .filter((m) => m.ativa)
    .map((meta) => {
      let valor = 0;
      let aportado = 0;
      const ondeEsta = [];
      for (const [aplId, l] of Object.entries(liquido)) {
        const daMeta = l[meta.id] ?? 0;
        if (daMeta <= 0) continue;
        aportado += daMeta;
        const apl = investimentos.porId[aplId];
        if (!apl) continue;
        const parte = l.total > 0 ? Math.min(daMeta / l.total, 1) : 0;
        const v = apl.valor * parte;
        valor += v;
        ondeEsta.push({ id: apl.id, nome: apl.nome, valor: v });
      }
      ondeEsta.sort((a, b) => b.valor - a.valor);

      const reserva = meta.tipo === "reserva";
      const alvo = reserva
        ? gasto?.media
          ? meta.meses_reserva * gasto.media
          : null
        : num(meta.valor_alvo);
      const alvoAnterior =
        reserva && gasto?.mediaAnterior
          ? meta.meses_reserva * gasto.mediaAnterior
          : null;
      const falta = alvo != null ? Math.max(alvo - valor, 0) : null;

      // Quanto por mês para chegar no prazo (mês atual conta)
      let sugerido = null;
      let mesesRestantes = null;
      if (meta.prazo && falta != null) {
        mesesRestantes = Math.max(indiceMes(meta.prazo) - atual + 1, 1);
        sugerido = falta / mesesRestantes;
      }

      return {
        ...meta,
        valor,
        aportado,
        rendimento: valor - aportado,
        alvo,
        alvoAnterior,
        falta,
        pct: alvo ? valor / alvo : null,
        concluida: alvo != null && valor >= alvo,
        mesesCobertos: reserva && gasto?.media ? valor / gasto.media : null,
        sugerido,
        mesesRestantes,
        prazoPassou: meta.prazo ? indiceMes(meta.prazo) < atual : false,
        ondeEsta,
      };
    })
    .sort((a, b) =>
      a.tipo === "reserva"
        ? -1
        : b.tipo === "reserva"
          ? 1
          : a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

// Metas da Família (modelo 2, MODELO-DO-ACERTO.md): cada pessoa aporta do
// próprio espaço pessoal, e a meta soma só o que foi aportado (aportes −
// resgates), sem o rendimento, que fica na aplicação de cada um. Sem
// reserva de emergência (o alvo dela depende de gastos que a casa não tem).
// aportes: familia_aportes { id, dono, meta_id, tipo, valor, data }
// Devolve as metas ativas com valor, alvo, falta, pct, concluida,
// sugerido, mesesRestantes, prazoPassou, porPessoa [{ dono, valor }] e
// movimentos (os aportes e resgates da meta, do mais novo ao mais antigo).
export function montarMetasDaCasa(metas, aportes, hoje) {
  const atual = indiceMes(hoje);
  const centavos = (v) => Math.round(v * 100) / 100;
  return metas
    .filter((m) => m.ativa)
    .map((meta) => {
      const porDono = new Map();
      const movimentos = [];
      let valor = 0;
      for (const a of aportes) {
        if (a.meta_id !== meta.id) continue;
        const v = a.tipo === "resgate" ? -num(a.valor) : num(a.valor);
        valor += v;
        porDono.set(a.dono, (porDono.get(a.dono) ?? 0) + v);
        movimentos.push(a);
      }
      valor = centavos(valor);
      const alvo = meta.tipo === "reserva" ? null : num(meta.valor_alvo);
      const falta = alvo != null ? Math.max(alvo - valor, 0) : null;
      let sugerido = null;
      let mesesRestantes = null;
      if (meta.prazo && falta != null) {
        mesesRestantes = Math.max(indiceMes(meta.prazo) - atual + 1, 1);
        sugerido = falta / mesesRestantes;
      }
      return {
        ...meta,
        valor,
        aportado: valor,
        alvo,
        falta,
        pct: alvo ? valor / alvo : null,
        concluida: alvo != null && valor >= alvo,
        sugerido,
        mesesRestantes,
        prazoPassou: meta.prazo ? indiceMes(meta.prazo) < atual : false,
        porPessoa: [...porDono]
          .map(([dono, v]) => ({ dono, valor: centavos(v) }))
          .sort((a, b) => b.valor - a.valor),
        movimentos: movimentos.sort(
          (a, b) => b.data.localeCompare(a.data) || b.id - a.id,
        ),
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// Quanto de uma meta está numa aplicação: o máximo que um resgate ligado a
// ela pode tirar dali. escolha: "12" (meta pessoal) ou "f:12" (meta da
// Família, components/ModalMovimento.jsx).
//  * meta pessoal: o valor de hoje da meta nessa aplicação, com o
//    rendimento (ondeEsta de montarMetas);
//  * meta da Família: os seus aportes menos os seus resgates para ela nessa
//    aplicação, sem o rendimento (cada um só tira o que colocou).
// apl: aplicação de montarCarteiraInvestimentos (com o histórico)
export function quantoDaMetaNaAplicacao(apl, escolha, metas = []) {
  if (!apl || !escolha) return 0;
  if (escolha.startsWith("f:")) {
    const id = Number(escolha.slice(2));
    const total = (apl.historico ?? [])
      .filter((h) => h.origem === "movimento" && h.meta_familia_id === id)
      .reduce(
        (s, h) =>
          s +
          (h.tipo === "aporte" ? num(h.valor) : h.tipo === "resgate" ? -num(h.valor) : 0),
        0,
      );
    return Math.max(Math.round(total * 100) / 100, 0);
  }
  const meta = metas.find((m) => String(m.id) === escolha);
  const v = meta?.ondeEsta?.find((o) => o.id === apl.id)?.valor ?? 0;
  return Math.max(Math.round(v * 100) / 100, 0);
}

// Tudo o que a página precisa, a partir do que o service trouxe
export function montarPagina(dados, hoje) {
  const investimentos = montarCarteiraInvestimentos(
    dados.aplicacoes,
    dados.movimentos,
    dados.atualizacoes,
    hoje,
  );
  const gasto = gastoMedioMensal(dados.gastos, hoje);
  const metas = montarMetas(
    dados.metas,
    investimentos,
    dados.movimentos,
    gasto,
    hoje,
  );
  return { investimentos, gasto, metas };
}

// ---------- Orçamento ----------
// Linhas extras da seção Investimentos do Orçamento:
//  * cada meta ativa: orçado = quanto por mês para chegar no prazo
//    (sem prazo, sem orçado); realizado = aportes do mês na meta;
//  * "Aportes sem meta": aportes do mês que não apontam para meta;
//  * "Metas da Família": aportes do mês do espaço pessoal para as metas da
//    casa (meta_familia_id).
// Resgate não desconta: aparece só na página de investimentos.
// lancamentosMes: lançamentos do mês com tipo, valor, meta_id e
// meta_familia_id
export function linhasInvestimentoOrcamento(metas, lancamentosMes) {
  const todos = lancamentosMes.filter((l) => l.tipo === "aporte");
  const daCasa = todos
    .filter((l) => l.meta_familia_id != null)
    .reduce((s, l) => s + num(l.valor), 0);
  const aportes = todos.filter((l) => l.meta_familia_id == null);
  const somaDa = (metaId) =>
    aportes
      .filter((l) => l.meta_id === metaId)
      .reduce((s, l) => s + num(l.valor), 0);

  const linhas = metas.map((m) => ({
    id: `meta-${m.id}`,
    nome: `${m.icone ? `${m.icone} ` : ""}${m.nome}`,
    ativa: true,
    sintetico: true,
    rotulo: "Meta",
    dica:
      m.sugerido != null
        ? `para chegar em ${mesAno(m.prazo)}`
        : "sem prazo: sem orçado por mês",
    orcado: m.sugerido != null ? Math.round(m.sugerido * 100) / 100 : null,
    realizado: somaDa(m.id),
  }));

  const semMeta =
    somaDa(null) +
    aportes
      .filter(
        (l) => l.meta_id != null && !metas.some((m) => m.id === l.meta_id),
      )
      .reduce((s, l) => s + num(l.valor), 0);
  if (semMeta > 0)
    linhas.push({
      id: "aportes-sem-meta",
      nome: "Aportes sem meta",
      ativa: true,
      sintetico: true,
      rotulo: "Aporte",
      dica: "aportes em aplicações sem meta",
      orcado: null,
      realizado: semMeta,
    });
  if (daCasa > 0)
    linhas.push({
      id: "aportes-da-familia",
      nome: "Metas da Família",
      ativa: true,
      sintetico: true,
      rotulo: "Aporte",
      dica: "aportes para as metas da casa",
      orcado: null,
      realizado: daCasa,
    });
  return linhas;
}

// A frase do cartão de meta (gravura, dez/2026): quanto falta e quando
// chega. m: uma meta de montarMetas. Sem alvo (reserva sem gastos
// fechados), não há frase.
export function fraseDaMeta(m, brl) {
  if (m.concluida) return "Meta atingida 🎉";
  if (m.alvo == null || m.falta == null) return "";
  if (m.prazoPassou)
    return `O prazo (${mesAno(m.prazo)}) já passou: faltam ${brl(m.falta)}.`;
  if (m.sugerido != null)
    return `Faltam ${brl(m.falta)}. Guardando ${brl(m.sugerido)} por mês, chega em ${mesAno(m.prazo)}.`;
  return `Faltam ${brl(m.falta)}. Sem prazo, não entra no Orçamento.`;
}

// Soma do orçado das metas (para o traço do "Investido" no Dashboard)
export const orcadoDasMetas = (metas) =>
  metas.reduce((s, m) => s + (m.sugerido ?? 0), 0);

// Mensagem amigável para erros do Supabase (as regras do banco já vêm em português)
// padrao: texto quando o erro não é uma regra conhecida (ex.: ao carregar)
// acao: o que a pessoa tentou ("salvar", "excluir"...). Veja utils/erros.js.
export function mensagemDeErro(err, acao = "salvar", especificas = {}) {
  console.error(err);
  return mensagemDoErro(err, acao, especificas);
}

