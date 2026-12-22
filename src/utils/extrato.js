// ---------------------------------------------------------------------
// Leitura do extrato bancário em PDF (sem acesso ao banco)
// O pdf.js entrega cada pedaço de texto com a posição na página. Aqui as
// posições viram movimentos: a coluna diz se o texto é data, descrição,
// valor ou saldo, e a altura diz a que linha do extrato ele pertence.
//
// Modelo reconhecido: o extrato do app do Santander ("DETALHE DOS
// MOVIMENTOS", colunas Data | Descrição | Valor | Saldo e o resumo com
// saldo inicial, entradas, saídas e saldo final). O PDF não traz o nome do
// banco (o logo é imagem), por isso o reconhecimento é pelo formato.
//
// A conferência usa o próprio extrato: a soma das entradas e saídas tem de
// bater com o resumo, e o saldo de cada linha tem de ser o saldo da linha
// anterior mais o valor dela. Se algo não bater, nada é importado.
// ---------------------------------------------------------------------
import { brl } from "./moeda";

// Itens de uma página do pdf.js -> [{ texto, x, y }], com y crescendo
// para baixo (o PDF mede de baixo para cima) e no meio da altura do texto
export function itensDaPagina(conteudo, alturaPagina) {
  return conteudo.items
    .filter((it) => it.str && it.str.trim())
    .map((it) => ({
      texto: it.str.trim(),
      x: it.transform[4],
      y: alturaPagina - (it.transform[5] + (it.height || 0) / 2),
    }));
}

// "-R$ 1.057,46" -> -105746 (centavos) | sem valor -> null
export function paraCentavos(texto) {
  const m = texto
    .replace(/\s+/g, "")
    .match(/(-?)R?\$?(\d{1,3}(?:\.\d{3})*,\d{2})/);
  if (!m) return null;
  const centavos = Number(m[2].replace(/\./g, "").replace(",", ""));
  return m[1] ? -centavos : centavos;
}

const DATA = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const paraISO = (texto) => {
  const [, d, m, a] = texto.match(DATA);
  return `${a}-${m}-${d}`;
};

// Junta os itens em linhas de texto, de cima para baixo
function emLinhas(itens, tolerancia = 3) {
  const linhas = [];
  for (const it of [...itens].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const ultima = linhas.at(-1);
    if (ultima && Math.abs(it.y - ultima.y) <= tolerancia)
      ultima.itens.push(it);
    else linhas.push({ y: it.y, itens: [it] });
  }
  return linhas.map((l) =>
    l.itens
      .sort((a, b) => a.x - b.x)
      .map((i) => i.texto)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

const textoDe = (itens) => emLinhas(itens).join(" ");
const acha = (itens, texto) => itens.find((i) => i.texto === texto);

// O formato do Santander: o cabeçalho da tabela e o resumo
export function ehExtratoSantander(paginas) {
  const primeira = paginas[0] ?? [];
  return (
    paginas.some((p) => acha(p, "DETALHE DOS MOVIMENTOS")) &&
    ["Saldo inicial", "Entradas", "Saídas", "Saldo final"].every((t) =>
      acha(primeira, t),
    ) &&
    paginas.some((p) =>
      ["Data", "Descrição", "Valor", "Saldo"].every((t) => acha(p, t)),
    )
  );
}

// Valor logo abaixo de cada rótulo do resumo, na mesma coluna
function lerResumo(itens) {
  const valorAbaixo = (rotulo) => {
    const r = acha(itens, rotulo);
    if (!r) return null;
    const abaixo = itens.filter(
      (i) => i.y > r.y + 2 && i.y < r.y + 30 && i.x >= r.x - 6 && i.x < r.x + 110,
    );
    return paraCentavos(textoDe(abaixo));
  };
  return {
    saldoInicial: valorAbaixo("Saldo inicial"),
    entradas: valorAbaixo("Entradas"),
    saidas: valorAbaixo("Saídas"),
    saldoFinal: valorAbaixo("Saldo final"),
  };
}

// Movimentos de uma página (na ordem do PDF: do mais novo para o mais antigo)
function movimentosDaPagina(itens) {
  const cab = {
    descricao: acha(itens, "Descrição"),
    valor: acha(itens, "Valor"),
    saldo: acha(itens, "Saldo"),
  };
  if (!cab.descricao || !cab.valor || !cab.saldo) return [];

  // Limites das colunas (os valores ficam um pouco à esquerda do título)
  const xDescricao = cab.descricao.x - 3;
  const xValor = cab.valor.x - 15;
  const xSaldo = cab.saldo.x - 10;
  const abaixoDoCabecalho = cab.valor.y + 2;

  const datas = itens.filter(
    (i) => DATA.test(i.texto) && i.x < xDescricao && i.y > abaixoDoCabecalho,
  );
  const linhas = datas.map((d) => ({ data: d, itens: [] }));

  // Cada texto das colunas vai para a data mais próxima na altura
  for (const it of itens) {
    if (it.x < xDescricao || it.y <= abaixoDoCabecalho) continue;
    let melhor = null;
    for (const l of linhas) {
      const dist = Math.abs(l.data.y - it.y);
      if (dist < 16 && (!melhor || dist < melhor.dist)) melhor = { l, dist };
    }
    melhor?.l.itens.push(it);
  }

  return linhas
    .sort((a, b) => a.data.y - b.data.y)
    .map(({ data, itens: doMovimento }) => {
      const coluna = (de, ate) =>
        doMovimento.filter((i) => i.x >= de && i.x < ate);
      const [tipo = "", ...resto] = emLinhas(coluna(xDescricao, xValor));
      return {
        data: paraISO(data.texto),
        tipo,
        contraparte: resto.join(" "),
        valor: paraCentavos(textoDe(coluna(xValor, xSaldo))),
        saldo: paraCentavos(textoDe(coluna(xSaldo, Infinity))),
      };
    });
}

// O valor de verdade (a configuração inicial não tem o olho)
const reais = (centavos) => brl(centavos / 100);

// paginas: [[{ texto, x, y }], ...] (uma lista de itens por página)
// Devolve { modelo, titular, periodo, resumo, movimentos } com os valores
// em centavos e os movimentos do mais antigo para o mais novo.
// Lança um Error com a mensagem para o usuário se não der para ler.
export function lerExtrato(paginas) {
  if (!ehExtratoSantander(paginas))
    throw new Error(
      "Não reconhecemos este extrato. Por enquanto lemos o extrato em PDF do app do Santander.",
    );

  const primeira = paginas[0];
  const textoPrimeira = emLinhas(primeira).join("\n");
  const periodo = textoPrimeira.match(
    /Período:\s*(\d{2}\/\d{2}\/\d{4})\s*a\s*(\d{2}\/\d{2}\/\d{4})/,
  );
  const titular = textoPrimeira.match(/Nome:\s*(.+)/)?.[1].trim() ?? "";
  const resumo = lerResumo(primeira);

  // O PDF lista do mais novo para o mais antigo: inverte tudo
  const movimentos = paginas
    .flatMap((p) => movimentosDaPagina(p))
    .reverse()
    .map((m, i) => ({ ...m, ordem: i }));

  conferir(resumo, movimentos);

  return {
    modelo: "santander",
    titular,
    periodo: periodo
      ? { inicio: paraISO(periodo[1]), fim: paraISO(periodo[2]) }
      : null,
    resumo,
    movimentos,
  };
}

// Confere o que foi lido com o próprio extrato (ver o topo do arquivo)
export function conferir(resumo, movimentos) {
  const falha = (detalhe) => {
    const erro = new Error(
      `Não conseguimos ler este extrato com segurança (${detalhe}). Nada foi importado.`,
    );
    erro.detalhe = detalhe;
    throw erro;
  };

  if (Object.values(resumo).some((v) => v == null))
    falha("o resumo do topo não foi encontrado");
  if (!movimentos.length) falha("nenhum movimento encontrado");

  const ilegivel = movimentos.find((m) => m.valor == null || m.saldo == null);
  if (ilegivel) falha(`linha de ${ilegivel.data} sem valor ou saldo`);

  const entradas = movimentos
    .filter((m) => m.valor > 0)
    .reduce((s, m) => s + m.valor, 0);
  const saidas = movimentos
    .filter((m) => m.valor < 0)
    .reduce((s, m) => s - m.valor, 0);
  if (entradas !== resumo.entradas)
    falha(
      `entradas somam ${reais(entradas)}, o resumo diz ${reais(resumo.entradas)}`,
    );
  if (saidas !== resumo.saidas)
    falha(`saídas somam ${reais(saidas)}, o resumo diz ${reais(resumo.saidas)}`);

  // Saldo linha a linha, a partir do saldo inicial
  let saldo = resumo.saldoInicial;
  for (const m of movimentos) {
    saldo += m.valor;
    if (saldo !== m.saldo) falha(`o saldo não fecha na linha de ${m.data}`);
  }
  if (saldo !== resumo.saldoFinal) falha("o saldo final não fecha");
}
