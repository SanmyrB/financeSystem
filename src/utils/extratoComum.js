// ---------------------------------------------------------------------
// O que os leitores de extrato (utils/ofx.js e utils/csv.js) têm em comum
// (sem acesso ao banco): valores em centavos, o texto do movimento sem
// números para formar os grupos e a ordem do mais antigo para o mais novo.
// ---------------------------------------------------------------------
import { paraNumero } from "./numero";

// "-1.234,56" | "-1234.56" | "R$ 12,50" -> centavos (null se não for valor)
export function paraCentavos(texto) {
  const n = paraNumero(texto);
  return n == null || Number.isNaN(n) ? null : Math.round(n * 100);
}

// O texto do banco sem o que muda de uma linha para outra (datas, horas,
// CPF mascarado, números de documento), para a mesma loja ou pessoa cair
// no mesmo grupo: "COMPRA CARTAO 12/12 PADARIA X" -> "COMPRA CARTAO PADARIA X"
export function rotuloDaDescricao(texto) {
  return String(texto ?? "")
    .replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, " ") // datas
    .replace(/\d{1,2}:\d{2}(:\d{2})?/g, " ") // horas
    .replace(/[•*xX]{3,}[\d.•*xX-]*/g, " ") // CPF ou cartão mascarado
    .replace(/[\d][\d.\-/]*/g, " ") // números de documento, agência e conta
    .replace(/\(\s*\)/g, " ")
    .replace(/(\s*[-–]\s*)+$/g, "")
    .replace(/^\s*[-–]\s*/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Do mais antigo para o mais novo. No mesmo dia, a ordem do arquivo; se o
// arquivo vem do mais novo para o mais antigo, a do arquivo ao contrário.
// Numera os movimentos (ordem) depois de ordenar.
export function emOrdem(movimentos) {
  if (!movimentos.length) return [];
  const decrescente = movimentos[0].data > movimentos.at(-1).data;
  return (decrescente ? [...movimentos].reverse() : movimentos)
    .map((m, posicao) => ({ m, posicao }))
    .sort((a, b) => a.m.data.localeCompare(b.m.data) || a.posicao - b.posicao)
    .map(({ m }, ordem) => ({ ...m, ordem }));
}
