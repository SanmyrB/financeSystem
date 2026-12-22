// ---------------------------------------------------------------------
// Valores em reais: o único lugar que formata dinheiro no app.
//
// As telas não usam estas funções direto: usam o hook useMoeda
// (hooks/useMoeda.js), que troca o valor por VALOR_OCULTO quando a pessoa
// toca no olho do cabeçalho. Estas ficam para o que mostra o valor de
// verdade mesmo com o olho fechado: a configuração inicial (fora do app,
// sem o olho) e o que é calculado do que a pessoa está digitando, como o
// valor de cada parcela. Os arquivos do Exportar não passam por aqui.
// ---------------------------------------------------------------------
import { valor as num } from "./numero";

// Espaço que não quebra entre "R$" e os pontos (como no valor de verdade)
export const VALOR_OCULTO = "R$\u00a0••••••";

// 1234.5 -> "R$ 1.234,50" | null, "" ou "abc" -> "R$ 0,00"
export const brl = (v) =>
  num(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// R$ com até 8 casas (preço de cripto e de cota)
export const preco = (v) =>
  num(v).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: num(v) < 1 ? 8 : 2,
  });

// Eixo dos gráficos: 1500 -> "1,5 mil"
export const compacto = (v) =>
  num(v).toLocaleString("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  });

const esconder = () => VALOR_OCULTO;
const esconderEixo = () => "•••";

// As funções que as telas usam, conforme o olho
export function formatadores(oculto) {
  return oculto
    ? { oculto, brl: esconder, preco: esconder, compacto: esconderEixo }
    : { oculto, brl, preco, compacto };
}
