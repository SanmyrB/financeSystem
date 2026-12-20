// ---------------------------------------------------------------------
// Textos do sino de avisos (components/SinoDeAvisos.jsx). Os avisos vêm
// do banco (supabase/avisos.sql, função ver_avisos).
// ---------------------------------------------------------------------
import { FORMAS, TIPOS } from "./transacoes";

const DIA_MS = 24 * 60 * 60 * 1000;

const dataBR = (iso) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "";

export const naoLidos = (lista) => (lista ?? []).filter((a) => !a.lido).length;

// Número do sino: até 9, depois "9+"
export const textoDoNumero = (n) => (n > 9 ? "9+" : String(n));

// A frase de cima de cada aviso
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
  if (aviso.tipo === "excluiu")
    return aviso.detalhes?.compra
      ? `${aviso.quem} excluiu a compra ${aviso.titulo}`
      : `${aviso.quem} excluiu ${aviso.titulo}`;
  return `${aviso.quem} editou ${aviso.titulo}`;
}

// Exclusão: "R$ 90,00, de 10/12/2026" ou "3 parcelas, R$ 3.000,00"
export function detalheDaExclusao(aviso, brl) {
  const d = aviso.detalhes ?? {};
  const valor = brl(Number(d.valor ?? 0));
  if (d.compra) {
    const n = Number(d.parcelas ?? 1);
    return `${n} ${n === 1 ? "parcela" : "parcelas"}, ${valor}`;
  }
  return d.data ? `${valor}, de ${dataBR(d.data)}` : valor;
}

// Proposta de divisão (supabase/avisos-divisao.sql):
// "Sua parte: 40% (60% para Ana), a partir de janeiro de 2027."
export function detalheDaDivisao(aviso) {
  const d = aviso.detalhes ?? {};
  const minha = Number(d.sua_parte ?? 0);
  const outra =
    Number(d.pessoas) === 2 ? ` (${100 - minha}% para ${aviso.quem})` : "";
  const desde = String(d.valido_desde ?? "");
  const mes = desde
    ? `, a partir de ${new Date(Number(desde.slice(0, 4)), Number(desde.slice(5, 7)) - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`
    : "";
  return `Sua parte: ${minha}%${outra}${mes}.`;
}

const CAMPOS = [
  ["descricao", "Descrição", (v) => (v && String(v).trim()) || "sem descrição"],
  ["valor", "Valor", null],
  ["data", "Data", (v) => dataBR(v) || "sem data"],
  ["tipo", "Tipo", (v) => TIPOS[v] ?? v ?? "sem tipo"],
  ["categoria", "Categoria", (v) => v ?? "sem categoria"],
  ["conta", "Conta", (v) => v ?? "sem conta"],
  ["forma", "Forma de pagamento", (v) => FORMAS[v] ?? v ?? "sem forma"],
];

// Edição: [{ campo: "Valor", antes: "R$ 85,00", depois: "R$ 90,00" }]
export function mudancas(aviso, brl) {
  const d = aviso.detalhes ?? {};
  return CAMPOS.filter(([chave]) => Array.isArray(d[chave])).map(
    ([chave, campo, formatar]) => {
      const f = formatar ?? ((v) => brl(Number(v ?? 0)));
      return { campo, antes: f(d[chave][0]), depois: f(d[chave][1]) };
    },
  );
}

// "agora há pouco", "hoje", "ontem", "há 3 dias"
export function quando(criadoEm, agora = Date.now()) {
  const em = new Date(criadoEm);
  if (agora - em.getTime() < 60 * 60 * 1000) return "agora há pouco";
  const dia = (t) => {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  const dias = Math.round((dia(agora) - dia(em.getTime())) / DIA_MS);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  return `há ${dias} dias`;
}
