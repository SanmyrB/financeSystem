// ---------------------------------------------------------------------
// O arquivo do extrato escolhido na tela -> o extrato lido
// O arquivo é lido aqui no navegador e não é enviado para lugar nenhum:
// só os lançamentos que a pessoa confirmar são gravados.
// O app lê OFX e CSV. PDF e Excel são recusados com o que fazer.
// ---------------------------------------------------------------------
import { lerCsv } from "./csv";
import { lerOfx } from "./ofx";

export const LIMITE_MB = 5;

// O que o campo de arquivo aceita (a tela também mostra só esses)
export const ACEITOS = ".ofx,.qfx,.csv,.txt";

const RECUSADOS = [
  {
    rx: /\.pdf$/i,
    mensagem:
      "O app não lê extrato em PDF. Baixe o extrato em OFX ou CSV no app ou no site do banco.",
  },
  {
    rx: /\.(xlsx?|xlsm|ods)$/i,
    mensagem:
      "O app ainda não lê planilhas do Excel. Abra a planilha e salve como CSV, ou baixe o extrato em OFX.",
  },
];

// Bytes -> texto. O OFX diz a codificação no cabeçalho; o CSV não diz, e
// muito banco brasileiro ainda grava em Windows-1252 (acentos viram "�"
// se lidos como UTF-8).
export function decodificar(bytes) {
  const inicio = new TextDecoder("latin1").decode(bytes.slice(0, 400));
  if (/CHARSET:\s*(1252|ISO-8859-1|8859-1)/i.test(inicio))
    return new TextDecoder("windows-1252").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// arquivo: o File do campo. mapa: as colunas escolhidas na tela (só CSV).
// Devolve o extrato de utils/ofx.js ou utils/csv.js mais o nome do arquivo.
export async function lerArquivoDoExtrato(arquivo, mapa = null) {
  const recusado = RECUSADOS.find((r) => r.rx.test(arquivo.name));
  if (recusado) throw new Error(recusado.mensagem);
  if (arquivo.size > LIMITE_MB * 1024 * 1024)
    throw new Error(`O arquivo passa de ${LIMITE_MB} MB.`);

  const texto = decodificar(new Uint8Array(await arquivo.arrayBuffer()));
  const ehOfx = /\.(ofx|qfx)$/i.test(arquivo.name) || /<OFX>/i.test(texto);
  const ehCsv = /\.(csv|txt)$/i.test(arquivo.name);
  if (!ehOfx && !ehCsv) throw new Error("Escolha um arquivo OFX ou CSV.");

  const extrato = ehOfx ? lerOfx(texto) : lerCsv(texto, mapa);
  return { ...extrato, arquivo: arquivo.name };
}
