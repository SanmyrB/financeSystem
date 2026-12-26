// ---------------------------------------------------------------------
// Leitor do extrato da conta em OFX (sem acesso ao banco)
// O OFX é o formato padrão que muitos bancos exportam. Lê as duas versões:
// a 1.x (SGML, em que as tags de valor não fecham: <TRNAMT>-50.00) e a 2.x
// (XML, em que fecham). Valores em centavos, como em utils/importacao.js.
//
// Devolve { modelo: "ofx", periodo, saldoFinal, conferencia: null,
// movimentos }, com os movimentos do mais antigo para o mais novo:
//   { ordem, data (AAAA-MM-DD), valor (centavos, negativo = saída),
//     descricao (o texto do banco), tipo, contraparte, id (FITID) }
// "tipo" e "contraparte" são o que utils/importacao.js classifica: o texto
// do banco e o mesmo texto sem números (para juntar a mesma loja ou pessoa
// num grupo só, veja rotuloDaDescricao).
// O OFX traz o saldo final, mas não o inicial: não dá para conferir a soma
// como no resumo de um extrato em PDF (conferencia: null).
// Lança um Error com a mensagem para o usuário se não der para ler.
// ---------------------------------------------------------------------
import { emOrdem, paraCentavos, rotuloDaDescricao } from "./extratoComum";

const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const desfazerEntidades = (texto) =>
  texto
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ENTIDADES[e]);

// Valor de uma tag dentro de um bloco: "<NAME>Padaria" ou "<NAME>Padaria</NAME>"
function campo(bloco, tag) {
  const achado = new RegExp(`<${tag}>([^<\\r\\n]*)`, "i").exec(bloco);
  const valor = achado ? desfazerEntidades(achado[1]).trim() : "";
  return valor || null;
}

// "20261205120000" mais o fuso entre colchetes -> "2026-12-05" (null se não
// for uma data). O exemplo do fuso não vai aqui: o Tailwind lê os arquivos
// do src e tomaria o texto entre colchetes por uma classe.
export function dataDoOfx(texto) {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(texto ?? "");
  if (!m) return null;
  const [, a, mes, d] = m;
  const data = new Date(Date.UTC(Number(a), Number(mes) - 1, Number(d)));
  return data.getUTCMonth() === Number(mes) - 1 && data.getUTCDate() === Number(d)
    ? `${a}-${mes}-${d}`
    : null;
}

// Os blocos <TAG>...</TAG> do arquivo (os de grupo fecham nas duas versões)
const blocos = (texto, tag) =>
  [...texto.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "gi"))].map(
    (m) => m[1],
  );

// Texto do movimento: NAME e MEMO, sem repetir quando um contém o outro
function descricaoDe(nome, memo) {
  if (!nome || !memo) return nome || memo || "";
  const n = nome.toLowerCase();
  const m = memo.toLowerCase();
  if (m.includes(n)) return memo;
  if (n.includes(m)) return nome;
  return `${nome} - ${memo}`;
}

export function lerOfx(texto) {
  if (!/<OFX>/i.test(texto))
    throw new Error("Este arquivo não parece um extrato em OFX.");
  if (/<CCSTMTRS>/i.test(texto) && !/<STMTRS>/i.test(texto))
    throw new Error(
      "Este arquivo é da fatura do cartão. O app importa só o extrato da conta: lance as compras do cartão à mão, em Nova transação.",
    );

  const transacoes = blocos(texto, "STMTTRN");
  if (!transacoes.length)
    throw new Error("Não encontramos movimentos neste arquivo.");

  const movimentos = transacoes.map((bloco, i) => {
    const data = dataDoOfx(campo(bloco, "DTPOSTED"));
    const valor = paraCentavos(campo(bloco, "TRNAMT"));
    if (!data || valor == null)
      throw new Error(
        `Não conseguimos ler este extrato com segurança (o ${i + 1}º movimento está sem data ou valor). Nada foi importado.`,
      );
    const descricao = descricaoDe(campo(bloco, "NAME"), campo(bloco, "MEMO"));
    return {
      data,
      valor,
      descricao,
      tipo: descricao,
      contraparte: rotuloDaDescricao(descricao),
      id: campo(bloco, "FITID"),
    };
  });

  const ordenados = emOrdem(movimentos);

  const lista = blocos(texto, "BANKTRANLIST")[0] ?? "";
  const inicio = dataDoOfx(campo(lista, "DTSTART")) ?? ordenados[0].data;
  const fim = dataDoOfx(campo(lista, "DTEND")) ?? ordenados.at(-1).data;
  const saldo = blocos(texto, "LEDGERBAL")[0];

  return {
    modelo: "ofx",
    periodo: { inicio, fim },
    saldoFinal: saldo
      ? {
          valor: paraCentavos(campo(saldo, "BALAMT")),
          data: dataDoOfx(campo(saldo, "DTASOF")) ?? fim,
        }
      : null,
    conferencia: null,
    movimentos: ordenados,
  };
}
