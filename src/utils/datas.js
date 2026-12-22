// ---------------------------------------------------------------------
// Datas e meses. Dias são "AAAA-MM-DD" e meses "AAAA-MM", como no banco;
// momento é o timestamp do banco (criado_em, excluido_em...).
//
// "Hoje" é o dia no relógio do computador, menos onde a regra é de
// Brasília (a semana do app, que vira no domingo às 15h, e o dia em que
// alguém saiu da Família): essas usam FUSO.
// ---------------------------------------------------------------------

export const DIA_MS = 24 * 60 * 60 * 1000;
export const FUSO = "America/Sao_Paulo";

const p2 = (n) => String(n).padStart(2, "0");

// ---------- Hoje ----------

// "AAAA-MM-DD" de d, no fuso do computador
export const hojeISO = (d = new Date()) =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

// "AAAA-MM" de d, no fuso do computador
export const mesDeHoje = (d = new Date()) => hojeISO(d).slice(0, 7);

// ---------- Contas com meses e dias ----------

// mes de 1 a 12
export const diasNoMes = (ano, mes) => new Date(ano, mes, 0).getDate();

// (2026, 11, 3) -> { ano: 2027, mes: 2 }; n pode ser negativo
export function somarMes(ano, mes, n) {
  const t = ano * 12 + (mes - 1) + n;
  return { ano: Math.floor(t / 12), mes: (t % 12) + 1 };
}

// ("2026-11", 3) -> "2027-02"
export function somarMeses(aaaaMm, n) {
  const [ano, mes] = aaaaMm.split("-").map(Number);
  const s = somarMes(ano, mes, n);
  return `${s.ano}-${p2(s.mes)}`;
}

// ("2026-12-30", 3) -> "2027-01-02"
export function somarDias(dia, n) {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

// Dias de calendário de um dia até o outro ("2026-12-10" a "2026-12-15": 5)
export const diasEntre = (de, ate) =>
  Math.round((new Date(ate + "T12:00") - new Date(de + "T12:00")) / DIA_MS);

// Meses de um até o outro ("2026-11" a "2027-02": 3). Aceita "AAAA-MM-DD"
// (o dia não conta).
export function mesesEntre(de, ate) {
  const indice = (iso) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));
  return indice(ate) - indice(de);
}

// (2026, 11) -> "2026-11-01" (o banco guarda o mês sempre no dia 1)
export const mesParaData = (ano, mes) => `${ano}-${p2(mes)}-01`;

// O mês inteiro: { inicio, fim }, com fim exclusivo (o dia 1 do seguinte)
export function periodoDoMes(ano, mes) {
  const seguinte = somarMes(ano, mes, 1);
  return {
    inicio: mesParaData(ano, mes),
    fim: mesParaData(seguinte.ano, seguinte.mes),
  };
}

// Os n meses antes de ano/mes: { inicio, fim }, com fim exclusivo (o dia 1
// de ano/mes)
export function janelaHistorico(ano, mes, n) {
  const antes = somarMes(ano, mes, -n);
  return {
    inicio: mesParaData(antes.ano, antes.mes),
    fim: mesParaData(ano, mes),
  };
}

// ---------- Textos ----------

const MESES_CURTOS = [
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

// "2026-11-05" -> "05/11/2026" | vazio -> "—"
export const dataBR = (iso) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—";

// "2026-11-05" -> "05/11" | vazio -> "—"
export const diaMes = (iso) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "—";

// "2026-11" ou "2026-11-05" -> "nov/2026" | vazio -> "—"
export const mesAno = (iso) =>
  iso ? `${MESES_CURTOS[Number(iso.slice(5, 7)) - 1]}/${iso.slice(0, 4)}` : "—";

// "2026-11" -> "nov"
export const nomeMes = (iso) => MESES_CURTOS[Number(iso.slice(5, 7)) - 1];

// "2027-01" -> "janeiro" (ou "jan." com curto)
export function nomeDoMes(aaaaMm, curto = false) {
  const [ano, mes] = aaaaMm.split("-").map(Number);
  return new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", {
    month: curto ? "short" : "long",
  });
}

// "2027-01" ou "2027-01-15" -> "janeiro de 2027"
export const mesPorExtenso = (iso) =>
  `${nomeDoMes(iso.slice(0, 7))} de ${iso.slice(0, 4)}`;

// Momento do banco no dia do computador: "17/12/2026"
export const dataDoMomento = (momento) =>
  new Date(momento).toLocaleDateString("pt-BR");

// Momento do banco no dia do computador: "17/12"
export const diaMesDoMomento = (momento) =>
  new Date(momento).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });

// ---------- Em Brasília ----------

// "AAAA-MM-DD" do momento, em Brasília
export const diaEmBrasilia = (momento) =>
  new Date(momento).toLocaleDateString("sv-SE", { timeZone: FUSO });

// A semana do app (ninho do Renato e revisão da semana) vai de domingo a
// sábado e vira no domingo às 15h de Brasília
export const HORA_DA_VIRADA = 15;

const DIAS_EM_INGLES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FORMATO = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});

// O dia (AAAA-MM-DD) em Brasília e o domingo em que a semana dele começou
export function momento(agora = new Date()) {
  const p = Object.fromEntries(
    FORMATO.formatToParts(agora).map((x) => [x.type, x.value]),
  );
  const dia = `${p.year}-${p.month}-${p.day}`;
  const diaDaSemana = DIAS_EM_INGLES.indexOf(p.weekday);
  // Domingo antes das 15h ainda é a semana que começou no domingo anterior
  const voltar =
    diaDaSemana === 0 && Number(p.hour) < HORA_DA_VIRADA ? 7 : diaDaSemana;
  return { dia, semana: somarDias(dia, -voltar) };
}
