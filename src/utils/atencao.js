// ---------------------------------------------------------------------
// "Precisa da sua atenção", no Início (dez/2026): no máximo 3 avisos, cada
// um com uma frase simples e uma ação. Substitui ler os gráficos para achar
// o que importa. Só no espaço pessoal, vendo o mês atual.
//
// Ordem: fatura atrasada ou perto de vencer, categoria que passou do
// orçado, saídas sem categoria e meta perto do fim. Tudo sai de dados que a
// página já lê; nada é guardado.
// ---------------------------------------------------------------------
import { SEM_CATEGORIA } from "./categorias";
import { ROTAS } from "./rotas";
import { plural } from "./texto";

export const MAX_AVISOS = 3;
// A fatura entra nos avisos quando vence em até 3 dias (ou já venceu)
export const DIAS_DA_FATURA = 3;
// A meta entra quando já tem 90% do valor
export const PERTO_DA_META = 0.9;

// "hoje", "amanhã", "em 3 dias, dia 24"
function quandoVence(f) {
  const dia = Number(f.vencimento.slice(8, 10));
  if (f.diasParaVencer <= 0) return "vence hoje";
  if (f.diasParaVencer === 1) return `vence amanhã, dia ${dia}`;
  return `vence em ${f.diasParaVencer} dias, dia ${dia}`;
}

function avisoDaFatura(faturas, mostrar) {
  const f = faturas.find(
    (x) =>
      x.valor > 0 &&
      (x.status === "atrasada" || x.diasParaVencer <= DIAS_DA_FATURA),
  );
  if (!f) return null;
  const atrasada = f.status === "atrasada";
  return {
    id: `fatura-${f.chave}`,
    tipo: "fatura",
    titulo: atrasada
      ? `A fatura do ${f.cartao} venceu no dia ${Number(f.vencimento.slice(8, 10))} e não está marcada como paga.`
      : `A fatura do ${f.cartao} ${quandoVence(f)}.`,
    detalhe: atrasada
      ? `${mostrar(f.valor)}. Se já pagou, marque como paga na Carteira.`
      : `${mostrar(f.valor)}, ${plural(f.compras, "compra", "compras")}.`,
    acao: { rotulo: "Ver fatura", para: ROTAS.carteira },
  };
}

// categorias: lista de porCategoria (utils/metricas.js)
function avisoDoOrcado(categorias, mostrar) {
  const passaram = categorias
    .filter((c) => c.situacao === "estourou" && c.restante < 0)
    .sort((a, b) => a.restante - b.restante);
  if (passaram.length === 0) return null;
  const c = passaram[0];
  const outras = passaram.length - 1;
  return {
    id: `orcado-${c.id}`,
    tipo: "orcado",
    titulo: `${c.categoria} passou ${mostrar(-c.restante)} do orçado.`,
    detalhe:
      outras > 0
        ? `Mais ${plural(outras, "categoria passou", "categorias passaram")} também.`
        : `Saiu ${mostrar(c.gasto)} de ${mostrar(c.orcado)}.`,
    acao: { rotulo: "Ver no Orçamento", para: ROTAS.orcamento },
  };
}

function avisoSemCategoria(categorias, mostrar) {
  const sem = categorias.find((c) => c.id === SEM_CATEGORIA);
  if (!sem || sem.gasto <= 0) return null;
  return {
    id: "sem-categoria",
    tipo: "sem-categoria",
    titulo: `${mostrar(sem.gasto)} em saídas estão sem categoria.`,
    detalhe: "Elas entram nas Saídas, mas em nenhum grupo do Orçamento.",
    acao: { rotulo: "Categorizar", para: ROTAS.transacoes },
  };
}

// metas: lista de buscarMetasCalculadas (services/investimentos.js)
function avisoDaMeta(metas, mostrar) {
  const m = metas
    .filter(
      (x) =>
        !x.concluida && x.pct != null && x.pct >= PERTO_DA_META && x.falta > 0,
    )
    .sort((a, b) => b.pct - a.pct)[0];
  if (!m) return null;
  return {
    id: `meta-${m.id}`,
    tipo: "meta",
    titulo: `Faltam ${mostrar(m.falta)} para a meta ${m.nome}.`,
    detalhe: `Ela já tem ${Math.floor(m.pct * 100)}% do valor.`,
    acao: { rotulo: "Ver a meta", para: ROTAS.investimentos },
  };
}

// Cada aviso: { id, tipo, titulo, detalhe, acao: { rotulo, para } }
export function avisosDoInicio({
  faturas = [],
  categorias = [],
  metas = [],
  mostrar,
}) {
  return [
    avisoDaFatura(faturas, mostrar),
    avisoDoOrcado(categorias, mostrar),
    avisoSemCategoria(categorias, mostrar),
    avisoDaMeta(metas, mostrar),
  ]
    .filter(Boolean)
    .slice(0, MAX_AVISOS);
}
