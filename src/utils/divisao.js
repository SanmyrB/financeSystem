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

// ---------- Saldo da casa e acerto (supabase/acerto-etapa-2.sql) ----------
//
// Entram os gastos da casa pagos com o dinheiro de alguém. Os pagos com
// conta ou cartão da Família ficam de fora: esse dinheiro já é da casa.
// Em cada mês, quanto cada um deveria pagar vem da divisão que vale no mês
// (pela data do gasto). Gasto de mês sem divisão combinada fica de fora, e
// a tela avisa quantos são.
//
//   saldo = pagou + acertos pagos - acertos recebidos - deveria
//   positivo: tem a receber; negativo: deve
//
// Quem saiu da Família ou apagou a conta entra numa linha só. As contas são
// em centésimos de centavo (inteiros): R$ 0,01 x 60% não se perde no caminho.
//
// gastos: lançamentos da Família (services/familia.js, buscarGastosDaCasa)
// acertos: [{ id, de, para, valor, data }] (buscarAcertos)
// membros: [{ id, nome, eu }]

export const QUEM_SAIU = AUTOR_SAIU;
// Abaixo de meio centavo, a conta está zerada
const ZERADO = 0.005;

export function saldoDaCasa({ gastos, divisoes, acertos }, membros) {
  const nomes = nomesDosMembros(membros);
  const chave = (id) => (id && nomes.has(id) ? id : QUEM_SAIU);
  const contas = new Map(membros.map((m) => [m.id, { deveria: 0, pagou: 0, acertos: 0 }]));
  const conta = (k) => {
    if (!contas.has(k)) contas.set(k, { deveria: 0, pagou: 0, acertos: 0 });
    return contas.get(k);
  };
  const centavos = (v) => Math.round(Number(v) * 100);
  const fora = { quantidade: 0, centavos: 0 };

  for (const l of gastos) {
    if (!ehGastoDaCasa(l) || !pagoComDinheiroProprio(l)) continue;
    const c = centavos(l.valor);
    const divisao = divisaoDoMes(divisoes, String(l.data).slice(0, 7));
    if (!divisao) {
      fora.quantidade++;
      fora.centavos += c;
      continue;
    }
    conta(chave(l.pago_por)).pagou += c * 100;
    for (const [id, parte] of Object.entries(divisao.partes))
      conta(chave(id)).deveria += c * Number(parte);
  }
  for (const a of acertos) {
    const v = centavos(a.valor) * 100;
    conta(chave(a.de)).acertos += v;
    conta(chave(a.para)).acertos -= v;
  }

  // centésimos de centavo -> reais, sem "-0"
  const reais = (x) => (Math.round(x / 100) || 0) / 100;
  const ordem = (p) => (p.eu ? 0 : p.membro ? 1 : 2);
  const pessoas = [...contas.entries()]
    .map(([k, c]) => {
      const membro = k !== QUEM_SAIU;
      const eu = membro && nomes.get(k).eu;
      return {
        chave: k,
        rotulo: eu ? "Você" : membro ? nomes.get(k).nome : "Quem saiu da Família",
        eu,
        membro,
        deveria: reais(c.deveria),
        pagou: reais(c.pagou),
        acertos: reais(c.acertos),
        saldo: reais(c.pagou + c.acertos - c.deveria),
      };
    })
    // Quem saiu só aparece se tem algum valor
    .filter((p) => p.membro || p.deveria || p.pagou || p.acertos)
    .sort((a, b) => ordem(a) - ordem(b) || a.rotulo.localeCompare(b.rotulo, "pt-BR"));

  return {
    temDivisao: divisoes.some((d) => d.combinada_em),
    fora: { quantidade: fora.quantidade, valor: fora.centavos / 100 },
    pessoas,
  };
}

// Com quem a conta de quem está vendo fecha, quando é uma pessoa só da
// Família: { eu, outra, deve } (deve: true se eu devo). null nos outros casos.
function contraparte(saldo) {
  const eu = saldo.pessoas.find((p) => p.eu);
  if (!eu || Math.abs(eu.saldo) < ZERADO) return null;
  const deve = eu.saldo < 0;
  const outras = saldo.pessoas.filter(
    (p) => !p.eu && (deve ? p.saldo >= ZERADO : p.saldo <= -ZERADO),
  );
  return outras.length === 1 && outras[0].membro
    ? { eu, outra: outras[0], deve }
    : null;
}

// A frase do Início da Família. brl: o formatador da tela (useMoeda), que
// esconde o valor quando o olho está fechado.
export function fraseDoSaldo(saldo, brl) {
  const eu = saldo.pessoas.find((p) => p.eu);
  if (!eu) return "";
  if (Math.abs(eu.saldo) < ZERADO) return "Você está em dia com a casa.";
  const c = contraparte(saldo);
  if (eu.saldo < 0)
    return c
      ? `Você deve ${brl(-eu.saldo)} a ${c.outra.rotulo}.`
      : `Você deve ${brl(-eu.saldo)}.`;
  return c
    ? `${c.outra.rotulo} deve ${brl(eu.saldo)} a você.`
    : `Você tem ${brl(eu.saldo)} a receber.`;
}

// O que já vem preenchido em "Registrar acerto": { de, para, valor }.
// Sem uma contraparte só, vem você pagando, sem valor.
export function sugestaoDeAcerto(saldo, membros) {
  const c = contraparte(saldo);
  if (c)
    return c.deve
      ? { de: c.eu.chave, para: c.outra.chave, valor: -c.eu.saldo }
      : { de: c.outra.chave, para: c.eu.chave, valor: c.eu.saldo };
  const eu = membros.find((m) => m.eu)?.id ?? "";
  const outra = membros.find((m) => !m.eu)?.id ?? "";
  return { de: eu, para: outra, valor: null };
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
