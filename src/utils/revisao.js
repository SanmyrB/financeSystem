// ---------- Revisão da semana (no Início) ----------
//
// Fica pronta no domingo às 15h (horário de Brasília), junto com a virada
// da semana do ninho (momento, em utils/datas.js), e mostra a semana de domingo a
// sábado que acabou de fechar: quanto entrou, quanto saiu e a categoria
// cujo gasto mais se afastou da média das 4 semanas anteriores.
// Mesmas regras do resto do app (utils/metricas.js): investir não é gasto,
// e transferência e pagamento de fatura não entram.
import { momento, somarDias } from "./datas";
import { sobraDoMes } from "./metricas";
import { SEM_CATEGORIA } from "./categorias";
import { valor as num } from "./numero";

export const SEMANAS_COMPARADAS = 4;

// Datas da revisão de agora (fim exclusivo, como nas leituras do banco):
// inicio..fim é a semana revisada; antes..inicio, as semanas da comparação
export function semanaDaRevisao(agora = new Date()) {
  const { semana } = momento(agora);
  const inicio = somarDias(semana, -7);
  return {
    inicio,
    fim: semana,
    antes: somarDias(inicio, -7 * SEMANAS_COMPARADAS),
  };
}

// Na comparação entram só os gastos que variam de semana a semana. Os
// fixos (aluguel, escola) caem uma vez por mês e sempre "mudariam" muito;
// investimento não é gasto. Os dois continuam no total de "Saiu"/"Investiu".
const variaNaSemana = (l) =>
  l.tipo === "saida" &&
  l.categorias?.grupo !== "investimento" &&
  l.categorias?.grupo !== "fixo";

function gastosPorCategoria(lista) {
  const m = new Map();
  for (const l of lista.filter(variaNaSemana)) {
    const id = l.categoria_id ?? SEM_CATEGORIA;
    const c = m.get(id) ?? {
      nome: l.categorias?.nome || "Sem categoria",
      valor: 0,
    };
    c.valor += num(l.valor);
    m.set(id, c);
  }
  return m;
}

// desde: data do primeiro lançamento do espaço. Semana de antes dele não
// entra na média (quem começou há 2 semanas compara com 2, não com 4).
export function revisaoDaSemana(lancamentos, { inicio, fim, antes }, desde) {
  const daSemana = lancamentos.filter((l) => l.data >= inicio && l.data < fim);
  const anteriores = lancamentos.filter(
    (l) => l.data >= antes && l.data < inicio,
  );
  const primeiro =
    desde ?? lancamentos.reduce((m, l) => (!m || l.data < m ? l.data : m), null);

  // Semanas de comparação que terminam depois do primeiro lançamento
  const semanas = primeiro
    ? Array.from({ length: SEMANAS_COMPARADAS }, (_, i) =>
        somarDias(inicio, -7 * (i + 1)),
      ).filter((ini) => somarDias(ini, 7) > primeiro).length
    : 0;

  let categoria = null;
  if (semanas > 0) {
    const agora = gastosPorCategoria(daSemana);
    const antesDela = gastosPorCategoria(anteriores);
    for (const id of new Set([...agora.keys(), ...antesDela.keys()])) {
      const gasto = agora.get(id)?.valor ?? 0;
      const media = (antesDela.get(id)?.valor ?? 0) / semanas;
      const diferenca = gasto - media;
      if (
        Math.abs(diferenca) >= 0.01 &&
        (!categoria || Math.abs(diferenca) > Math.abs(categoria.diferenca))
      ) {
        const nome = (agora.get(id) ?? antesDela.get(id)).nome;
        categoria = { nome, gasto, media, diferenca };
      }
    }
  }

  const s = sobraDoMes(daSemana);
  return {
    entradas: s.entradas,
    saidas: s.gastos,
    investiu: s.aportes,
    quantidade: daSemana.length,
    semanas,
    categoria,
  };
}

const mes = (d) =>
  d.toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" });
const paraData = (dia) => new Date(`${dia}T12:00:00Z`);

// "13 a 19 de dezembro" ou "29 de novembro a 5 de dezembro"
export function rotuloDaSemana({ inicio, fim }) {
  const a = paraData(inicio);
  const b = paraData(somarDias(fim, -1));
  const diaA = a.getUTCDate();
  const diaB = b.getUTCDate();
  return mes(a) === mes(b)
    ? `${diaA} a ${diaB} de ${mes(b)}`
    : `${diaA} de ${mes(a)} a ${diaB} de ${mes(b)}`;
}
