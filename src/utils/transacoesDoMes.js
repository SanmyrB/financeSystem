// A lista de um mês em Transações, a pessoal (pages/transactions.jsx) e a da
// Família (components/TransacoesDaFamilia.jsx).
import { diaMes, nomeDoMes } from "./datas";

// O que as leituras do mês devolvem: o que conta no mês (lista, a compra no
// crédito pelo mês em que a fatura vence) e o que tem data nele (porData).
// services/searchData.js (buscarTransacoes) e services/janelaDaFamilia.js
// (buscarJanelaDoMes).
export const SEM_DADOS = { lista: [], porData: [] };

// Compra no crédito de um mês anterior que conta neste, porque a fatura
// vence neste mês (utils/competencia.js). Sem mês, o lançamento não é
// compra no crédito.
export const deOutroMes = (l) => !!l.mes && l.mes !== l.data.slice(0, 7);

// A explicação do selo "fatura de ..." (title)
export const porQueContaNesteMes = (l) =>
  `Compra de ${diaMes(l.data)} que conta em ${nomeDoMes(l.mes)}, o mês em que a fatura vence`;
