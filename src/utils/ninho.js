// ---------- O ninho do Renato (gamificação do olhar) ----------
//
// O comportamento premiado é olhar: abrir o Início conta, uma vez por dia.
// Cada dia com olhada é uma bolinha de barro no ninho do Renato, o
// joão-de-barro. A semana vai de domingo às 15h até o domingo seguinte às
// 15h (horário de Brasília) e conta quando a pessoa olha em pelo menos 3
// dias diferentes. Semanas contadas uma atrás da outra formam a sequência.
// Nada disso olha valor ou gasto, e semana perdida não tira barro do ninho.
//
// O estado fica no cadastro do login (user_metadata.ninho), como a marca do
// tutorial. Esse cadastro vai dentro do token da sessão, então aqui só entra
// o resumo: os dias da semana atual e os contadores, nunca o histórico.

export const CAMPO = "ninho";
// Jogo desligado em Configurações: o card some do Início e as olhadas param
// de contar. O barro já juntado continua salvo em CAMPO.
export const CAMPO_DESLIGADO = "ninho_desligado";

export const jogoLigado = (session) =>
  !session?.user?.user_metadata?.[CAMPO_DESLIGADO];
export const DIAS_POR_SEMANA = 3;
export const BARRO_POR_NINHO = 40;
// A semana vira no domingo, a esta hora de Brasília
export const HORA_DA_VIRADA = 15;

// Quantas bolinhas cada etapa do ninho pede (dentro de um ninho de 40):
// 3 dias (cerca de uma semana) e 13 dias (cerca de um mês, com 3 por semana)
const ETAPAS = [
  { etapa: "base", a_partir: 3 },
  { etapa: "paredes", a_partir: 13 },
];

const FUSO = "America/Sao_Paulo";
const DIAS_DA_SEMANA = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FORMATO = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export function somarDias(dia, n) {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

// O dia (AAAA-MM-DD) em Brasília e o domingo em que a semana dele começou
export function momento(agora = new Date()) {
  const p = Object.fromEntries(
    FORMATO.formatToParts(agora).map((x) => [x.type, x.value]),
  );
  const dia = `${p.year}-${p.month}-${p.day}`;
  const diaDaSemana = DIAS_DA_SEMANA.indexOf(p.weekday);
  // Domingo antes das 15h ainda é a semana que começou no domingo anterior
  const voltar =
    diaDaSemana === 0 && Number(p.hour) < HORA_DA_VIRADA ? 7 : diaDaSemana;
  return { dia, semana: somarDias(dia, -voltar) };
}

const inteiro = (n) => (Number.isInteger(n) && n >= 0 ? n : 0);

// O que veio do cadastro, conferido campo a campo (pode ter sido editado à
// mão, ou nem existir). null: a pessoa ainda não olhou nenhuma vez.
export function lerNinho(salvo) {
  if (!salvo || typeof salvo !== "object" || !DATA.test(salvo.semana ?? "")) {
    return null;
  }
  const dias = Array.isArray(salvo.dias)
    ? [...new Set(salvo.dias.filter((d) => DATA.test(d ?? "")))].slice(0, 7)
    : [];
  return {
    v: 1,
    semana: salvo.semana,
    dias,
    ultimo: DATA.test(salvo.ultimo ?? "") ? salvo.ultimo : null,
    barro: inteiro(salvo.barro),
    seguidas: inteiro(salvo.seguidas),
    semanas: inteiro(salvo.semanas),
  };
}

// Registra a olhada de agora. mudou: false quando hoje já tinha contado
// (aí não há o que gravar).
export function registrarOlhada(salvo, agora = new Date()) {
  const { dia, semana } = momento(agora);
  let ninho = lerNinho(salvo) ?? {
    v: 1,
    semana,
    dias: [],
    ultimo: null,
    barro: 0,
    seguidas: 0,
    semanas: 0,
  };

  if (ninho.semana !== semana) {
    // A sequência continua só se a semana anterior, e não uma mais antiga,
    // chegou aos 3 dias
    const continua =
      ninho.semana === somarDias(semana, -7) &&
      ninho.dias.length >= DIAS_POR_SEMANA;
    ninho = { ...ninho, semana, dias: [], seguidas: continua ? ninho.seguidas : 0 };
  }

  if (ninho.dias.includes(dia)) return { ninho, mudou: false };

  const dias = [...ninho.dias, dia];
  const contou = dias.length === DIAS_POR_SEMANA ? 1 : 0;
  return {
    ninho: {
      ...ninho,
      dias,
      ultimo: dia,
      // O domingo pode entrar em duas semanas (antes e depois das 15h), mas
      // a bolinha de barro é uma só por dia
      barro: ninho.ultimo === dia ? ninho.barro : ninho.barro + 1,
      seguidas: ninho.seguidas + contou,
      semanas: ninho.semanas + contou,
    },
    mudou: true,
  };
}

// Como o ninho está: etapa do desenho, ninhos já prontos e as bolinhas do
// ninho atual. "pronto" dura o dia em que o ninho fecha; na próxima
// bolinha o Renato começa outro.
export function etapaDoNinho(barro = 0) {
  const prontos = Math.floor(barro / BARRO_POR_NINHO);
  const atual = barro % BARRO_POR_NINHO;
  if (atual === 0 && prontos > 0) {
    return { etapa: "pronto", prontos, bolinhas: BARRO_POR_NINHO };
  }
  const etapa = ETAPAS.reduce(
    (achada, e) => (atual >= e.a_partir ? e.etapa : achada),
    "galho",
  );
  return { etapa, prontos, bolinhas: atual };
}
