import { derivada, leituraFixa, leituraQueEspera } from "./cache";
import {
  buscarGastosEntre,
  buscarLancamentos,
  buscarLancamentosDoMes,
  buscarLimitesDeData,
  buscarSaldoAte,
} from "./searchData";
import {
  buscarJanelaDoMes,
  buscarJanelaEntre,
  buscarJanelaPorData,
  buscarLimitesDaJanela,
} from "./janelaDaFamilia";
import { buscarHistorico, buscarRealizado } from "./searchCategory";

// ---------------------------------------------------------------------
// De onde o Início e o Orçamento leem os números (com hooks/useLeitura.js).
// No espaço pessoal, dos lançamentos; na Família, da janela: os gastos que
// cada pessoa divide com a casa (services/janelaDaFamilia.js), sem saldo de contas.
//
//   doMes(inicio, fim)       { lista, porData } do mês (Início)
//   realizado(inicio, fim)   a lista do mês (Orçamento)
//   saldo(fim)               { total, porCarteira } no fim do mês
//   gastosEntre(inicio, fim) os gastos que contam no período (ritmo)
//   historico(inicio, fim)   os meses antes (mediana do Orçamento)
//   limites()                { min, max } para navegar entre os meses
//   daSemana(inicio, fim)    pela data da compra (revisão da semana)
//   daCasa                   só os gastos divididos com a casa, sem entradas
// ---------------------------------------------------------------------

export const PESSOAL = {
  doMes: buscarLancamentosDoMes,
  realizado: buscarRealizado,
  saldo: buscarSaldoAte,
  gastosEntre: buscarGastosEntre,
  historico: buscarHistorico,
  limites: buscarLimitesDeData,
  daSemana: buscarLancamentos,
  daCasa: false,
};

export const DA_FAMILIA = {
  doMes: buscarJanelaDoMes,
  realizado: derivada(buscarJanelaDoMes, (doMes) => doMes.lista),
  saldo: leituraFixa({ total: 0, porCarteira: {} }),
  gastosEntre: buscarJanelaEntre,
  historico: buscarJanelaEntre,
  limites: buscarLimitesDaJanela,
  daSemana: buscarJanelaPorData,
  daCasa: true,
};

// Enquanto os espaços carregam, ainda não se sabe de onde ler
const ESPERANDO_OS_ESPACOS = {
  doMes: leituraQueEspera,
  realizado: leituraQueEspera,
  saldo: leituraQueEspera,
  gastosEntre: leituraQueEspera,
  historico: leituraQueEspera,
  limites: leituraQueEspera,
  daSemana: leituraQueEspera,
  daCasa: false,
};

// espacos: o que pages/home.jsx passa pelo Outlet (hooks/useEspacos.js)
export function fontesDoEspaco(espacos) {
  if (espacos?.carregando) return ESPERANDO_OS_ESPACOS;
  return espacos?.naFamilia ? DA_FAMILIA : PESSOAL;
}
