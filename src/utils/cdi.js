// ---------------------------------------------------------------------
// Comparação de uma aplicação com o CDI (sem acesso ao banco)
//
// Pergunta respondida: "e se cada aporte (e resgate) tivesse ido para o
// CDI no mesmo dia?". O CDI vem do Banco Central (série 12 do SGS): a taxa
// do dia d, em % ao dia, rende do dia d para o dia útil seguinte.
//
// Índice: I(E) = produto de (1 + taxa_d) para os dias d antes de E.
// Um valor v aplicado no dia D vale v × I(E) / I(D) no dia E. Resgate é
// fluxo negativo, então a conta vale para aportes e resgates.
//
// A comparação vai até a ÚLTIMA ATUALIZAÇÃO do saldo: depois dela o app
// não sabe quanto a aplicação rendeu, e comparar com o CDI seria injusto.
// Datas "AAAA-MM-DD" (comparar texto = comparar datas).
// ---------------------------------------------------------------------
import { posicao } from "./investimentos";

// Série do Banco Central [{ data: "02/01/2026", valor: "0.055131" }]
// -> [{ data: "2026-01-02", taxa: 0.00055131 }] em ordem de data
export function normalizarSerie(serieBcb) {
  return serieBcb
    .map((x) => {
      const [d, m, a] = x.data.split("/");
      return { data: `${a}-${m}-${d}`, taxa: Number(x.valor) / 100 };
    })
    .filter((x) => Number.isFinite(x.taxa))
    .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
}

// Função que dá o índice acumulado I(data) (ver o topo do arquivo)
export function indiceCdi(serie) {
  const datas = [];
  const acumulado = [];
  let fator = 1;
  for (const x of serie) {
    datas.push(x.data);
    acumulado.push(fator); // fator ANTES da taxa deste dia
    fator *= 1 + x.taxa;
  }
  // I(data) = fator dos dias estritamente antes de "data"
  return (data) => {
    let ini = 0;
    let fim = datas.length;
    while (ini < fim) {
      const meio = (ini + fim) >> 1;
      if (datas[meio] < data) ini = meio + 1;
      else fim = meio;
    }
    return ini < datas.length ? acumulado[ini] : fator;
  };
}

const num = (v) => Number(v) || 0;
const centavos = (v) => Math.round(v * 100) / 100;

// Primeiro dia de cada mês entre dois dias (para a linha do CDI ter forma)
function iniciosDeMes(inicio, fim) {
  const lista = [];
  let [a, m] = inicio.split("-").map(Number);
  for (;;) {
    m += 1;
    if (m > 12) {
      m = 1;
      a += 1;
    }
    const dia = `${a}-${String(m).padStart(2, "0")}-01`;
    if (dia >= fim) return lista;
    lista.push(dia);
  }
}

// Monta a comparação de uma aplicação em modo "saldo" (renda fixa, fundo).
// Devolve null se ainda não dá para comparar (sem aporte ou sem atualização
// de saldo, ou o CDI não cobre o período).
// {
//   ate,                       // data da última atualização do saldo
//   pontos: [{ data, saldo, cdi, aportado }],  // saldo só nas atualizações
//   resumo: { saldo, saldoCdi, aportado, rendimento, rendimentoCdi,
//             pctDoCdi }       // pctDoCdi: 0.92 = rendeu 92% do CDI
// }
export function compararComCdi(aplicacao, movimentos, atualizacoes, serie) {
  const movs = movimentos.filter(
    (m) =>
      m.aplicacao_id === aplicacao.id &&
      (m.tipo === "aporte" || m.tipo === "resgate"),
  );
  const ups = atualizacoes
    .filter((u) => u.aplicacao_id === aplicacao.id)
    .map((u) => u.data)
    .sort();
  if (!movs.length || !ups.length || !serie.length) return null;

  const ate = ups.at(-1);
  const inicio = movs.reduce((d, m) => (m.data < d ? m.data : d), ate);
  if (serie[0].data > inicio) return null; // CDI não cobre o começo

  const I = indiceCdi(serie);
  const fluxos = movs
    .filter((m) => m.data <= ate)
    .map((m) => ({
      data: m.data,
      valor: m.tipo === "aporte" ? num(m.valor) : -num(m.valor),
    }));
  const noCdi = (dia) =>
    fluxos
      .filter((f) => f.data <= dia)
      .reduce((s, f) => s + (f.valor * I(dia)) / I(f.data), 0);

  const datasAtualizacao = new Set(ups.filter((d) => d >= inicio));
  const dias = [
    ...new Set([
      inicio,
      ...fluxos.map((f) => f.data),
      ...datasAtualizacao,
      ...iniciosDeMes(inicio, ate),
      ate,
    ]),
  ]
    .filter((d) => d >= inicio && d <= ate)
    .sort();

  const pontos = dias.map((dia) => {
    const p = posicao(aplicacao, movimentos, atualizacoes, dia);
    return {
      data: dia,
      saldo: datasAtualizacao.has(dia) ? p.valor : null,
      cdi: centavos(noCdi(dia)),
      aportado: centavos(p.aportado),
    };
  });

  const final = posicao(aplicacao, movimentos, atualizacoes, ate);
  const saldoCdi = centavos(noCdi(ate));
  const rendimento = centavos(final.valor - final.aportado);
  const rendimentoCdi = centavos(saldoCdi - final.aportado);
  return {
    ate,
    pontos,
    resumo: {
      saldo: final.valor,
      saldoCdi,
      aportado: centavos(final.aportado),
      rendimento,
      rendimentoCdi,
      pctDoCdi: rendimentoCdi > 0 ? rendimento / rendimentoCdi : null,
    },
  };
}
