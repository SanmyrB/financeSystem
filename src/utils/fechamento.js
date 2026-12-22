// ---------------------------------------------------------------------
// Fechamento do mês: nos primeiros dias do mês, o Início lembra como o
// mês anterior fechou. Assim o fim do mês vira um momento (bom, quando
// sobrou) em vez de passar em branco. Só no espaço pessoal.
// ---------------------------------------------------------------------
import { maiuscula } from "./texto";

export const DIAS_DO_FECHAMENTO = 7;

// A frase aparece do dia 1 ao dia 7
export const mostrarFechamento = (hoje = new Date()) =>
  hoje.getDate() <= DIAS_DO_FECHAMENTO;

// r: resumo() do mês anterior (utils/metricas.js); nome: "novembro"; brl:
// o formatador da tela (useMoeda), que esconde o valor com o olho fechado.
// null se o mês não teve lançamento.
export function fraseDoFechamento(r, nome, brl) {
  if (!r || (!r.entradas && !r.saidas && !r.investiu)) return null;
  const Mes = maiuscula(nome);
  const guardou = r.investiu > 0 ? `, e você guardou ${brl(r.investiu)}` : "";
  if (r.sobra > 0) return `${Mes} fechou com ${brl(r.sobra)} de sobra${guardou}.`;
  if (r.sobra < 0)
    return `Em ${nome}, saiu ${brl(-r.sobra)} a mais do que entrou${guardou}.`;
  return `${Mes} fechou empatado: entrou o mesmo que saiu${guardou}.`;
}
