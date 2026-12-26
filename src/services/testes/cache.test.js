import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { avisarSessao, banco, zerarBanco } from "../testes/supabaseFalso";

vi.mock("../connectionLogin", async () =>
  (await import("../testes/supabaseFalso")).conexaoFalsa,
);
vi.mock("../espacoAtivo", async () =>
  (await import("../testes/supabaseFalso")).espacoAtivoFalso,
);

const {
  FRESCO_MS,
  TUDO,
  derivada,
  juntas,
  leituraFixa,
  leituraQueEspera,
  limparCache,
  tamanhoDoCache,
} = await import("../cache");
const searchData = await import("../searchData");
const searchCards = await import("../searchCards");
const searchCategory = await import("../searchCategory");
const investimentos = await import("../investimentos");
const familia = await import("../familia");
const convite = await import("../convite");
const categoriasDivididas = await import("../categoriasDivididas");
const janelaDaFamilia = await import("../janelaDaFamilia");
const saldoDaCasa = await import("../saldoDaCasa");
const primeiroAcesso = await import("../primeiroAcesso");
const avisos = await import("../avisos");
const impostoDeRenda = await import("../impostoDeRenda");

const MODULOS = {
  searchData,
  searchCards,
  searchCategory,
  investimentos,
  familia,
  convite,
  categoriasDivididas,
  janelaDaFamilia,
  saldoDaCasa,
  primeiroAcesso,
  avisos,
  impostoDeRenda,
};

// Funções exportadas dos serviços, com o módulo de onde vêm. Uma função
// reexportada por outro módulo (calço) conta uma vez só.
const vistas = new Set();
const exportadas = Object.entries(MODULOS).flatMap(([modulo, m]) =>
  Object.entries(m)
    .filter(([, f]) => typeof f === "function" && !vistas.has(f))
    .map(([nome, f]) => {
      vistas.add(f);
      return { modulo, nome, f };
    }),
);
const leiturasComCache = exportadas.filter((e) => e.f.agora);
const gravacoes = exportadas.filter((e) => e.f.invalida);

// Leituras que de propósito não passam pelo cache: precisam estar sempre em
// dia (convite, Família, configuração inicial) ou não são do espaço
const LEITURAS_SEM_CACHE = [
  "cartoesPagosPelaCarteira",
  "buscarFamilia",
  "buscarConviteAtivo",
  "verConvite",
  "buscarConfiguracao",
  "buscarMensagensEnviadas",
];

// Argumentos de exemplo de cada leitura com cache
const DEZ = ["2026-12-01", "2027-01-01"];
const ARGUMENTOS = {
  buscarLancamentos: DEZ,
  buscarLancamentosDoMes: DEZ,
  buscarTransacoes: DEZ,
  buscarGastosEntre: ["2026-06-01", "2026-12-01"],
  buscarSaldoAte: ["2027-01-01"],
  buscarLimitesDeData: [],
  buscarCategoriasAtivas: [],
  buscarContas: [],
  buscarDivisoes: ["f1"],
  buscarGastosDivididos: ["f1"],
  buscarComprasDaCasaNoCredito: ["2026-12-01"],
  buscarMetasDaFamilia: ["f1"],
  buscarAportesDaFamilia: [],
  buscarSaidasDaFamilia: ["f1"],
  buscarAcertos: ["f1"],
  buscarDadosDoSaldo: ["f1"],
  buscarCompartilhamentos: ["f1"],
  buscarCategoriasPessoais: [],
  buscarCategoriasDaFamilia: ["f1"],
  buscarJanelaDoMes: DEZ,
  buscarJanelaEntre: DEZ,
  buscarJanelaPorData: DEZ,
  buscarLimitesDaJanela: [],
  buscarCartoes: [],
  buscarComprasNoCredito: ["2026-09-01"],
  buscarCarteiras: [],
  buscarFaturasPagas: ["2026-09-01"],
  buscarMovimentosDasCarteiras: ["2026-12-13"],
  buscarCategorias: [],
  buscarRealizado: DEZ,
  buscarHistorico: ["2026-06-01", "2026-12-01"],
  buscarBeneficios: [],
  buscarLigacoesBeneficios: [],
  buscarCarteirasDeConta: [],
  buscarDadosInvestimentos: ["2026-12-13"],
  buscarMetasCalculadas: ["2026-12-13"],
  buscarPaginaDeInvestimentos: ["2026-12-13"],
  buscarLixeira: [],
  buscarAvisos: [],
  souAdministrador: [],
  // Resumo para o Imposto de Renda
  buscarTodasAsCarteiras: [],
  buscarSaidasDoAno: [2026],
  buscarResumoDoImpostoDeRenda: [2026, "2026-12-13"],
};

// Argumentos de exemplo das gravações (as que não estão aqui recebem um id)
const ARGUMENTOS_GRAVACAO = {
  criarCompraParcelada: [
    { valorTotal: 100, parcelas: 2, data: "2026-12-01", descricao: "x" },
  ],
  pagarFatura: [{ cartaoId: 1, vencimento: "2026-12-10", valor: 10, data: "2026-12-10" }],
  registrarAtualizacao: [{ aplicacao_id: 1, data: "2026-12-13", saldo: 10 }],
  enviarMensagem: [{ titulo: "Oi", texto: "Texto" }],
  criarLancamentosImportados: [[{ data: "2026-12-05", tipo: "saida", valor: 10 }]],
};

// O que cada gravação tira do cache (tabelas do banco em que ela mexe)
const INVALIDA = {
  // Transações: nova, edição, exclusão
  criarLancamento: ["lancamentos"],
  criarCompraParcelada: ["lancamentos", "compras_parceladas"],
  // Importação do extrato em qualquer mês
  criarLancamentosImportados: ["lancamentos"],
  atualizarLancamento: ["lancamentos"],
  atualizarVariosLancamentos: ["lancamentos"],
  excluirLancamento: ["lancamentos", "compras_parceladas", "faturas_pagas"],
  excluirVariosLancamentos: ["lancamentos", "compras_parceladas", "faturas_pagas"],
  excluirCompraParcelada: ["lancamentos", "compras_parceladas"],
  // Lixeira: restaurar traz de volta parcelas e faturas pagas
  restaurarDaLixeira: ["lancamentos", "compras_parceladas", "faturas_pagas"],
  restaurarCompra: ["lancamentos", "compras_parceladas", "faturas_pagas"],
  // Gasto da casa pago com o próprio dinheiro (Família + reflexo pessoal)
  // Pagamento de fatura
  pagarFatura: ["faturas_pagas", "lancamentos"],
  desfazerPagamentoFatura: ["faturas_pagas", "lancamentos"],
  // Carteiras e cartões
  criarCarteira: ["carteiras"],
  atualizarCarteira: ["carteiras"],
  criarCartao: ["cartoes"],
  atualizarCartao: ["cartoes"],
  // Orçamento: categorias, orçado, benefícios
  criarCategoria: ["categorias"],
  atualizarCategoria: ["categorias", "lancamentos"], // privada marca os lançamentos
  salvarOrcado: ["categorias"],
  ligarCategoria: ["carteira_categorias"],
  desligarCategoria: ["carteira_categorias"],
  salvarCreditoMensal: ["carteiras"],
  // Metas e investimentos
  criarMeta: ["metas"],
  atualizarMeta: ["metas"],
  criarAplicacao: ["aplicacoes"],
  atualizarAplicacao: ["aplicacoes"],
  registrarMovimento: ["lancamentos"],
  excluirMovimento: ["lancamentos"],
  registrarAtualizacao: ["aplicacao_atualizacoes"],
  excluirAtualizacao: ["aplicacao_atualizacoes"],
  // Sino de avisos e mensagens do administrador
  marcarAvisosLidos: ["avisos"],
  enviarMensagem: ["avisos"],
  apagarMensagem: ["avisos"],
  // Importação de extrato (configuração inicial) e Família: apagam tudo
  concluirConfiguracao: TUDO,
  criarFamilia: TUDO,
  aceitarConvite: TUDO,
  sairDaFamilia: TUDO,
  renomearFamilia: ["espacos"],
  criarConvite: ["espaco_convites"],
  cancelarConvite: ["espaco_convites"],
  // Divisão dos gastos da casa
  proporDivisao: ["divisoes", "divisao_aceites"],
  aceitarDivisao: ["divisoes", "divisao_aceites"],
  apagarProposta: ["divisoes", "divisao_aceites", "avisos"],
  registrarAcerto: ["acertos"],
  apagarAcerto: ["acertos"],
  // O que cada um divide com a Família (modelo 2)
  dividirCategoria: ["compartilhamentos"],
  pararDeDividir: ["compartilhamentos"],
  voltarADividir: ["compartilhamentos"],
  mudarComQuem: ["compartilhamentos"],
  desfazerDivisao: ["compartilhamentos"],
  criarCategoriaPessoal: ["categorias"],
};

const ler = (nome) => {
  const { f } = leiturasComCache.find((e) => e.nome === nome);
  return f(...ARGUMENTOS[nome]);
};
const temNoCache = (nome) =>
  leiturasComCache.find((e) => e.nome === nome).f.agora(...ARGUMENTOS[nome]) !==
  undefined;
const lerTudo = () => Promise.all(Object.keys(ARGUMENTOS).map(ler));
const consultasA = (tabela) =>
  banco.consultas.filter((q) => q.tabela === tabela && q.metodo === "select");

beforeEach(() => {
  zerarBanco();
  limparCache();
  avisarSessao("INITIAL_SESSION", "u1");
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------

describe("chave: usuário + espaço ativo + mês", () => {
  it("a mesma leitura no mesmo mês vem do cache, sem consultar", async () => {
    await searchData.buscarTransacoes(...DEZ);
    await searchData.buscarTransacoes(...DEZ);
    expect(consultasA("lancamentos")).toHaveLength(1);
  });

  it("outro mês é outra chave", async () => {
    await searchData.buscarTransacoes(...DEZ);
    await searchData.buscarTransacoes("2026-11-01", "2026-12-01");
    expect(consultasA("lancamentos")).toHaveLength(2);
  });

  it("Eu e Família não se misturam", async () => {
    banco.tabelas.lancamentos = [
      { id: 1, espaco_id: "eu", data: "2026-12-10" },
      { id: 2, espaco_id: "familia", data: "2026-12-10" },
    ];
    const ids = (r) => r?.lista.map((l) => l.id);
    expect(ids(await searchData.buscarTransacoes(...DEZ))).toEqual([1]);

    banco.espaco = "familia"; // trocou no seletor
    expect(searchData.buscarTransacoes.agora(...DEZ)).toBeUndefined();
    expect(ids(await searchData.buscarTransacoes(...DEZ))).toEqual([2]);

    banco.espaco = "eu"; // voltou: o do Eu continua lá, só ele
    expect(ids(searchData.buscarTransacoes.agora(...DEZ))).toEqual([1]);
    expect(consultasA("lancamentos")).toHaveLength(2);
  });

  it("o usuário faz parte da chave", async () => {
    await searchData.buscarTransacoes(...DEZ);
    banco.usuario = "u2";
    // Outra conta não lê o que é da primeira, nem antes de consultar
    expect(searchData.buscarTransacoes.agora(...DEZ)).toBeUndefined();
    await searchData.buscarTransacoes(...DEZ);
    expect(consultasA("lancamentos")).toHaveLength(2);
  });
});

describe("frescor", () => {
  it(`por ${FRESCO_MS / 1000} s não consulta; depois mostra o que tem e atualiza`, async () => {
    const relogio = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    banco.tabelas.cartoes = [{ id: 1, nome: "Antigo" }];
    await searchCards.buscarCartoes();

    relogio.mockReturnValue(1_000_000 + FRESCO_MS - 1);
    await searchCards.buscarCartoes();
    expect(consultasA("cartoes")).toHaveLength(1);

    // A outra pessoa da Família mudou o cartão em outro aparelho
    banco.tabelas.cartoes = [{ id: 1, nome: "Novo" }];
    relogio.mockReturnValue(1_000_000 + FRESCO_MS + 1);
    // A página abre com o que já tinha...
    expect(searchCards.buscarCartoes.agora()).toEqual([{ id: 1, nome: "Antigo" }]);
    // ...e a busca traz o novo
    expect(await searchCards.buscarCartoes()).toEqual([{ id: 1, nome: "Novo" }]);
    expect(searchCards.buscarCartoes.agora()).toEqual([{ id: 1, nome: "Novo" }]);
    expect(consultasA("cartoes")).toHaveLength(2);
  });

  it("duas leituras iguais ao mesmo tempo viram uma consulta", async () => {
    let abrir;
    banco.portaoLeitura = new Promise((ok) => (abrir = ok));
    const a = searchCards.buscarCartoes();
    const b = searchCards.buscarCartoes();
    abrir();
    await Promise.all([a, b]);
    expect(consultasA("cartoes")).toHaveLength(1);
  });

  it("erro não fica guardado: a próxima leitura tenta de novo", async () => {
    banco.erro = new Error("sem conexão");
    await expect(searchCards.buscarCartoes()).rejects.toThrow("sem conexão");
    expect(searchCards.buscarCartoes.agora()).toBeUndefined();
    banco.erro = null;
    banco.tabelas.cartoes = [{ id: 1 }];
    expect(await searchCards.buscarCartoes()).toEqual([{ id: 1 }]);
  });
});

describe("gravações invalidam o que mudou", () => {
  it("nova transação: Dashboard, Transações, Carteira, Orçamento e Investimentos releem; cartões e categorias não", async () => {
    await lerTudo();
    await searchData.criarLancamento({ descricao: "Mercado", valor: 10 });
    for (const nome of [
      "buscarLancamentos", // Revisão da semana
      "buscarLancamentosDoMes", // Dashboard
      "buscarSaldoAte",
      "buscarGastosEntre",
      "buscarLimitesDeData",
      "buscarTransacoes", // Transações
      "buscarComprasNoCredito", // Carteira
      "buscarMovimentosDasCarteiras",
      "buscarRealizado", // Orçamento
      "buscarHistorico",
      "buscarDadosInvestimentos", // Investimentos (e metas do Dashboard)
      "buscarMetasCalculadas",
    ]) {
      expect(temNoCache(nome), nome).toBe(false);
    }
    for (const nome of ["buscarCartoes", "buscarCarteiras", "buscarCategorias", "buscarContas"]) {
      expect(temNoCache(nome), nome).toBe(true);
    }
  });

  it("pagamento de fatura: saldos e faturas releem", async () => {
    await lerTudo();
    await searchCards.pagarFatura(...ARGUMENTOS_GRAVACAO.pagarFatura);
    expect(temNoCache("buscarFaturasPagas")).toBe(false);
    expect(temNoCache("buscarSaldoAte")).toBe(false);
    expect(temNoCache("buscarMovimentosDasCarteiras")).toBe(false);
    expect(temNoCache("buscarCartoes")).toBe(true);
  });

  it("orçado salvo: categorias releem no Dashboard, Orçamento e Transações", async () => {
    await lerTudo();
    await searchCategory.salvarOrcado(5, 300);
    expect(temNoCache("buscarCategorias")).toBe(false);
    expect(temNoCache("buscarCategoriasAtivas")).toBe(false);
    expect(temNoCache("buscarTransacoes")).toBe(false); // mostra o nome da categoria
    expect(temNoCache("buscarCartoes")).toBe(true);
  });

  it("importação do extrato (configuração inicial) apaga tudo", async () => {
    await lerTudo();
    expect(tamanhoDoCache()).toBeGreaterThan(0);
    await primeiroAcesso.concluirConfiguracao({});
    expect(tamanhoDoCache()).toBe(0);
  });

  it("gravação que falha também invalida (pode ter gravado uma parte)", async () => {
    await lerTudo();
    banco.erro = new Error("falhou no meio");
    await expect(searchData.criarCompraParcelada(...ARGUMENTOS_GRAVACAO.criarCompraParcelada)).rejects.toThrow();
    expect(temNoCache("buscarTransacoes")).toBe(false);
  });

  it("leitura que estava a caminho durante a gravação não volta para o cache", async () => {
    banco.tabelas.lancamentos = [{ id: 1 }];
    let abrir;
    banco.portaoLeitura = new Promise((ok) => (abrir = ok));
    const lendo = searchData.buscarTransacoes(...DEZ);
    await new Promise((ok) => setTimeout(ok, 0)); // a consulta saiu

    await searchData.criarLancamento({ descricao: "nova" }); // gravou
    abrir(); // a consulta antiga chega depois
    await lendo;
    expect(searchData.buscarTransacoes.agora(...DEZ)).toBeUndefined();

    banco.portaoLeitura = null;
    const antes = consultasA("lancamentos").length;
    await searchData.buscarTransacoes(...DEZ);
    expect(consultasA("lancamentos")).toHaveLength(antes + 1);
  });

  // Para cada gravação: enche o cache com todas as leituras, grava, e
  // confere que saiu exatamente o que dependia das tabelas dela
  it.each(Object.keys(INVALIDA))("%s tira do cache só o que depende dela", async (nome) => {
    const { f } = gravacoes.find((g) => g.nome === nome);
    await lerTudo();
    await f(...(ARGUMENTOS_GRAVACAO[nome] ?? [1, {}])).catch(() => {});
    for (const leitura of leiturasComCache) {
      const depende =
        f.invalida === TUDO || leitura.f.tabelas.some((t) => f.invalida.includes(t));
      expect(temNoCache(leitura.nome), `${leitura.nome} depois de ${nome}`).toBe(!depende);
    }
  });
});

describe("sair da conta ou trocar de usuário apaga o cache", () => {
  it("SIGNED_OUT apaga tudo", async () => {
    await lerTudo();
    avisarSessao("SIGNED_OUT", null);
    expect(tamanhoDoCache()).toBe(0);
    avisarSessao("SIGNED_IN", "u1"); // entrou de novo: nada do que havia
    expect(temNoCache("buscarTransacoes")).toBe(false);
  });

  it("outra pessoa entrando apaga tudo", async () => {
    await lerTudo();
    avisarSessao("SIGNED_IN", "u2");
    expect(tamanhoDoCache()).toBe(0);
  });

  it("renovar o token ou confirmar o código (mesmo usuário) não apaga", async () => {
    await lerTudo();
    const antes = tamanhoDoCache();
    avisarSessao("TOKEN_REFRESHED", "u1");
    avisarSessao("MFA_CHALLENGE_VERIFIED", "u1");
    avisarSessao("SIGNED_IN", "u1");
    expect(tamanhoDoCache()).toBe(antes);
    expect(temNoCache("buscarTransacoes")).toBe(true);
  });
});

it("dados financeiros não vão para o localStorage nem para o sessionStorage", async () => {
  const armazenamento = () => ({
    setItem: vi.fn(),
    getItem: vi.fn(() => null),
    removeItem: vi.fn(),
  });
  vi.stubGlobal("localStorage", armazenamento());
  vi.stubGlobal("sessionStorage", armazenamento());
  try {
    await lerTudo();
    await searchData.criarLancamento({ descricao: "x" });
    await lerTudo();
    expect(localStorage.setItem).not.toHaveBeenCalled();
    expect(sessionStorage.setItem).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

describe("proteções contra gravação ou leitura nova esquecida", () => {
  it("toda função assíncrona dos serviços é leitura com cache, gravação que invalida, ou leitura sem cache de propósito", () => {
    const soltas = exportadas.filter(
      ({ nome, f }) =>
        f.constructor.name === "AsyncFunction" &&
        !f.agora &&
        !f.invalida &&
        !LEITURAS_SEM_CACHE.includes(nome),
    );
    expect(soltas.map((e) => `${e.modulo}.${e.nome}`)).toEqual([]);
  });

  it("cada gravação invalida as tabelas combinadas (tabela acima)", () => {
    const real = Object.fromEntries(gravacoes.map((g) => [g.nome, g.f.invalida]));
    expect(real).toEqual(INVALIDA);
  });

  it("toda leitura com cache tem argumentos de exemplo neste teste", () => {
    expect(leiturasComCache.map((e) => e.nome).sort()).toEqual(
      Object.keys(ARGUMENTOS).sort(),
    );
  });

  // Tabelas que a leitura consulta (inclusive as embutidas, como
  // categorias(nome)) precisam estar na lista de que ela depende
  it.each(Object.keys(ARGUMENTOS))("%s declara todas as tabelas que lê", async (nome) => {
    await ler(nome);
    const lidas = new Set();
    for (const q of banco.consultas) {
      if (q.tabela) lidas.add(q.tabela);
      for (const [, embutida] of (q.campos ?? "").matchAll(/(\w+)\(/g)) {
        lidas.add(embutida);
      }
    }
    const { f } = leiturasComCache.find((e) => e.nome === nome);
    expect([...lidas].filter((t) => !f.tabelas.includes(t))).toEqual([]);
  });
});

// Leituras montadas de outras (sem consulta própria): usam o cache delas
describe("derivada, juntas e leituras fixas", () => {
  // Leitura de mentira: conta as consultas e tem cache só depois da primeira
  function leituraDe(valor, tabelas) {
    let guardado;
    const f = async (...args) => {
      f.consultas++;
      guardado = valor(...args);
      return guardado;
    };
    f.consultas = 0;
    f.agora = () => guardado;
    f.tabelas = tabelas;
    return f;
  }

  it("derivada transforma o resultado e o que já está no cache", async () => {
    const base = leituraDe((mes) => ({ mes, lista: [1, 2] }), ["lancamentos"]);
    const contar = derivada(base, (d, mes) => `${mes}: ${d.lista.length}`);
    expect(contar.agora("2026-12")).toBeUndefined();
    expect(await contar("2026-12")).toBe("2026-12: 2");
    expect(contar.agora("2026-12")).toBe("2026-12: 2");
    expect(contar.tabelas).toEqual(["lancamentos"]);
    expect(base.consultas).toBe(1);
  });

  it("juntas só tem cache quando todas têm, e junta as tabelas", async () => {
    const a = leituraDe(() => "a", ["cartoes"]);
    const b = leituraDe(() => "b", ["faturas_pagas", "cartoes"]);
    const ambas = juntas([a, b], ([x, y]) => x + y);
    expect(ambas.tabelas.sort()).toEqual(["cartoes", "faturas_pagas"]);
    await a();
    expect(ambas.agora()).toBeUndefined();
    expect(await ambas()).toBe("ab");
    expect(ambas.agora()).toBe("ab");
  });

  it("leituraFixa não consulta nada, e a que espera nunca termina", async () => {
    const nula = leituraFixa(null);
    expect(nula.agora()).toBeNull();
    expect(await nula()).toBeNull();
    expect(nula.tabelas).toEqual([]);
    // "ainda sem dados": a tela fica como carregando
    expect(leituraFixa(undefined).agora()).toBeUndefined();
    expect(leituraQueEspera.agora()).toBeUndefined();
    const corrida = await Promise.race([
      leituraQueEspera().then(() => "terminou"),
      new Promise((r) => setTimeout(() => r("ainda esperando"), 20)),
    ]);
    expect(corrida).toBe("ainda esperando");
  });
});
