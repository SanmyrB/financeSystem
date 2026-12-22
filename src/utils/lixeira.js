// ---------------------------------------------------------------------
// Lixeira (supabase/lixeira.sql): o que foi excluído fica 30 dias e pode
// voltar. Aqui ficam as contas da tela; quem lê e restaura é o banco.
// ---------------------------------------------------------------------
import { DIA_MS } from "./datas";
import { TIPOS } from "./lancamentos";
import { plural } from "./texto";

// O mesmo prazo da faxina do banco (supabase/lixeira.sql)
export const DIAS_NA_LIXEIRA = 30;

// Entrada e saída são o comum: o item só ganha o selo do tipo nos outros
const SEM_SELO = ["entrada", "saida"];
const rotuloDoTipo = (tipo) =>
  SEM_SELO.includes(tipo) ? null : (TIPOS[tipo] ?? null);

// Itens da tela. As parcelas de uma compra excluídas juntas (a compra
// inteira) viram um item só; o resto fica um por lançamento. Mantém a
// ordem do banco (excluído mais recente primeiro).
export function agruparLixeira(lista) {
  const grupos = new Map();
  for (const l of lista ?? []) {
    const chave = l.compra_parcelada_id
      ? `compra-${l.compra_parcelada_id}-${l.excluido_em}`
      : `lanc-${l.id}`;
    const grupo = grupos.get(chave);
    if (grupo) {
      grupo.ids.push(l.id);
      grupo.valor += Number(l.valor);
      if (l.data < grupo.data) grupo.data = l.data;
      continue;
    }
    grupos.set(chave, {
      chave,
      ids: [l.id],
      descricao: l.descricao?.trim() || "Sem descrição",
      data: l.data,
      tipo: l.tipo,
      rotuloDoTipo: rotuloDoTipo(l.tipo),
      valor: Number(l.valor),
      categoria: l.categoria ?? null,
      conta: l.conta ?? l.cartao ?? l.aplicacao ?? null,
      parcela: l.parcela ?? null,
      totalParcelas: l.total_parcelas ?? null,
      compra: l.compra_parcelada_id ?? null,
      faturaPaga: !!l.fatura_paga,
      excluidoEm: l.excluido_em,
      excluidoPor: l.excluido_por ?? null,
    });
  }
  return [...grupos.values()];
}

// "3 de 10 parcelas" (compra inteira) ou "parcela 2/10" (uma só)
export function textoDasParcelas(item) {
  if (!item.compra) return null;
  const total = item.totalParcelas;
  if (item.ids.length > 1)
    return `${item.ids.length} ${total ? `de ${total} ` : ""}parcelas`;
  return item.parcela ? `parcela ${item.parcela}${total ? `/${total}` : ""}` : null;
}

// Dias até a faxina do banco apagar de vez (ela roda de madrugada e leva o
// que passou de DIAS_NA_LIXEIRA)
export function diasRestantes(excluidoEm, agora = Date.now()) {
  const passados = (agora - new Date(excluidoEm).getTime()) / DIA_MS;
  return Math.max(0, Math.ceil(DIAS_NA_LIXEIRA - passados));
}

export function textoDosDias(dias) {
  if (dias <= 0) return "Sai da lixeira na próxima madrugada";
  return `Fica mais ${plural(dias, "dia", "dias")}`;
}
