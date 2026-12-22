// ---------------------------------------------------------------------
// Categorias do espaço pessoal divididas com a Família (modelo 2,
// MODELO-DO-ACERTO.md; banco em supabase/familia-janela.sql). Contas sem
// acesso ao banco, para a seção "O que eu divido com a Família".
//
// compartilhamento: { id, categoria_id, com_quem: [ids], ate, criado_em }
//   ate: último mês dividido ("AAAA-MM-01"), null enquanto vale
// ---------------------------------------------------------------------
import { mesDeHoje } from "./datas";
import { arredondarCentavos, valor as num } from "./numero";
import { normalizar as normalizarNome } from "./texto";

// As categorias que aparecem na lista, em ordem de nome:
// [{ categoria, compartilhamento, ligada, nomeDaCasa }]
//   * só as de saída e não privadas (privada não pode ser dividida);
//   * desativada só aparece se estiver dividida (para poder desligar);
//   * nomeDaCasa: tem o mesmo nome de uma categoria da Família.
export function linhasDaLista(categorias, compartilhamentos, nomesDaFamilia = []) {
  const porCategoria = new Map(
    (compartilhamentos ?? []).map((c) => [c.categoria_id, c]),
  );
  const daCasa = new Set(nomesDaFamilia.map(normalizarNome));
  return (categorias ?? [])
    .filter((c) => c.tipo === "saida" && !c.privada)
    .filter((c) => c.ativa !== false || porCategoria.has(c.id))
    .map((c) => {
      const compartilhamento = porCategoria.get(c.id) ?? null;
      return {
        categoria: c,
        compartilhamento,
        ligada: !!compartilhamento && compartilhamento.ate === null,
        nomeDaCasa: daCasa.has(normalizarNome(c.nome)),
      };
    })
    .sort((a, b) => a.categoria.nome.localeCompare(b.categoria.nome, "pt-BR"));
}

// Nomes de categoria da Família que a pessoa ainda não tem no espaço
// pessoal (com qualquer tipo: o banco não aceita dois nomes iguais no
// mesmo espaço). [{ nome, grupo }] em ordem de nome.
export function nomesQueFaltam(categoriasDaFamilia, categoriasPessoais) {
  const tenho = new Set((categoriasPessoais ?? []).map((c) => normalizarNome(c.nome)));
  const vistos = new Set();
  return (categoriasDaFamilia ?? [])
    .filter((c) => c.tipo === "saida" && c.ativa !== false)
    .filter((c) => {
      const n = normalizarNome(c.nome);
      if (!n || tenho.has(n) || vistos.has(n)) return false;
      vistos.add(n);
      return true;
    })
    .map((c) => ({ nome: c.nome.trim(), grupo: c.grupo ?? null }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// As outras pessoas da Família (com quem dá para dividir)
export const outrasPessoas = (membros) => membros.filter((m) => !m.eu);

// Ao ligar: com todas as outras pessoas da Família
export const comQuemAoLigar = (membros) => outrasPessoas(membros).map((m) => m.id);

// Ao mudar com quem: as pessoas escolhidas agora, mais quem já estava e
// saiu da Família (os meses em que dividiu continuam valendo no saldo)
export function comQuemAoMudar(antigo, membros, escolhidos) {
  const atuais = new Set(membros.map((m) => m.id));
  const sairam = (antigo ?? []).filter((id) => !atuais.has(id));
  return [...new Set([...escolhidos, ...sairam])];
}

// Desligar no mesmo mês em que ligou desfaz tudo (apaga o compartilhamento:
// a Família deixa de ver até os gastos antigos). Depois disso, só para de
// dividir: os gastos até o mês anterior continuam na Família.
// mesAtual: "AAAA-MM". Devolve "desfazer" ou "parar".
export function jeitoDeDesligar(compartilhamento, mesAtual) {
  const mes = mesDeHoje(new Date(compartilhamento.criado_em));
  return mes === mesAtual ? "desfazer" : "parar";
}

// ---------------------------------------------------------------------
// A janela da Família: os gastos que cada pessoa divide, vistos por todos
// com quem ela divide (função familia_gastos de supabase/familia-janela.sql).
// ---------------------------------------------------------------------

// Categorias da janela se juntam pelo nome: "Mercado" da Ana e "mercado"
// seu são a mesma linha no Início e no Orçamento da Família. A chave
// começa com PREFIXO_DO_NOME para não se confundir com o id de uma
// categoria da casa.
const PREFIXO_DO_NOME = "nome:";
export const chaveDoNome = (nome) => `${PREFIXO_DO_NOME}${normalizarNome(nome)}`;

// As categorias de saída da Família por nome normalizado: Map -> { nome, grupo }
export const categoriasPorNome = (categorias) =>
  new Map(
    (categorias ?? [])
      .filter((c) => c.tipo === "saida")
      .map((c) => [normalizarNome(c.nome), { nome: c.nome, grupo: c.grupo ?? null }]),
  );

// Uma linha de familia_gastos no formato de lançamento que o resto do app
// já entende (utils/metricas.js, utils/revisao.js). Sem descrição. A
// categoria tem o nome e o grupo da categoria da Família de mesmo nome,
// quando existe. porNome: categoriasPorNome das categorias da Família.
export function gastoDaJanela(l, porNome = new Map()) {
  const nome = String(l.categoria ?? "").trim() || "Sem categoria";
  const igual = porNome.get(normalizarNome(nome));
  const conta = String(l.data_que_conta ?? l.data);
  return {
    id: l.id,
    data: String(l.data),
    dataQueConta: conta,
    mes: conta.slice(0, 7),
    tipo: "saida",
    valor: Number(l.valor),
    descricao: null,
    forma_pagamento: l.cartao_id ? "credito" : null,
    cartao_id: l.cartao_id ?? null,
    cartao: l.cartao ?? null,
    parcela: l.parcela ?? null,
    total_parcelas: l.total_parcelas ?? null,
    categoria_id: chaveDoNome(nome),
    categorias: { nome: igual?.nome ?? nome, grupo: igual?.grupo ?? null },
    dono: l.dono,
    participantes: l.participantes ?? [],
  };
}

// Orçado das categorias da Família, com a chave pelo nome (a mesma de
// gastoDaJanela): [{ categoria_id, valor }] para porCategoria
export const orcadosPorNome = (categorias) =>
  (categorias ?? [])
    .filter((c) => c.tipo === "saida" && c.ativa !== false && Number(c.valor_orcado) > 0)
    .map((c) => ({ categoria_id: chaveDoNome(c.nome), valor: Number(c.valor_orcado) }));

// Quanto cada pessoa pagou na lista: [{ id, valor }], do maior para o menor
export function quantoCadaUmPagou(gastos) {
  const porDono = new Map();
  for (const g of gastos) porDono.set(g.dono, (porDono.get(g.dono) ?? 0) + Number(g.valor));
  return [...porDono.entries()]
    .map(([id, valor]) => ({ id, valor: arredondarCentavos(valor) }))
    .sort((a, b) => b.valor - a.valor);
}

// No espaço pessoal: o lançamento aparece na Família? Saída não privada de
// uma categoria dividida, com data até o último mês dividido ("ate").
// porCategoria: Map categoria_id -> compartilhamento.
export function divididoNaFamilia(l, porCategoria) {
  if (l.tipo !== "saida" || l.privado || !porCategoria) return null;
  const c = porCategoria.get(l.categoria_id);
  if (!c) return null;
  if (c.ate && String(l.data).slice(0, 7) > c.ate.slice(0, 7)) return null;
  return c;
}

// Faturas da casa (Carteira da Família): as compras no crédito da janela,
// do mês "desde" ("AAAA-MM") em diante, por mês da fatura e, dentro dele,
// por pessoa e cartão. Só a parte da casa: o resto da fatura de cada um
// continua só dele. O vencimento é o dia em que a compra conta
// (dataQueConta). Devolve, do mês mais perto para o mais longe:
// [{ mes, valor, compras, faturas: [{ chave, dono, cartao, vencimento,
//    valor, compras, itens: [gasto] }] }]
// donos: ordem das pessoas (você primeiro, por exemplo).
export function faturasDaCasa(gastos, desde, donos = []) {
  const ordem = (id) => {
    const i = donos.indexOf(id);
    return i < 0 ? donos.length : i;
  };
  const meses = new Map();
  for (const g of gastos) {
    if (!g.cartao_id || g.mes < desde) continue;
    const m = meses.get(g.mes) ?? { mes: g.mes, valor: 0, compras: 0, faturas: new Map() };
    const chave = `${g.dono}|${g.cartao_id}|${g.mes}`;
    const f = m.faturas.get(chave) ?? {
      chave,
      dono: g.dono,
      cartao: g.cartao ?? "Cartão",
      vencimento: g.dataQueConta,
      valor: 0,
      compras: 0,
      itens: [],
    };
    f.valor += g.valor;
    f.compras += 1;
    f.itens.push(g);
    m.valor += g.valor;
    m.compras += 1;
    m.faturas.set(chave, f);
    meses.set(g.mes, m);
  }
  return [...meses.values()]
    .sort((a, b) => a.mes.localeCompare(b.mes))
    .map((m) => ({
      ...m,
      valor: arredondarCentavos(m.valor),
      faturas: [...m.faturas.values()]
        .map((f) => ({
          ...f,
          valor: arredondarCentavos(f.valor),
          itens: [...f.itens].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id),
        }))
        .sort(
          (a, b) =>
            ordem(a.dono) - ordem(b.dono) ||
            a.cartao.localeCompare(b.cartao, "pt-BR") ||
            a.vencimento.localeCompare(b.vencimento),
        ),
    }));
}

// Orçamento da Família: cada gasto da janela entra na categoria da casa de
// mesmo nome (categoria_id passa a ser o id dela). Sem nome igual, fica com
// a chave do nome (chaveDoNome), fora das linhas do orçamento.
export function naCategoriaDaCasa(gastos, categorias) {
  const porNome = new Map(
    (categorias ?? [])
      .filter((c) => c.tipo === "saida")
      .map((c) => [normalizarNome(c.nome), c.id]),
  );
  return gastos.map((g) => {
    const id = porNome.get(normalizarNome(g.categorias?.nome));
    return id == null ? g : { ...g, categoria_id: id };
  });
}

// Os gastos que ficaram sem categoria da casa, somados pelo nome, do maior
// para o menor: [{ chave, nome, valor }]
export function semCategoriaDaCasa(gastos) {
  const m = new Map();
  for (const g of gastos) {
    if (typeof g.categoria_id !== "string" || !g.categoria_id.startsWith(PREFIXO_DO_NOME)) continue;
    const atual = m.get(g.categoria_id) ?? { chave: g.categoria_id, nome: g.categorias?.nome ?? "", valor: 0 };
    atual.valor += num(g.valor);
    m.set(g.categoria_id, atual);
  }
  return [...m.values()]
    .map((x) => ({ ...x, valor: arredondarCentavos(x.valor) }))
    .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome, "pt-BR"));
}
