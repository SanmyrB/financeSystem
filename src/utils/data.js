export function periodoDoMes(ano, mes) {
  const p = (n) => String(n).padStart(2, "0");
  const fim = mes === 12 ? `${ano + 1}-01-01` : `${ano}-${p(mes + 1)}-01`;
  return { inicio: `${ano}-${p(mes)}-01`, fim };
}
