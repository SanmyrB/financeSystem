// Teste de fumaça do Início e do Orçamento: desenham sem quebrar no espaço
// pessoal, na Família, com o cache vazio e enquanto os espaços carregam.
// Só o primeiro desenho (sem navegador, as leituras não rodam): o que já
// está no cache (.agora) aparece na hora, e o resto fica no esqueleto.
import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";

const { estado, leitura, LISTA, CATEGORIAS, Nada, SoFilhos } = vi.hoisted(() => {
  // cheio: o cache já tem os dados (voltando à página); vazio: primeira vez
  const estado = { cheio: true };
  function leitura(dados) {
    const f = async () => dados;
    f.agora = () => (estado.cheio ? dados : undefined);
    f.tabelas = [];
    return f;
  }
  const LISTA = [
    { id: 1, data: "2026-12-05", tipo: "saida", valor: 50, categoria_id: 1, categorias: { nome: "Mercado", grupo: "essencial" } },
    { id: 2, data: "2026-12-01", tipo: "entrada", valor: 1000, categoria_id: 2, categorias: { nome: "Salário", grupo: null } },
    { id: 3, data: "2026-12-02", tipo: "aporte", valor: 100, categoria_id: null, categorias: null },
  ];
  const CATEGORIAS = [
    { id: 1, nome: "Mercado", tipo: "saida", grupo: "essencial", ativa: true, valor_orcado: 40 },
    { id: 2, nome: "Salário", tipo: "entrada", grupo: null, ativa: true, valor_orcado: 1000 },
    { id: 4, nome: "Bar", tipo: "saida", grupo: null, ativa: true, valor_orcado: null },
  ];
  const Nada = () => null;
  const SoFilhos = ({ children }) => children ?? null;
  return { estado, leitura, LISTA, CATEGORIAS, Nada, SoFilhos };
});

vi.mock("../../services/connectionLogin", () => ({
  supabase: { auth: { onAuthStateChange: () => {}, getSession: async () => ({ data: { session: null } }) } },
}));
vi.mock("../../services/espacoAtivo", () => ({
  escopoAgora: () => null,
  escopoAtivo: async () => ({ usuario: "u", espaco: "e" }),
}));
vi.mock("../../services/searchData", () => ({
  buscarLancamentosDoMes: leitura({ lista: LISTA, porData: LISTA }),
  buscarSaldoAte: leitura({ total: 500, porCarteira: { Conta: 300, Outra: 200 } }),
  buscarGastosEntre: leitura([]),
  buscarLimitesDeData: leitura({ min: "2026-01-01", max: "2026-12-31" }),
  buscarLancamentos: leitura(LISTA),
}));
vi.mock("../../services/janelaDaFamilia", () => ({
  buscarJanelaDoMes: leitura({
    lista: LISTA.slice(0, 1).map((l) => ({ ...l, categoria_id: "nome:mercado" })),
    porData: [],
  }),
  buscarJanelaEntre: leitura([]),
  buscarJanelaPorData: leitura([]),
  buscarLimitesDaJanela: leitura({ min: "2026-01-01", max: "2026-12-31" }),
}));
vi.mock("../../services/familia", () => ({
  buscarMetasDaFamilia: leitura([]),
  buscarAportesDaFamilia: leitura([{ id: 9, tipo: "aporte", valor: "30", meta_id: 1, data: "2026-12-03" }]),
}));
vi.mock("../../services/searchCategory", () => ({
  buscarCategorias: leitura(CATEGORIAS),
  buscarHistorico: leitura([]),
  buscarRealizado: leitura(LISTA),
  buscarBeneficios: leitura([{ id: 7, nome: "VR", credito_mensal: 300 }]),
  buscarLigacoesBeneficios: leitura([{ carteira_id: 7, categoria_id: 1 }]),
  atualizarCategoria: async () => {},
  criarCategoria: async () => {},
  desligarCategoria: async () => {},
  ligarCategoria: async () => {},
  salvarCreditoMensal: async () => {},
  salvarOrcado: async () => {},
}));
vi.mock("../../services/investimentos", () => ({ buscarMetasCalculadas: leitura([]) }));
vi.mock("../../services/searchCards", () => ({
  buscarCartoes: leitura([]),
  buscarComprasNoCredito: leitura([]),
  buscarFaturasPagas: leitura([]),
}));
vi.mock("../../services/ninho", () => ({
  ninhoDeHoje: () => ({ barro: 5, dias: ["a"], seguidas: 2 }),
  registrarOlhadaDeHoje: async () => null,
  ligarJogo: async () => {},
}));
vi.mock("../../hooks/useMoeda", () => ({
  default: () => ({ brl: (v) => `R$${Number(v).toFixed(2)}`, compacto: (v) => String(v) }),
}));
// Partes com leitura própria ou janelas: fora deste teste
vi.mock("../../components/Cabecalho", () => ({ default: SoFilhos }));
vi.mock("../../components/TutorialDaPagina", () => ({ default: Nada }));
vi.mock("../../components/SaldoDaCasa", () => ({ default: Nada }));
vi.mock("../../components/ModalTransacao", () => ({ default: Nada }));
vi.mock("../../components/JanelaCategorias", () => ({ default: Nada }));
vi.mock("../../components/ModalCategoria", () => ({ default: Nada }));
vi.mock("../../components/selectMonth", () => ({ default: Nada }));

const { default: Inicio } = await import("../dashboard");
const { default: Orcamento } = await import("../budget");

const PESSOAL = { carregando: false, naFamilia: false, familia: null };
const FAMILIA = { carregando: false, naFamilia: true, familia: { id: "f", nome: "Casa", membros: [1, 2, 3] } };
const CARREGANDO = { carregando: true, naFamilia: false, familia: null };

// O texto da página, sem as tags
function desenhar(Pagina, espacos, cheio = true) {
  estado.cheio = cheio;
  const html = renderToString(
    <MemoryRouter>
      <Routes>
        <Route element={<Outlet context={espacos} />}>
          <Route index element={<Pagina session={{ user: { id: "u", user_metadata: {} } }} />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  return html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

describe("Início", () => {
  it("no espaço pessoal, com o cache cheio: a sobra e o que entrou e saiu", () => {
    const texto = desenhar(Inicio, PESSOAL);
    expect(texto).toMatch(/Sobra(m|ram) R\$950\.00/);
    expect(texto).toContain("Depois do que você guardou");
    expect(texto).toContain("R$1000.00");
  });

  it("na Família: os gastos da casa, sem sobra", () => {
    const texto = desenhar(Inicio, FAMILIA);
    expect(texto).toContain("gastos da casa");
    expect(texto).not.toMatch(/Sobra(m|ram)/);
  });

  it("com o cache vazio e enquanto os espaços carregam: sem números", () => {
    for (const [espacos, cheio] of [[PESSOAL, false], [CARREGANDO, true]]) {
      const texto = desenhar(Inicio, espacos, cheio);
      expect(texto).not.toMatch(/Sobra(m|ram)/);
      expect(texto).not.toContain("R$1000.00");
    }
  });
});

describe("Orçamento", () => {
  it("no espaço pessoal: as categorias com o orçado", () => {
    const texto = desenhar(Orcamento, PESSOAL);
    expect(texto).toContain("Mercado");
    expect(texto).toContain("Salário");
  });

  it("na Família: sem o grupo Entradas", () => {
    const texto = desenhar(Orcamento, FAMILIA);
    expect(texto).toContain("Mercado");
    expect(texto).not.toContain("Salário");
  });

  it("com o cache vazio e enquanto os espaços carregam: desenha sem quebrar", () => {
    expect(desenhar(Orcamento, PESSOAL, false)).not.toContain("Salário");
    expect(() => desenhar(Orcamento, CARREGANDO)).not.toThrow();
  });
});
