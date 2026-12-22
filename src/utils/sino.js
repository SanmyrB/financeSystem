// ---------------------------------------------------------------------
// Textos do sino de avisos (components/SinoDeAvisos.jsx). Os avisos vêm
// do banco (supabase/avisos.sql, função ver_avisos).
// ---------------------------------------------------------------------
import { diasEntre, hojeISO, mesPorExtenso } from "./datas";

export const naoLidos = (lista) => (lista ?? []).filter((a) => !a.lido).length;

// Número do sino: até 9, depois "9+"
export const textoDoNumero = (n) => (n > 9 ? "9+" : String(n));

// A frase de cima de cada aviso. Os avisos de exclusão e de edição eram da
// Família antiga e foram apagados (supabase/familia-janela-migracao.sql).
export function frase(aviso) {
  if (aviso.tipo === "mensagem") return aviso.titulo;
  // Categoria pessoal dividida com a Família (supabase/familia-janela.sql)
  if (aviso.tipo === "compartilhamento") {
    const d = aviso.detalhes ?? {};
    const categoria = d.categoria || "uma categoria";
    return d.acao === "parou"
      ? `${aviso.quem} parou de dividir ${categoria} com você`
      : `${aviso.quem} começou a dividir ${categoria} com você`;
  }
  if (aviso.tipo === "divisao")
    return `${aviso.quem} propôs uma divisão nova dos gastos da casa`;
  return aviso.titulo;
}

// Proposta de divisão (supabase/avisos-divisao.sql):
// "Sua parte: 40% (60% para Ana), a partir de janeiro de 2027."
export function detalheDaDivisao(aviso) {
  const d = aviso.detalhes ?? {};
  const minha = Number(d.sua_parte ?? 0);
  // Só com duas pessoas a parte da outra é o resto (com mais, o aviso não
  // traz a parte de cada uma)
  const outra =
    Number(d.pessoas) === 2 ? ` (${100 - minha}% para ${aviso.quem})` : "";
  const desde = String(d.valido_desde ?? "");
  const mes = desde ? `, a partir de ${mesPorExtenso(desde)}` : "";
  return `Sua parte: ${minha}%${outra}${mes}.`;
}

// "agora há pouco", "hoje", "ontem", "há 3 dias"
export function quando(criadoEm, agora = Date.now()) {
  const em = new Date(criadoEm);
  if (agora - em.getTime() < 60 * 60 * 1000) return "agora há pouco";
  const dias = diasEntre(hojeISO(em), hojeISO(new Date(agora)));
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  return `há ${dias} dias`;
}
