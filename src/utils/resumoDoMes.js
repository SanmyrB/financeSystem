// ---------------------------------------------------------------------
// Frases e regras do resumo do mês, no Início (pages/dashboard.jsx), e o
// "resta/passou" do orçado, que o Início e o Orçamento escrevem igual.
// r: resumo() do mês (utils/metricas.js). mostrar: o formatador da tela
// (hooks/useMoeda.js), que esconde o valor com o olho fechado.
// ---------------------------------------------------------------------
import { maiuscula } from "./texto";
import { mesParaData, mesPorExtenso, nomeDoMes } from "./datas";

// O "normal" de um gasto é a mediana dos 6 meses antes do mês: na previsão
// e no ritmo do Início e na mediana de cada categoria do Orçamento
export const MESES_DO_HISTORICO = 6;

// "AAAA-MM" do mês escolhido
const aaaaMm = ({ ano, mes }) => mesParaData(ano, mes).slice(0, 7);

// O mês escolhido em relação a hoje: "passado", "atual" ou "futuro" (muda
// o tempo do verbo nas frases)
export function tempoDoMes({ ano, mes }, hoje = new Date()) {
  const a = ano * 12 + mes;
  const b = hoje.getFullYear() * 12 + hoje.getMonth() + 1;
  if (a < b) return "passado";
  return a > b ? "futuro" : "atual";
}

// O nome do mês nas frases: "dezembro", ou "dezembro de 2025" quando o ano
// não é o de hoje
export function mesDaFrase(periodo, hoje = new Date()) {
  return periodo.ano === hoje.getFullYear()
    ? nomeDoMes(aaaaMm(periodo))
    : mesPorExtenso(aaaaMm(periodo));
}

// "Dezembro de 2026", em letra pequena acima da frase grande
export const rotuloDoMes = (periodo) => maiuscula(mesPorExtenso(aaaaMm(periodo)));

// A frase principal do Início: quanto sobra (ou falta) no mês
export function fraseDaSobra({ r, tempo, mes, vazio, mostrar }) {
  if (vazio)
    return tempo === "passado"
      ? `Nenhum lançamento em ${mes}.`
      : `Nenhum lançamento em ${mes} ainda.`;
  if (tempo === "futuro")
    return r.saidas > 0
      ? `${maiuscula(mes)} já tem ${mostrar(r.saidas)} em saídas.`
      : `${maiuscula(mes)} já tem ${mostrar(r.entradas)} em entradas.`;
  if (r.sobra > 0)
    return `${tempo === "passado" ? "Sobraram" : "Sobram"} ${mostrar(r.sobra)} em ${mes}.`;
  if (r.sobra < 0)
    return `Em ${mes}, saiu ${mostrar(-r.sobra)} a mais do que entrou.`;
  return `Em ${mes}, entrou o mesmo que saiu.`;
}

// Na Família, que cuida só dos gastos da casa (sem entradas): quanto
// saiu no mês, no lugar da sobra
export function fraseDosGastos({ r, tempo, mes, vazio, mostrar }) {
  if (vazio || r.saidas <= 0)
    return tempo === "passado"
      ? `Nenhum gasto da casa em ${mes}.`
      : `Nenhum gasto da casa em ${mes} ainda.`;
  if (tempo === "futuro")
    return `${maiuscula(mes)} já tem ${mostrar(r.saidas)} em gastos da casa.`;
  return tempo === "passado"
    ? `Os gastos da casa somaram ${mostrar(r.saidas)} em ${mes}.`
    : `Os gastos da casa somam ${mostrar(r.saidas)} em ${mes} até agora.`;
}

// Como o mês deve fechar (só no mês atual; p: previsaoDaSobra de
// utils/previsao.js)
export function fraseDaPrevisao(p, mostrar) {
  const fecha = (v) =>
    v >= 0 ? `fecha com ${mostrar(v)}` : `fecha ${mostrar(-v)} no vermelho`;
  let texto = `Pagando só os fixos que faltam, o mês ${fecha(p.sobra)}.`;
  if (p.comOrcado != null)
    texto += ` Com os gastos variáveis até o orçado, ${fecha(p.comOrcado)}.`;
  return texto;
}

export function fraseDosAportes(r, mostrar) {
  return r.sobraDepois >= 0
    ? `Depois do que você guardou, ficam ${mostrar(r.sobraDepois)}.`
    : `Depois do que você guardou, faltam ${mostrar(-r.sobraDepois)}.`;
}

// O mês vai fechar no vermelho? Então a frase vem com uma ação, para a
// notícia ruim não afastar a pessoa do app
export const previsaoNoVermelho = (p) =>
  !!p && (p.sobra < 0 || (p.comOrcado != null && p.comOrcado < 0));

// O texto do resumo: a frase grande, a linha de baixo e se a página chama
// para o Orçamento. Na Família não há aportes nem previsão: a linha de
// baixo diz de onde vêm os gastos.
export function textoDoResumo({ r, previsao, tempo, mes, vazio, mostrar, naFamilia }) {
  const dados = { r, tempo, mes, vazio, mostrar };
  const linhaDeBaixo = [
    !naFamilia && !vazio && r.investiu > 0 ? fraseDosAportes(r, mostrar) : "",
    previsao ? fraseDaPrevisao(previsao, mostrar) : "",
    naFamilia
      ? "São os gastos que cada pessoa divide com a casa, sem a descrição."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    frase: naFamilia ? fraseDosGastos(dados) : fraseDaSobra(dados),
    linhaDeBaixo,
    ajustarNoOrcamento: !naFamilia && previsaoNoVermelho(previsao),
  };
}

// Quanto falta para o orçado, ou quanto passou dele:
// "resta R$ 50,00" | "passou R$ 20,00"
export const restaOuPassou = (restante, mostrar) =>
  restante < 0 ? `passou ${mostrar(-restante)}` : `resta ${mostrar(restante)}`;
