// ---------------------------------------------------------------------
// Divisão dos gastos da casa na Família (MODELO-DO-ACERTO.md e
// supabase/acerto-etapa-1.sql).
//
// Uma divisão diz a parte de cada pessoa (ex.: 60/40) a partir de um mês.
// Qualquer pessoa da Família propõe; vale quando todas aceitam. Depois de
// combinada, não muda: para mudar, propõe-se outra, que vale do mês dela em
// diante. O banco confere as mesmas regras; aqui elas viram texto para a
// tela.
//
// divisao: { id, valido_desde: "AAAA-MM-01", partes: { id: 60, ... },
//            proposto_por, criado_em, combinada_em, aceites: [id, ...] }
// membros: [{ id, nome, eu }] (services/familia.js, buscarFamilia)
// ---------------------------------------------------------------------
import {
  AUTOR_SAIU,
  nomesDosMembros,
  pagoComDinheiroProprio,
  quemPagou,
} from "./transacoes";

const p2 = (n) => String(n).padStart(2, "0");

// "AAAA-MM" de hoje, no fuso do computador
export const mesDeHoje = (hoje = new Date()) =>
  `${hoje.getFullYear()}-${p2(hoje.getMonth() + 1)}`;

// "AAAA-MM" + n meses
export function somarMeses(mes, n) {
  const [ano, m] = mes.split("-").map(Number);
  const t = ano * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${p2((t % 12) + 1)}`;
}

// Partes iguais, inteiras, somando 100 (3 pessoas: 34, 33, 33). O que
// sobra da divisão vai para as primeiras da lista.
export function partesIguais(ids) {
  if (!ids.length) return {};
  const base = Math.floor(100 / ids.length);
  const sobra = 100 - base * ids.length;
  return Object.fromEntries(ids.map((id, i) => [id, base + (i < sobra ? 1 : 0)]));
}

// Mesmas pessoas, sem importar a ordem
export const mesmasPessoas = (partes, membros) => {
  const chaves = Object.keys(partes).sort();
  const ids = membros.map((m) => m.id).sort();
  return chaves.length === ids.length && chaves.every((c, i) => c === ids[i]);
};

// O que a pessoa digitou ("60", " 40 ") vira número inteiro, ou NaN
const inteiro = (v) => {
  const t = String(v ?? "").trim();
  return /^\d{1,3}$/.test(t) ? Number(t) : NaN;
};

// Partes digitadas { id: "60" } -> { id: 60 }, ou null se alguma não é
// um número inteiro
export function lerPartes(digitadas) {
  const partes = {};
  for (const [id, v] of Object.entries(digitadas)) {
    const n = inteiro(v);
    if (Number.isNaN(n)) return null;
    partes[id] = n;
  }
  return partes;
}

// Texto do erro, ou "" se a proposta pode ir para o banco.
// digitadas: { id: "60" }; mes: "AAAA-MM"; mesAtual: "AAAA-MM"
export function validarProposta(digitadas, membros, mes, mesAtual) {
  if (membros.length < 2)
    return "A divisão é combinada entre duas pessoas ou mais.";
  if (!/^\d{4}-\d{2}$/.test(mes ?? "")) return "Escolha o mês de início.";
  if (mes < mesAtual)
    return "Escolha este mês ou um mês seguinte: os meses passados não mudam.";
  const partes = lerPartes(digitadas);
  if (!partes || Object.values(partes).some((n) => n > 100))
    return "Use números inteiros de 0 a 100 para cada pessoa.";
  if (!mesmasPessoas(partes, membros))
    return "Dê uma parte para cada pessoa da Família.";
  const soma = Object.values(partes).reduce((a, b) => a + b, 0);
  if (soma !== 100) return `As partes somam ${soma}%. Precisam somar 100%.`;
  return "";
}

// Divisão que vale no mês ("AAAA-MM"): entre as combinadas que começam até
// esse mês, a combinada por último. null se nenhuma vale.
export function divisaoDoMes(divisoes, mes) {
  let melhor = null;
  for (const d of divisoes) {
    if (!d.combinada_em || d.valido_desde.slice(0, 7) > mes) continue;
    if (!melhor || d.combinada_em > melhor.combinada_em) melhor = d;
  }
  return melhor;
}

// Propostas em aberto (ainda não combinadas), da mais nova para a mais antiga
export const propostasEmAberto = (divisoes) =>
  divisoes
    .filter((d) => !d.combinada_em)
    .sort((a, b) => (a.criado_em < b.criado_em ? 1 : -1));

// Situação de uma proposta em aberto, para quem está vendo:
// { euAceitei, faltam: [nomes], valeAinda, motivo }
//   valeAinda: false quando o mês de início já passou ou a Família mudou
//   (alguém entrou ou saiu): aí ninguém mais aceita, e o banco recusa
export function situacaoDaProposta(divisao, membros, mesAtual) {
  const eu = membros.find((m) => m.eu)?.id;
  const nomes = nomesDosMembros(membros);
  const aceites = new Set(divisao.aceites ?? []);
  const faltam = membros
    .filter((m) => !aceites.has(m.id))
    .map((m) => (m.eu ? "você" : nomes.get(m.id).nome));
  let motivo = "";
  if (divisao.valido_desde.slice(0, 7) < mesAtual)
    motivo = "Começava num mês que já passou.";
  else if (!mesmasPessoas(divisao.partes, membros))
    motivo = "A Família mudou desde esta proposta.";
  return { euAceitei: aceites.has(eu), faltam, valeAinda: !motivo, motivo };
}

// Partes como texto: "Você 60%, Ana 40%" (você primeiro, os outros na
// ordem da Família; quem saiu aparece como "quem saiu")
export function textoDasPartes(partes, membros) {
  const nomes = nomesDosMembros(membros);
  const ordem = [...membros].sort((a, b) => Number(b.eu) - Number(a.eu));
  const itens = ordem
    .filter((m) => m.id in partes)
    .map((m) => `${m.eu ? "Você" : nomes.get(m.id).nome} ${partes[m.id]}%`);
  const fora = Object.keys(partes).filter((id) => !membros.some((m) => m.id === id));
  for (const id of fora) itens.push(`quem saiu ${partes[id]}%`);
  return itens.join(", ");
}

// ---------- Quem pagou quanto ----------

// Gasto da casa: saída que não é investimento nem de categoria privada.
// Os privados não entram na divisão: se entrassem, o total revelaria o
// valor deles (MODELO-DO-ACERTO.md).
export const ehGastoDaCasa = (l) =>
  l.tipo === "saida" &&
  !l.privado &&
  (l.categorias?.grupo ?? "discricionario") !== "investimento";

export const CONTAS_DA_FAMILIA = "familia";

// Quanto cada um pagou dos gastos da casa na lista (o que conta no mês):
// { total, linhas: [{ chave, rotulo, valor, eu }] }, do maior para o menor.
// Gasto com conta ou cartão da Família entra em "Contas da Família".
// autores: Map de nomesDosMembros.
export function quemPagouQuanto(lista, autores) {
  const linhas = new Map();
  let total = 0;
  for (const l of lista) {
    if (!ehGastoDaCasa(l)) continue;
    const valor = Number(l.valor);
    total += valor;
    let chave, rotulo, eu = false;
    if (!pagoComDinheiroProprio(l)) {
      chave = CONTAS_DA_FAMILIA;
      rotulo = "Contas da Família";
    } else {
      const q = quemPagou(l, autores);
      chave = q.chave;
      eu = q.eu;
      rotulo = q.eu
        ? "Você"
        : q.membro
          ? autores.get(l.pago_por).nome
          : q.chave === AUTOR_SAIU
            ? "Quem saiu da Família"
            : "Conta apagada";
    }
    const atual = linhas.get(chave) ?? { chave, rotulo, valor: 0, eu };
    atual.valor += valor;
    linhas.set(chave, atual);
  }
  const arredondar = (v) => Math.round(v * 100) / 100;
  return {
    total: arredondar(total),
    linhas: [...linhas.values()]
      .map((x) => ({ ...x, valor: arredondar(x.valor) }))
      .sort((a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo, "pt-BR")),
  };
}

// ---------- Saldo da casa e acerto (modelo 2, supabase/familia-janela.sql) ----------
//
// Cada gasto dividido (a janela, services/familia.js) foi pago por quem o
// lançou (o dono). Cada outra pessoa do gasto deve ao dono a parte dela: a
// parte da divisão que vale no mês em que o gasto conta, recalculada só
// entre as pessoas do gasto. Ex.: divisão 50/30/20 num gasto só da pessoa
// de 50% com a de 20%: 50/70 e 20/70. Gasto de mês sem divisão combinada
// (antes da primeira) fica de fora, e a tela avisa desde quando o saldo
// conta. Gasto em que ninguém tem parte (quem entrou depois da divisão)
// não muda o saldo.
//
// O saldo é por par: você e cada pessoa. Quem vê só recebe os gastos em
// que participa, e isso basta para a conta entre você e cada uma.
//   saldo = parte dela nos seus gastos - sua parte nos gastos dela
//           + acertos que você pagou a ela - acertos que recebeu dela
//   positivo: ela deve a você; negativo: você deve a ela
//
// Quem saiu (familia_saidas): os gastos dela entram pelo registro fixo,
// somados por mês e por grupo de pessoas. Nos seus gastos, ela só conta
// até o dia em que saiu. Quem saiu ou apagou a conta fica numa linha só.
// As contas são em centésimos de centavo: R$ 0,01 x 60% não se perde.
//
// gastos: [{ dono, valor, mes, data, participantes }] (gastoDaJanela)
// saidas: [{ user_id, saiu_em, gastos: [{ mes, participantes, valor, quantidade }] }]
// divisoes: buscarDivisoes; acertos: [{ id, de, para, valor, data }]
// membros: [{ id, nome, eu }]

export const QUEM_SAIU = AUTOR_SAIU;
// Abaixo de meio centavo, a conta está zerada
const ZERADO = 0.005;

// "AAAA-MM-DD" do momento, em Brasília (o dia em que a pessoa saiu)
const diaEmBrasilia = (momento) =>
  new Date(momento).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

export function saldoPorPar({ gastos, saidas = [], divisoes, acertos }, membros) {
  const nomes = nomesDosMembros(membros);
  const eu = membros.find((m) => m.eu)?.id;
  const atuais = new Set(membros.map((m) => m.id));
  // Último dia de quem saiu (quem saiu e voltou continua na lista)
  const saiuEm = new Map();
  for (const s of saidas) {
    const dia = diaEmBrasilia(s.saiu_em);
    if (!saiuEm.has(s.user_id) || dia > saiuEm.get(s.user_id)) saiuEm.set(s.user_id, dia);
  }
  const chave = (id) => (id && atuais.has(id) ? id : QUEM_SAIU);
  const vazio = () => ({ aReceber: 0, aPagar: 0, acertos: 0 });
  const pares = new Map(membros.filter((m) => !m.eu).map((m) => [m.id, vazio()]));
  const par = (k) => {
    if (!pares.has(k)) pares.set(k, vazio());
    return pares.get(k);
  };
  const fora = { quantidade: 0, centavos: 0 };
  // Conta no gasto: quem está na Família e quem saiu, até o dia da saída
  const conta = (id, data) =>
    atuais.has(id) || (saiuEm.has(id) && (!data || data <= saiuEm.get(id)));

  function somar({ dono, valor, mes, data, participantes, quantidade = 1 }) {
    const pessoas = [...new Set([dono, ...(participantes ?? [])])].filter(
      (id) => id === dono || conta(id, data),
    );
    if (!eu || !pessoas.includes(eu) || pessoas.length < 2) return;
    const c = Math.round(Number(valor) * 100);
    const divisao = divisaoDoMes(divisoes, String(mes).slice(0, 7));
    const parte = (id) => Number(divisao?.partes[id] ?? 0);
    const total = pessoas.reduce((t, id) => t + parte(id), 0);
    if (!divisao) {
      fora.quantidade += quantidade;
      fora.centavos += c;
      return;
    }
    if (total <= 0) return;
    const de = (id) => (c * 100 * parte(id)) / total;
    if (dono === eu) {
      for (const id of pessoas) if (id !== eu) par(chave(id)).aReceber += de(id);
    } else {
      par(chave(dono)).aPagar += de(eu);
    }
  }

  for (const g of gastos) somar(g);
  for (const s of saidas)
    for (const g of s.gastos ?? [])
      somar({ ...g, dono: s.user_id, data: null, quantidade: Number(g.quantidade) || 1 });
  for (const a of acertos) {
    const v = Math.round(Number(a.valor) * 100) * 100;
    if (a.de === eu && a.para !== eu) par(chave(a.para)).acertos += v;
    else if (a.para === eu && a.de !== eu) par(chave(a.de)).acertos -= v;
  }

  // centésimos de centavo -> reais, sem "-0"
  const reais = (x) => (Math.round(x / 100) || 0) / 100;
  const lista = [...pares.entries()]
    .map(([k, p]) => {
      const membro = k !== QUEM_SAIU;
      return {
        chave: k,
        rotulo: membro ? nomes.get(k).nome : "Quem saiu da Família",
        membro,
        aReceber: reais(p.aReceber),
        aPagar: reais(p.aPagar),
        acertos: reais(p.acertos),
        saldo: reais(p.aReceber - p.aPagar + p.acertos),
      };
    })
    // Quem saiu só aparece se tem algum valor
    .filter((p) => p.membro || p.aReceber || p.aPagar || p.acertos)
    .sort(
      (a, b) =>
        Number(b.membro) - Number(a.membro) || a.rotulo.localeCompare(b.rotulo, "pt-BR"),
    );

  const combinadas = divisoes.filter((d) => d.combinada_em);
  return {
    temDivisao: combinadas.length > 0,
    // "AAAA-MM" do primeiro mês com divisão combinada: antes dele, nada conta
    desde: combinadas.reduce((m, d) => {
      const mes = d.valido_desde.slice(0, 7);
      return !m || mes < m ? mes : m;
    }, null),
    fora: { quantidade: fora.quantidade, valor: fora.centavos / 100 },
    pares: lista,
  };
}

// Os pares com conta em aberto
const emAberto = (saldo) => saldo.pares.filter((p) => Math.abs(p.saldo) >= ZERADO);

// Você tem conta em aberto com alguém?
export const temSaldoEmAberto = (saldo) => emAberto(saldo).length > 0;

// A frase do Início da Família, uma por pessoa com conta em aberto. brl: o
// formatador da tela (useMoeda), que esconde o valor com o olho fechado.
export function fraseDoSaldo(saldo, brl) {
  const abertos = emAberto(saldo);
  if (!abertos.length) return "Você está em dia com a casa.";
  return abertos
    .map((p) =>
      p.saldo > 0
        ? `${p.rotulo} deve ${brl(p.saldo)} a você.`
        : `Você deve ${brl(-p.saldo)} a ${p.membro ? p.rotulo : "quem saiu da Família"}.`,
    )
    .join(" ");
}

// O que já vem preenchido em "Registrar acerto": { de, para, valor }, com
// a pessoa da Família de maior conta em aberto. Sem nenhuma, vem você
// pagando, sem valor.
export function sugestaoDeAcerto(saldo, membros) {
  const eu = membros.find((m) => m.eu)?.id ?? "";
  const p = emAberto(saldo)
    .filter((x) => x.membro)
    .sort((a, b) => Math.abs(b.saldo) - Math.abs(a.saldo))[0];
  if (p)
    return p.saldo > 0
      ? { de: p.chave, para: eu, valor: p.saldo }
      : { de: eu, para: p.chave, valor: -p.saldo };
  return { de: eu, para: membros.find((m) => !m.eu)?.id ?? "", valor: null };
}

// "AAAA-MM-DD" de hoje, no fuso do computador
export const dataDeHoje = (hoje = new Date()) =>
  `${hoje.getFullYear()}-${p2(hoje.getMonth() + 1)}-${p2(hoje.getDate())}`;

// Texto do erro, ou "" se o acerto pode ir para o banco (que confere as
// mesmas regras). valor: número já lido (utils/numero.js); hoje: "AAAA-MM-DD"
export function validarAcerto({ de, para, valor, data }, eu, hoje) {
  if (!de || !para) return "Escolha quem pagou e quem recebeu.";
  if (de === para) return "Quem pagou e quem recebeu precisam ser pessoas diferentes.";
  if (de !== eu && para !== eu)
    return "Você só registra um acerto em que pagou ou recebeu.";
  if (valor == null || Number.isNaN(valor) || valor <= 0)
    return "Informe um valor maior que zero.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data ?? "")) return "Informe a data.";
  if (data > hoje) return "A data não pode ser depois de hoje.";
  return "";
}

// "Você pagou R$ 800,00 a Ana", "Ana pagou R$ 800,00 a você"
export function textoDoAcerto(acerto, membros, brl) {
  const nomes = nomesDosMembros(membros);
  const quem = (id, comeco) => {
    if (id && nomes.has(id))
      return nomes.get(id).eu ? (comeco ? "Você" : "você") : nomes.get(id).nome;
    if (id) return comeco ? "Quem saiu da Família" : "quem saiu da Família";
    return comeco ? "Alguém que apagou a conta" : "alguém que apagou a conta";
  };
  return `${quem(acerto.de, true)} pagou ${brl(acerto.valor)} a ${quem(acerto.para, false)}`;
}
