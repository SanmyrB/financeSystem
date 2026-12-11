// ---------------------------------------------------------------------
// Leitura dos valores digitados (dinheiro, cotas, preço, limite...)
// Todos os campos de valor do app passam por aqui.
//
// O padrão é o brasileiro, com vírgula nos centavos e ponto nos milhares
// ("1.234,56"). Só que o teclado numérico de muito celular (e quem está
// acostumado com o padrão americano) usa ponto nos centavos: "12.50" tem
// que virar 12,50, e não 1.250.
//
//   * vírgula e ponto juntos: o último separa os centavos
//     ("1.234,56" e "1,234.56" -> 1234.56)
//   * só vírgula: separa os centavos ("12,5" -> 12.5)
//   * só ponto: é milhar quando os grupos têm 3 dígitos e o número não
//     começa com zero ("1.234" -> 1234, "1.234.567" -> 1234567); nos
//     outros casos separa os centavos ("12.50", "0.123", "1234.5")
//
// "" -> null | "abc" -> NaN | aceita "R$", espaços e sinal de menos
// ---------------------------------------------------------------------
export function paraNumero(texto) {
  const t = String(texto ?? "").replace(/R\$|\s/g, "");
  if (t === "") return null;

  const negativo = t.startsWith("-");
  const corpo = negativo ? t.slice(1) : t;
  if (!/^[\d.,]+$/.test(corpo) || !/\d/.test(corpo)) return NaN;

  const virgula = corpo.lastIndexOf(",");
  const ponto = corpo.lastIndexOf(".");
  let inteiro = corpo;
  let centavos = "";

  if (virgula >= 0 && ponto >= 0) {
    const decimal = Math.max(virgula, ponto);
    const milhar = virgula > ponto ? "." : ",";
    inteiro = corpo.slice(0, decimal);
    centavos = corpo.slice(decimal + 1);
    if (inteiro.includes(corpo[decimal]) || /[.,]/.test(centavos)) return NaN;
    inteiro = inteiro.split(milhar).join("");
  } else if (virgula >= 0) {
    if (corpo.indexOf(",") !== virgula) return NaN; // "1,2,3"
    inteiro = corpo.slice(0, virgula);
    centavos = corpo.slice(virgula + 1);
  } else if (ponto >= 0) {
    if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(corpo)) {
      inteiro = corpo.split(".").join("");
    } else if (corpo.indexOf(".") === ponto) {
      inteiro = corpo.slice(0, ponto);
      centavos = corpo.slice(ponto + 1);
    } else {
      return NaN; // "1.2.3": pontos que não são milhar
    }
  }

  const n = Number(`${inteiro || "0"}.${centavos || "0"}`);
  if (!Number.isFinite(n)) return NaN;
  return negativo && n !== 0 ? -n : n;
}
