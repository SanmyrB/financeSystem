// ---------------------------------------------------------------------
// O Supabase devolve no máximo 1000 linhas por consulta (é o padrão; o
// projeto pode configurar menos). Listas que podem passar disso são lidas
// em páginas (a cópia completa do Exportar, services/exportacao.js, também).
//
// consulta(opcoes) monta a consulta, sem o .range(), passando opcoes para
// o .select(): supabase.from(...).select("campos", opcoes).eq(...).order(...)
//
// A primeira página já pede o total ({ count: "exact" }). Se tudo coube,
// é uma consulta só, como antes. Se não, as páginas que faltam são lidas
// ao mesmo tempo, do tamanho que o servidor realmente entregou, e juntadas
// na ordem da consulta.
//
// A consulta precisa de uma ordem estável, terminando numa coluna única
// (como o id): sem ela, o banco pode repetir uma linha em duas páginas e
// deixar outra de fora.
// ---------------------------------------------------------------------

export const LINHAS_POR_PAGINA = 1000;

const CONTAR = { count: "exact" };

export async function lerEmPaginas(consulta) {
  const ler = async (de, tamanho, opcoes) => {
    const { data, error, count } = await consulta(opcoes).range(
      de,
      de + tamanho - 1,
    );
    if (error) throw error;
    return { linhas: data ?? [], total: count };
  };

  const { linhas, total } = await ler(0, LINHAS_POR_PAGINA, CONTAR);
  if (!linhas.length) return linhas;

  // Sem o total (a consulta não repassou as opções): segue página a página
  // até vir uma vazia
  if (total == null) {
    for (;;) {
      const { linhas: mais } = await ler(linhas.length, LINHAS_POR_PAGINA, {});
      if (!mais.length) return linhas;
      linhas.push(...mais);
    }
  }

  if (linhas.length >= total) return linhas;

  const tamanho = linhas.length;
  const inicios = [];
  for (let de = tamanho; de < total; de += tamanho) inicios.push(de);
  const resto = await Promise.all(
    inicios.map((de) => ler(de, tamanho, {}).then((r) => r.linhas)),
  );
  return linhas.concat(...resto);
}
