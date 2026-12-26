// ---------------------------------------------------------------------
// Leitor do extrato da conta em CSV (sem acesso ao banco)
// O CSV não tem padrão: cada banco usa as próprias colunas, o próprio
// separador (; , ou tab) e o próprio jeito de escrever datas e valores.
//
//   * acharColunas() procura a linha de títulos e reconhece as colunas
//     pelo nome (Data, Descrição ou Histórico, Valor ou Débito e Crédito,
//     Saldo). Quando não reconhece, a tela pergunta qual coluna é qual e
//     manda o mapa para lerCsv().
//   * linhas de saldo ("Saldo anterior", "Saldo do dia") e de total não
//     são movimentos: o "Saldo anterior" vira o saldo inicial da conferência.
//   * conferência: com uma coluna de saldo, o saldo de cada linha tem de
//     ser o da linha anterior mais o valor dela.
//
// Devolve o mesmo formato de utils/ofx.js: { modelo: "csv", periodo,
// saldoFinal, conferencia, movimentos }, com
//   conferencia: { situacao: "ok" | "sem_saldo" | "nao_fecha", data }
// Lança um Error com a mensagem para o usuário se não der para ler. Sem
// colunas reconhecidas, o erro leva erro.colunas = { titulos, amostra,
// linhaDosTitulos } para a tela de escolher as colunas.
// ---------------------------------------------------------------------
import { emOrdem, paraCentavos, rotuloDaDescricao } from "./extratoComum";
import { normalizar } from "./texto";

// ---------------------------------------------------------------------
// Texto -> linhas e células
// ---------------------------------------------------------------------
// O separador é o que aparece o mesmo número de vezes (e mais de uma) nas
// primeiras linhas com conteúdo
function separadorDe(texto) {
  const amostra = texto
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .slice(0, 15);
  let melhor = ";";
  let pontos = -1;
  for (const sep of [";", ",", "\t"]) {
    const contagens = amostra.map((l) => celulasDe(l, sep).length);
    const maior = Math.max(...contagens);
    if (maior < 2) continue;
    // linhas com a quantidade mais comum de colunas
    const iguais = contagens.filter((c) => c === maior).length;
    const p = iguais * 100 + maior;
    if (p > pontos) {
      pontos = p;
      melhor = sep;
    }
  }
  return melhor;
}

// Uma linha em células, com aspas ("a;b" é uma célula só; "" é uma aspa)
function celulasDe(linha, sep) {
  const celulas = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (aspas) {
      if (c === '"' && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else if (c === '"') aspas = false;
      else atual += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      celulas.push(atual.trim());
      atual = "";
    } else atual += c;
  }
  celulas.push(atual.trim());
  return celulas;
}

// O arquivo inteiro em linhas de células (aspas podem ter quebra de linha)
export function lerTabela(texto) {
  const limpo = texto.replace(/^\uFEFF/, "");
  const sep = separadorDe(limpo);
  const linhas = [];
  let pedaco = "";
  for (const linha of limpo.split(/\r?\n/)) {
    pedaco = pedaco ? `${pedaco}\n${linha}` : linha;
    // aspas abertas: a célula continua na próxima linha
    if ((pedaco.match(/"/g)?.length ?? 0) % 2 === 1) continue;
    if (pedaco.trim()) linhas.push(celulasDe(pedaco, sep));
    pedaco = "";
  }
  if (pedaco.trim()) linhas.push(celulasDe(pedaco, sep));
  return linhas;
}

// ---------------------------------------------------------------------
// Datas e valores
// ---------------------------------------------------------------------
// "05/12/2026" | "05/12/26" | "2026-12-05" | "05-12-2026" | "05.12.2026",
// com ou sem hora -> "2026-12-05" (null se não for uma data)
export function dataDoCsv(texto) {
  const t = String(texto ?? "").trim();
  let a, m, d;
  let achado = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (achado) [, a, m, d] = achado;
  else {
    achado = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?!\d)/.exec(t);
    if (!achado) return null;
    [, d, m, a] = achado;
    if (a.length === 2) a = `20${a}`;
  }
  const data = new Date(Date.UTC(Number(a), Number(m) - 1, Number(d)));
  if (data.getUTCMonth() !== Number(m) - 1 || data.getUTCDate() !== Number(d))
    return null;
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// "-1.234,56" | "(1.234,56)" | "1.234,56-" | "1.234,56 D" | "R$ 50,00 C"
// -> centavos com sinal (null se a célula não tiver valor)
export function valorDoCsv(texto) {
  let t = String(texto ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/R\$/gi, "")
    .trim();
  if (!t) return null;
  let sinal = 1;
  const marca = /\s*([DC])$/i.exec(t);
  if (marca) {
    if (marca[1].toUpperCase() === "D") sinal = -1;
    t = t.slice(0, marca.index).trim();
  }
  if (/^\(.*\)$/.test(t)) {
    sinal = -sinal;
    t = t.slice(1, -1).trim();
  }
  if (/-$/.test(t)) {
    sinal = -sinal;
    t = t.slice(0, -1).trim();
  }
  if (/^\+/.test(t)) t = t.slice(1);
  const centavos = paraCentavos(t.replace(/\s/g, ""));
  return centavos == null ? null : sinal * centavos;
}

// ---------------------------------------------------------------------
// Colunas
// ---------------------------------------------------------------------
// O nome de cada coluna, sem acento e em minúsculas, pelo que ela guarda
const NOMES = {
  data: /^(data|dt|date)\b/,
  historico: /^(historico|tipo de transacao|tipo da transacao|lancamento|transacao)$/,
  descricao:
    /descri|historico|lancamento|detalhe|estabelecimento|identificacao|title|titulo|memo|complemento|favorecido/,
  valor: /^(valor|value|amount|quantia|montante)\b/,
  debito: /debito|saida|^saques?$/,
  credito: /credito|entrada|^depositos?$/,
  saldo: /^saldo/,
  natureza: /^(d\/c|dc|c\/d|natureza|sinal|tipo( de| do)?( lancamento)?)$/,
};

// Acha as colunas pelo nome numa linha de títulos. Devolve o mapa
// { linhaDosTitulos, data, valor | debito e credito, descricao,
//   historico, saldo, natureza } (índices; null quando não tem) ou null.
export function acharColunas(linhas) {
  for (let i = 0; i < Math.min(linhas.length, 30); i++) {
    const titulos = linhas[i].map((c) => normalizar(c));
    const achar = (rx, ...fora) =>
      titulos.findIndex((t, j) => t && rx.test(t) && !fora.includes(j));
    const data = achar(NOMES.data);
    if (data < 0) continue;
    const saldo = achar(NOMES.saldo, data);
    const valor = achar(NOMES.valor, data, saldo);
    const debito = valor < 0 ? achar(NOMES.debito, data, saldo) : -1;
    const credito = valor < 0 ? achar(NOMES.credito, data, saldo, debito) : -1;
    if (valor < 0 && (debito < 0 || credito < 0)) continue;
    const usadas = [data, saldo, valor, debito, credito];
    const historico = achar(NOMES.historico, ...usadas);
    // "Tipo Lançamento" (D/C) antes da descrição, que também aceita "lançamento"
    const natureza = achar(NOMES.natureza, ...usadas, historico);
    const descricao = achar(NOMES.descricao, ...usadas, historico, natureza);
    const ou = (n) => (n >= 0 ? n : null);
    return {
      linhaDosTitulos: i,
      data,
      valor: ou(valor),
      debito: ou(debito),
      credito: ou(credito),
      historico: ou(historico),
      descricao: ou(descricao >= 0 ? descricao : historico),
      saldo: ou(saldo),
      natureza: ou(natureza),
    };
  }
  return null;
}

// Erro de colunas não reconhecidas, com o que a tela precisa para perguntar
function semColunas(linhas) {
  const erro = new Error(
    "Não reconhecemos as colunas deste CSV. Diga qual coluna é a data, qual é o valor e qual é a descrição.",
  );
  const linhaDosTitulos = Math.max(
    0,
    linhas.findIndex((l) => l.filter(Boolean).length >= 2),
  );
  erro.colunas = {
    linhaDosTitulos,
    titulos: linhas[linhaDosTitulos] ?? [],
    amostra: linhas.slice(linhaDosTitulos + 1, linhaDosTitulos + 4),
  };
  return erro;
}

// ---------------------------------------------------------------------
// Leitura
// ---------------------------------------------------------------------
const ehLinhaDeSaldo = (texto) =>
  /^(saldo|s a l d o|total|resumo)\b/.test(normalizar(texto));

// mapa: o de acharColunas() ou o escolhido na tela (opcional)
export function lerCsv(texto, mapa = null) {
  const linhas = lerTabela(texto);
  if (!linhas.length) throw new Error("O arquivo está vazio.");
  const col = mapa ?? acharColunas(linhas);
  if (!col || col.data == null || (col.valor == null && col.debito == null))
    throw semColunas(linhas);

  // Uma célula em várias linhas (o Santander põe "Pix enviado" numa e o nome
  // na outra) vira uma linha só, com " - " no lugar da quebra
  const celula = (linha, i) =>
    i == null
      ? ""
      : String(linha[i] ?? "")
          .split(/\r?\n/)
          .map((t) => t.trim())
          .filter(Boolean)
          .join(" - ");
  let saldoAnterior = null;
  const movimentos = [];
  for (const linha of linhas.slice(col.linhaDosTitulos + 1)) {
    const data = dataDoCsv(celula(linha, col.data));
    const historico = celula(linha, col.historico);
    const detalhe =
      col.descricao !== col.historico ? celula(linha, col.descricao) : "";
    const descricao = [historico, detalhe].filter(Boolean).join(" - ");

    let valor;
    if (col.valor != null) {
      valor = valorDoCsv(celula(linha, col.valor));
      const natureza = normalizar(celula(linha, col.natureza));
      if (valor != null && valor > 0 && /^(d|debito|saida)/.test(natureza))
        valor = -valor;
    } else {
      const debito = valorDoCsv(celula(linha, col.debito));
      const credito = valorDoCsv(celula(linha, col.credito));
      valor =
        debito == null && credito == null
          ? null
          : (credito ?? 0) - Math.abs(debito ?? 0);
    }
    const saldo = valorDoCsv(celula(linha, col.saldo));

    if (ehLinhaDeSaldo(descricao) || (!descricao && valor == null)) {
      // "Saldo anterior": o saldo antes do primeiro movimento (no fim do
      // arquivo, quando o banco lista do mais novo para o mais antigo)
      if (/anterior|inicial/.test(normalizar(descricao)))
        saldoAnterior = saldo ?? valor;
      continue;
    }
    // Rodapé, linha em branco ou de outra tabela do arquivo
    if (!data || valor == null || valor === 0) continue;
    // Sem coluna de histórico, a 1ª parte da descrição faz o papel dele
    // ("Pix enviado - Fulano": tipo "Pix enviado", contraparte "Fulano")
    const [primeira, ...resto] = (detalhe || historico).split(" - ");
    const contraparte = historico ? detalhe || historico : resto.join(" - ") || primeira;
    movimentos.push({
      data,
      valor,
      descricao,
      tipo: historico || primeira,
      contraparte: rotuloDaDescricao(contraparte),
      saldo,
    });
  }
  if (!movimentos.length)
    throw new Error(
      "Não encontramos movimentos neste CSV. Confira se é o extrato da conta.",
    );
  if (pareceFatura(linhas[col.linhaDosTitulos] ?? [], movimentos))
    throw new Error(
      "Este CSV parece ser a fatura do cartão. O app importa só o extrato da conta: lance as compras do cartão à mão, em Nova transação.",
    );

  const ordenados = emOrdem(movimentos);
  return {
    modelo: "csv",
    periodo: { inicio: ordenados[0].data, fim: ordenados.at(-1).data },
    saldoFinal: saldoFinalDe(ordenados),
    conferencia: conferir(ordenados, saldoAnterior),
    movimentos: ordenados,
  };
}

// A fatura do cartão em CSV não pode entrar como extrato da conta: nela a
// compra vem com valor positivo, e cada compra viraria uma entrada. É fatura
// quando a coluna se chama "title" (a fatura do Nubank: date, title, amount)
// ou quando há parcelas ("Parcela 2/3", "PARC 02/03") e quase tudo é positivo.
// Na conta, a parcela de um empréstimo vem como saída.
const PARCELA = /\bparc(ela)?\.?\s*\d{1,2}\s*(\/|de)\s*\d{1,2}\b/;
function pareceFatura(titulos, movimentos) {
  if (titulos.some((t) => normalizar(t) === "title")) return true;
  const comParcela = movimentos.some((m) => PARCELA.test(normalizar(m.descricao)));
  const positivos = movimentos.filter((m) => m.valor > 0).length;
  return comParcela && positivos >= movimentos.length * 0.8;
}

// O saldo do último movimento que tem saldo
function saldoFinalDe(movimentos) {
  const ultimo = movimentos.findLast((m) => m.saldo != null);
  return ultimo ? { valor: ultimo.saldo, data: ultimo.data } : null;
}

// Com coluna de saldo: o saldo de cada linha é o da anterior mais o valor
// dela. Linhas sem saldo (banco que só mostra o do fim do dia) somam até a
// próxima que tem.
export function conferir(movimentos, saldoAnterior = null) {
  const comSaldo = movimentos.filter((m) => m.saldo != null);
  if (comSaldo.length < 2 && saldoAnterior == null)
    return { situacao: "sem_saldo" };
  let saldo = saldoAnterior;
  for (const m of movimentos) {
    if (saldo == null) {
      // sem "Saldo anterior": parte do saldo da primeira linha que tem
      if (m.saldo != null) saldo = m.saldo;
      continue;
    }
    saldo += m.valor;
    if (m.saldo == null) continue;
    if (saldo !== m.saldo) return { situacao: "nao_fecha", data: m.data };
  }
  return { situacao: "ok" };
}
