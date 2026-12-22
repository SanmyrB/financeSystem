// ---------------------------------------------------------------------
// Regras do Orçamento na Família (pages/budget.jsx). A casa cuida só dos
// gastos: o realizado vem da janela (os gastos que cada pessoa divide,
// services/janelaDaFamilia.js), juntado pelo nome da categoria, e não há entradas,
// sobra nem benefícios.
// ---------------------------------------------------------------------
import { naCategoriaDaCasa, semCategoriaDaCasa } from "./compartilhamentos";

// A partir de quantas pessoas cada um só vê os gastos divididos com ele. O
// banco (familia_gastos, supabase/familia-janela.sql) devolve só os gastos
// de que a pessoa participa; com duas, todo gasto dividido é das duas.
export const PESSOAS_PARA_SO_O_DIVIDIDO = 3;

// familia: a Família dos espaços (hooks/useEspacos.js)
export const soODivididoComVoce = (familia) =>
  (familia?.membros?.length ?? 0) >= PESSOAS_PARA_SO_O_DIVIDIDO;

// A casa não tem benefícios: o VA e o VR são de cada pessoa
export const SEM_BENEFICIOS = [];

// Nem o grupo Entradas (secoes: montarSecoes de utils/orcamento.js)
export const gruposDaCasa = (secoes) =>
  secoes.filter((s) => s.chave !== "entrada");

// Os aportes de [inicio, fim) para as metas da casa (buscarAportesDaFamilia)
// no formato de lançamento, para entrarem em Investimentos
export function aportesComoLancamentos(aportes, inicio, fim) {
  return aportes
    .filter((a) => a.data >= inicio && a.data < fim)
    .map((a) => ({
      id: `aporte-${a.id}`,
      tipo: a.tipo,
      valor: Number(a.valor),
      meta_id: a.meta_id,
      data: a.data,
    }));
}

// O mês da casa no formato do Orçamento pessoal:
//  doMes: cada gasto na categoria da casa de mesmo nome, mais os aportes;
//  anteriores: o histórico, também pelas categorias da casa;
//  foraDaCasa: os gastos de nome que a casa não tem, que ficam fora dos
//  grupos ([{ chave, nome, valor }])
export function mesDaCasa({ gastos, historico, categorias, aportes, inicio, fim }) {
  const doMes = [
    ...naCategoriaDaCasa(gastos, categorias),
    ...aportesComoLancamentos(aportes, inicio, fim),
  ];
  return {
    doMes,
    anteriores: naCategoriaDaCasa(historico, categorias),
    foraDaCasa: semCategoriaDaCasa(doMes),
  };
}
