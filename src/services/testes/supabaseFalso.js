// ---------------------------------------------------------------------
// Supabase de mentira para os testes dos serviços (só os testes importam
// este arquivo). Guarda tabelas na memória, anota cada consulta e, como o
// de verdade, devolve no máximo 1000 linhas por vez.
//
// Uso no teste:
//   vi.mock("./connectionLogin", async () => (await import("./testes/supabaseFalso")).conexaoFalsa);
//   vi.mock("./espacoAtivo", async () => (await import("./testes/supabaseFalso")).espacoAtivoFalso);
// ---------------------------------------------------------------------

export const banco = {
  tabelas: {}, // { lancamentos: [...], ... }
  consultas: [], // { tabela, campos, filtros, ordem, faixa, metodo }
  usuario: "u1",
  espaco: "eu",
  erro: null, // se definido, toda consulta responde com este erro
  portao: null, // se definido (promessa), as respostas esperam por ele
  portaoLeitura: null, // o mesmo, só para as leituras (select)
  ouvintes: [],
};

export function zerarBanco() {
  banco.tabelas = {};
  banco.consultas = [];
  banco.usuario = "u1";
  banco.espaco = "eu";
  banco.erro = null;
  banco.portao = null;
  banco.portaoLeitura = null;
}

// Simula um aviso do Supabase Auth (SIGNED_IN, SIGNED_OUT...)
export function avisarSessao(evento, usuario) {
  for (const ouvinte of banco.ouvintes) {
    ouvinte(evento, usuario ? { user: { id: usuario } } : null);
  }
}

const ESCRITAS = ["insert", "update", "delete", "upsert"];

function consulta(tabela) {
  const q = { tabela, filtros: [], ordem: [], metodo: "select" };
  banco.consultas.push(q);

  const responder = () => {
    if (banco.erro) return { data: null, error: banco.erro, count: null };
    if (q.metodo !== "select") {
      return { data: q.unico ? {} : [], error: null, count: null };
    }
    // Filtros de igualdade valem para as linhas que têm o campo
    const linhas = (banco.tabelas[tabela] ?? []).filter((linha) =>
      q.filtros.every(
        ([f, campo, valor]) => f !== "eq" || !(campo in linha) || linha[campo] === valor,
      ),
    );
    const [de, ate] = q.faixa ?? [0, 999];
    const pagina = linhas.slice(de, Math.min(ate + 1, de + 1000));
    return {
      data: q.unico ? (pagina[0] ?? null) : pagina,
      error: null,
      count: q.contar ? linhas.length : null,
    };
  };

  const construtor = new Proxy(
    {},
    {
      get(_, nome) {
        if (typeof nome === "symbol") return undefined;
        if (nome === "then") {
          return (ok, falha) =>
            Promise.resolve(
              q.metodo === "select"
                ? (banco.portaoLeitura ?? banco.portao)
                : banco.portao,
            )
              .then(responder)
              .then(ok, falha);
        }
        return (...args) => {
          if (nome === "select") {
            q.campos = args[0] ?? "*";
            q.contar = args[1]?.count === "exact";
          } else if (nome === "order") {
            q.ordem.push([args[0], args[1]?.ascending ?? true]);
          } else if (nome === "range") {
            q.faixa = args;
          } else if (ESCRITAS.includes(nome)) {
            q.metodo = nome;
          } else if (nome === "single" || nome === "maybeSingle") {
            q.unico = true;
          } else {
            q.filtros.push([nome, ...args]);
          }
          return construtor;
        };
      },
    },
  );
  return construtor;
}

// Chamada de função do banco: responde sempre sem dados. Como a de verdade,
// aceita filtros, ordem e faixa depois (funções que devolvem tabela).
function chamada(nome, args, opcoes) {
  const q = { rpc: nome, args, filtros: [], ordem: [], metodo: "select" };
  q.contar = opcoes?.count === "exact";
  banco.consultas.push(q);
  const responder = () =>
    banco.erro
      ? { data: null, error: banco.erro, count: null }
      : { data: null, error: null, count: q.contar ? 0 : null };
  const construtor = new Proxy(
    {},
    {
      get(_, metodo) {
        if (typeof metodo === "symbol") return undefined;
        if (metodo === "then")
          return (ok, falha) =>
            Promise.resolve(banco.portao).then(responder).then(ok, falha);
        return (...a) => {
          if (metodo === "select") q.campos = a[0] ?? "*";
          else if (metodo === "order") q.ordem.push([a[0], a[1]?.ascending ?? true]);
          else if (metodo === "range") q.faixa = a;
          else q.filtros.push([metodo, ...a]);
          return construtor;
        };
      },
    },
  );
  return construtor;
}

export const conexaoFalsa = {
  supabase: {
    from: consulta,
    rpc: chamada,
    auth: {
      onAuthStateChange(ouvinte) {
        banco.ouvintes.push(ouvinte);
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
  },
};

export const espacoAtivoFalso = {
  espacoAtivo: async () => banco.espaco,
  espacoIndividual: async () => "eu",
  escolherEspaco: async (id) => {
    banco.espaco = id;
  },
  escopoAtivo: async () => ({ usuario: banco.usuario, espaco: banco.espaco }),
  escopoAgora: () => ({ usuario: banco.usuario, espaco: banco.espaco }),
  conferirEspacoAtivo: async () => false,
};
