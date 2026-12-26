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
import { AUTOR_SAIU, nomesDosMembros } from "./membros";
import {
  diaEmBrasilia,
  diaMes,
  mesPorExtenso,
  nomeDoMes,
  somarMeses,
} from "./datas";
import { MEIO_CENTAVO } from "./numero";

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

// Partes proporcionais à renda, em múltiplos de PASSO_DA_RENDA, somando
// 100. Redondas de propósito: a parte combinada fica visível para a
// Família, e a proporção exata revelaria a renda de cada um.
// rendas: { id: número } (as rendas não são guardadas). Devolve null se
// faltar alguma renda, se alguma for negativa ou se todas forem zero.
const PASSO_DA_RENDA = 5;

export function partesPelaRenda(rendas) {
  const passo = PASSO_DA_RENDA;
  const ids = Object.keys(rendas);
  const valores = ids.map((id) => rendas[id]);
  if (
    !ids.length ||
    valores.some((v) => typeof v !== "number" || !Number.isFinite(v) || v < 0)
  )
    return null;
  const total = valores.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  // Em "pedaços" de 5%: 20 pedaços. Cada um leva o piso do que lhe cabe, e
  // os pedaços que sobram vão para quem ficou mais perto do próximo (no
  // empate, para quem ganha mais).
  const pedacos = Math.round(100 / passo);
  const exatos = valores.map((v) => (v / total) * pedacos);
  const partes = exatos.map((e) => Math.floor(e + 1e-9));
  let faltam = pedacos - partes.reduce((a, b) => a + b, 0);
  const ordem = ids
    .map((_, i) => i)
    .sort(
      (a, b) =>
        exatos[b] - partes[b] - (exatos[a] - partes[a]) ||
        valores[b] - valores[a],
    );
  for (const i of ordem) {
    if (faltam <= 0) break;
    partes[i] += 1;
    faltam -= 1;
  }
  return Object.fromEntries(ids.map((id, i) => [id, partes[i] * passo]));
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

// A divisão combinada por último é a que vale daqui em diante, qualquer que
// seja o mês em que começa (a mesma regra de divisaoDoMes, sem o mês).
// null se nenhuma foi combinada.
export function combinadaPorUltimo(divisoes) {
  let ultima = null;
  for (const d of divisoes)
    if (d.combinada_em && (!ultima || d.combinada_em > ultima.combinada_em))
      ultima = d;
  return ultima;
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

// ---------- Saldo da casa e acerto (modelo 2, supabase/familia-janela.sql) ----------
//
// Cada gasto dividido (a janela, services/janelaDaFamilia.js) foi pago por quem o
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

// Abaixo de meio centavo, a conta está zerada ("em dia")
export const ZERADO = MEIO_CENTAVO;

export function saldoPorPar({ gastos, saidas = [], divisoes, acertos }, membros) {
  const nomes = nomesDosMembros(membros);
  const eu = membros.find((m) => m.eu)?.id;
  const atuais = new Set(membros.map((m) => m.id));
  // Último dia de quem saiu (quem saiu e voltou continua na lista)
  const saiuEm = new Map();
  for (const s of saidas) {
    // O dia em que a pessoa saiu, em Brasília
    const dia = diaEmBrasilia(s.saiu_em);
    if (!saiuEm.has(s.user_id) || dia > saiuEm.get(s.user_id)) saiuEm.set(s.user_id, dia);
  }
  const chave = (id) => (id && atuais.has(id) ? id : AUTOR_SAIU);
  const vazio = () => ({ aReceber: 0, aPagar: 0, acertos: 0 });
  const pares = new Map(membros.filter((m) => !m.eu).map((m) => [m.id, vazio()]));
  const par = (k) => {
    if (!pares.has(k)) pares.set(k, vazio());
    return pares.get(k);
  };
  const fora = { quantidade: 0, centavos: 0 };
  // Quantos gastos e acertos entraram na conta (zero: a casa ainda não tem
  // nada no saldo, e a tela mostra o caminho para o primeiro acerto)
  let entraram = 0;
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
    entraram += quantidade;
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
    if (a.de === eu && a.para !== eu) {
      par(chave(a.para)).acertos += v;
      entraram += 1;
    } else if (a.para === eu && a.de !== eu) {
      par(chave(a.de)).acertos -= v;
      entraram += 1;
    }
  }

  // centésimos de centavo -> reais, sem "-0"
  const reais = (x) => (Math.round(x / 100) || 0) / 100;
  const lista = [...pares.entries()]
    .map(([k, p]) => {
      const membro = k !== AUTOR_SAIU;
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
    entraram,
    pares: lista,
  };
}

// A casa com a divisão combinada e nada no saldo ainda (nenhum gasto nem
// acerto entrou): o que fazer para ver o primeiro acerto (prévia 23 do
// plano de ação). A divisão não vale para meses passados, por isso o
// caminho é importar o extrato desde o mês em que ela começa.
// saldo: saldoPorPar; mesAtual: "AAAA-MM". null quando já há conta.
// { frase, linha, passos, desde: "01/12", fora: "" ou a frase dos gastos de antes }
export function primeiroAcerto(saldo, mesAtual) {
  if (!saldo?.temDivisao || saldo.entraram > 0) return null;
  const mes = mesPorExtenso(saldo.desde);
  const desde = diaMes(`${saldo.desde}-01`);
  if (saldo.desde > mesAtual)
    return {
      frase: `O acerto começa em ${mes}, quando a divisão combinada passa a valer.`,
      linha: `Os gastos da casa a partir de ${desde} aparecem aqui sozinhos.`,
      passos: false,
      desde,
      fora: "",
    };
  const extrato =
    saldo.desde === mesAtual ? "o extrato deste mês" : `o extrato desde ${mes}`;
  const n = saldo.fora.quantidade;
  let fora = "";
  if (n === 1)
    fora = `O gasto de antes de ${mes} não entra: ainda não havia divisão combinada.`;
  else if (n > 1)
    fora = `Os ${n} gastos de antes de ${mes} não entram: ainda não havia divisão combinada.`;
  return {
    frase: "O primeiro acerto aparece quando entrar o primeiro gasto da casa.",
    linha: `A divisão combinada vale desde ${mes}. Para ver ainda hoje quem passa quanto para quem, cada um importa ${extrato} no próprio espaço:`,
    passos: true,
    desde,
    fora,
  };
}

// Quem da casa passou o mês anterior sem lançar nenhum gasto dividido
// (prévia 24, item 5.7 do plano de ação): uma linha por pessoa no quadro do
// acerto, durante todo o mês seguinte. Conta pela data da compra. Só entra
// quem está na Família e tinha parte na divisão daquele mês. Com mais de
// duas pessoas, cada uma só recebe os gastos de que participa: a frase
// diz "com você". Sem pronome (ele/ela): o app não sabe.
// gastos: [{ dono, data }] (gastoDaJanela); hoje: "AAAA-MM-DD".
// [{ id, titulo, detalhe }]
export function quemNaoLancou({ gastos, divisoes }, membros, hoje) {
  const mes = somarMeses(hoje.slice(0, 7), -1);
  const divisao = divisaoDoMes(divisoes, mes);
  if (!divisao) return [];
  const eu = membros.find((m) => m.eu)?.id;
  const pessoas = membros.filter((m) => m.id in divisao.partes);
  if (pessoas.length < 2 || !pessoas.some((m) => m.id === eu)) return [];
  const lancaram = new Set(
    gastos
      .filter((g) => String(g.data ?? "").slice(0, 7) === mes)
      .map((g) => g.dono),
  );
  const faltam = pessoas.filter((m) => !lancaram.has(m.id));
  if (!faltam.length) return [];
  const noMes = nomeDoMes(mes);
  if (faltam.length === pessoas.length)
    return [
      {
        id: "ninguem",
        titulo: `Ninguém lançou gasto da casa em ${noMes}.`,
        detalhe: "Se alguém pagou uma conta da casa no mês, ela ainda não está no acerto.",
      },
    ];
  const nomes = nomesDosMembros(membros);
  const comVoce = pessoas.length > 2 ? " com você" : "";
  // As outras pessoas primeiro; você por último
  return faltam
    .sort((a, b) => Number(a.id === eu) - Number(b.id === eu))
    .map((m) =>
      m.id === eu
        ? {
            id: m.id,
            titulo: `Você não lançou nenhum gasto da casa em ${noMes}.`,
            detalhe:
              "Se pagou alguma conta da casa no mês, importe o extrato em “Eu”, em Transações.",
          }
        : {
            id: m.id,
            titulo: `${nomes.get(m.id).nome} não lançou nenhum gasto da casa${comVoce} em ${noMes}.`,
            detalhe: "Se pagou alguma conta da casa no mês, ela ainda não está no acerto.",
          },
    );
}

// Os pares com conta em aberto
const emAberto = (saldo) => saldo.pares.filter((p) => Math.abs(p.saldo) >= ZERADO);

// Você tem conta em aberto com alguém?
export const temSaldoEmAberto = (saldo) => emAberto(saldo).length > 0;

// A frase do Início da Família, uma por pessoa com conta em aberto. brl: o
// formatador da tela (useMoeda), que esconde o valor com o olho fechado.
// Diz o que fazer para acertar, sem "deve": a conversa sobre dinheiro do
// casal soa como ajuste, não como cobrança.
export function fraseDoSaldo(saldo, brl) {
  const abertos = emAberto(saldo);
  if (!abertos.length) return "Você está em dia com a casa.";
  return abertos
    .map((p) =>
      p.saldo > 0
        ? `Para acertar, ${p.rotulo} passa ${brl(p.saldo)} para você.`
        : `Para acertar, passe ${brl(-p.saldo)} para ${p.membro ? p.rotulo : "quem saiu da Família"}.`,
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
