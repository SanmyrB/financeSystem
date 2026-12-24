import { describe, expect, it } from "vitest";
import { lerEmPaginas } from "../paginacao";

// Servidor de mentira: guarda "linhas" e, como o Supabase, devolve no
// máximo "maximo" por consulta. Só informa o total quando ele é pedido.
function servidor(total, { maximo = 1000, comTotal = true, atraso } = {}) {
  const linhas = Array.from({ length: total }, (_, i) => ({ id: i + 1 }));
  const pedidos = [];
  const consulta = (opcoes) => ({
    range(de, ate) {
      pedidos.push({ de, ate, contar: opcoes?.count === "exact" });
      const resposta = {
        data: linhas.slice(de, Math.min(ate + 1, de + maximo)),
        error: null,
        count: comTotal && opcoes?.count === "exact" ? total : null,
      };
      // atraso(de): ms até responder (para testar respostas fora de ordem)
      const ms = atraso?.(de) ?? 0;
      return new Promise((ok) => setTimeout(() => ok(resposta), ms));
    },
  });
  return { linhas, pedidos, consulta };
}

describe("leitura em páginas", () => {
  it("lista vazia: uma consulta só", async () => {
    const s = servidor(0);
    expect(await lerEmPaginas(s.consulta)).toEqual([]);
    expect(s.pedidos).toHaveLength(1);
  });

  it("até 1000 linhas: uma consulta só, como antes", async () => {
    for (const total of [1, 999, 1000]) {
      const s = servidor(total);
      expect(await lerEmPaginas(s.consulta)).toEqual(s.linhas);
      expect(s.pedidos).toEqual([{ de: 0, ate: 999, contar: true }]);
    }
  });

  it("mais de 1000 linhas: lê tudo, na ordem, sem repetir", async () => {
    const s = servidor(2500);
    const lidas = await lerEmPaginas(s.consulta);
    expect(lidas).toEqual(s.linhas);
    expect(s.pedidos).toEqual([
      { de: 0, ate: 999, contar: true },
      { de: 1000, ate: 1999, contar: false },
      { de: 2000, ate: 2999, contar: false },
    ]);
  });

  it("servidor que entrega menos que 1000 por vez: usa o tamanho dele", async () => {
    const s = servidor(1200, { maximo: 500 });
    expect(await lerEmPaginas(s.consulta)).toEqual(s.linhas);
    expect(s.pedidos.map((p) => p.de)).toEqual([0, 500, 1000]);
  });

  it("mantém a ordem mesmo se as páginas chegarem fora de ordem", async () => {
    // A página do meio demora mais que a última
    const s = servidor(3500, { atraso: (de) => (de === 1000 ? 30 : 0) });
    expect(await lerEmPaginas(s.consulta)).toEqual(s.linhas);
  });

  it("sem o total, segue página a página até vir uma vazia", async () => {
    const s = servidor(2000, { comTotal: false });
    expect(await lerEmPaginas(s.consulta)).toEqual(s.linhas);
    expect(s.pedidos.map((p) => p.de)).toEqual([0, 1000, 2000]);
  });

  it("erro em qualquer página vira erro da leitura (nada pela metade)", async () => {
    const falha = new Error("sem conexão");
    const consulta = () => ({
      range: async (de) =>
        de === 0
          ? { data: Array(1000).fill({}), error: null, count: 1500 }
          : { data: null, error: falha },
    });
    await expect(lerEmPaginas(consulta)).rejects.toBe(falha);
  });

  it("erro na primeira página", async () => {
    const falha = new Error("permissão negada");
    const consulta = () => ({
      range: async () => ({ data: null, error: falha }),
    });
    await expect(lerEmPaginas(consulta)).rejects.toBe(falha);
  });
});
