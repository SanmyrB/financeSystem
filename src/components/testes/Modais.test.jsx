// As janelas de formulário desenham (nova e edição), cada uma dentro da
// Janela comum. Só o desenho inicial: sem navegador, as leituras não rodam.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

vi.mock("../../services/connectionLogin", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({}),
    rpc: async () => ({ data: [] }),
  },
}));

vi.mock("../../hooks/useMoeda", async () => {
  const { formatadores } = await import("../../utils/moeda");
  return { default: () => formatadores(false) };
});

const nada = () => {};
const abrir = async (arquivo) => (await import(`../${arquivo}.jsx`)).default;

// Carrega todas as janelas uma vez antes dos testes, com tempo de sobra: a
// primeira importação, sem nada em cache (como no GitHub), é a lenta
const JANELAS = [
  "JanelaCategorias",
  "JanelaMensagens",
  "ModalAplicacao",
  "modalCartao",
  "ModalCarteira",
  "ModalCategoria",
  "ModalMeta",
  "ModalMovimento",
  "ModalTransacao",
];

describe("janelas de formulário", () => {
  beforeAll(() => Promise.all(JANELAS.map(abrir)), 60_000);

  it("fechadas, não desenham nada", async () => {
    for (const arquivo of ["ModalCarteira", "ModalTransacao"]) {
      const Modal = await abrir(arquivo);
      expect(renderToString(<Modal aberto={false} onFechar={nada} />), arquivo).toBe("");
    }
  });

  it("carteira: nova e edição, com o valor no campo", async () => {
    const Modal = await abrir("ModalCarteira");
    expect(renderToString(<Modal aberto onFechar={nada} />)).toContain("Nova carteira");
    const html = renderToString(
      <Modal aberto onFechar={nada} carteira={{ id: 1, nome: "X", tipo: "conta_corrente", saldo_inicial: 1234.5 }} />,
    );
    expect(html).toContain("Editar carteira");
    expect(html).toContain("1234,50");
    expect(html).toContain("Desativar carteira");
    expect(html).toContain('aria-label="Editar carteira"');
  });

  it("cartão", async () => {
    const Modal = await abrir("modalCartao");
    expect(renderToString(<Modal aberto onFechar={nada} />)).toContain("Novo cartão");
    expect(renderToString(<Modal aberto onFechar={nada} cartao={{ id: 2, nome: "C", limite: 500 }} />)).toContain(
      "500,00",
    );
  });

  it("categoria", async () => {
    const Modal = await abrir("ModalCategoria");
    const html = renderToString(
      <Modal aberto onFechar={nada} categoria={{ id: 3, nome: "Mercado", tipo: "saida", grupo: "essencial", ativa: true }} />,
    );
    expect(html).toContain("Editar categoria");
    expect(html).toContain("Desativar categoria");
    expect(html).toContain("Categoria privada");
  });

  it("aplicação: desativar em vermelho, reativar no tom normal", async () => {
    const Modal = await abrir("ModalAplicacao");
    const aplicacao = { id: 4, nome: "CDB", classe: "renda_fixa", liquidez: "diaria" };
    const ativa = renderToString(<Modal aberto onFechar={nada} aplicacao={{ ...aplicacao, ativa: true }} />);
    expect(ativa).toContain("Editar aplicação");
    expect(ativa).toContain("Desativar");
    expect(ativa).toContain("border-erro");
    const inativa = renderToString(<Modal aberto onFechar={nada} aplicacao={{ ...aplicacao, ativa: false }} />);
    expect(inativa).toContain("Reativar");
    expect(inativa).toContain("border-ardosia");
  });

  it("meta: a Família não oferece reserva de emergência", async () => {
    const Modal = await abrir("ModalMeta");
    const nova = renderToString(<Modal aberto onFechar={nada} gasto={{ media: 1000, qtdMeses: 3 }} />);
    expect(nova).toContain("Nova meta");
    expect(nova).toContain("Reserva de emergência");
    expect(nova).toContain("Março");
    expect(renderToString(<Modal aberto onFechar={nada} semReserva />)).not.toContain("Valor fixo");
    const editando = renderToString(
      <Modal aberto onFechar={nada} meta={{ id: 9, nome: "Viagem", tipo: "valor", valor_alvo: 5000, prazo: "2027-03-01" }} />,
    );
    expect(editando).toContain("Encerrar meta");
    expect(editando).toContain("5000,00");
  });

  it("movimento: o título acompanha a aba e a classe", async () => {
    const Modal = await abrir("ModalMovimento");
    expect(renderToString(<Modal aberto onFechar={nada} aplicacoes={[]} carteiras={[]} />)).toContain(
      "Cadastre uma aplicação primeiro",
    );
    const fii = [{ id: 1, nome: "MXRF", classe: "fii", cotas: 3 }];
    expect(
      renderToString(<Modal aberto onFechar={nada} aplicacoes={fii} carteiras={[{ id: 7, nome: "Conta" }]} inicial={{ aplicacaoId: 1, aba: "provento" }} />),
    ).toContain("Registrar provento");
    const cdb = [{ id: 1, nome: "CDB", classe: "renda_fixa", valor: 10 }];
    expect(renderToString(<Modal aberto onFechar={nada} aplicacoes={cdb} carteiras={[]} inicial={{ aba: "atualizar" }} />)).toContain(
      "Atualizar saldo",
    );
    const btc = [{ id: 1, nome: "BTC", classe: "cripto" }];
    expect(renderToString(<Modal aberto onFechar={nada} aplicacoes={btc} carteiras={[]} inicial={{ aba: "atualizar" }} />)).toContain(
      "Atualizar cotação",
    );
  });

  it("transação, mensagens e categorias", async () => {
    const Transacao = await abrir("ModalTransacao");
    const html = renderToString(<Transacao aberto onFechar={nada} />);
    expect(html).toContain("Nova transação");
    expect(html).toContain("Salvar transação");
    const Mensagens = await abrir("JanelaMensagens");
    expect(renderToString(<Mensagens aberto onFechar={nada} />)).toContain("Mensagens do A Par");
    const Categorias = await abrir("JanelaCategorias");
    expect(renderToString(<Categorias aberto onFechar={nada} />)).toContain("Carregando");
  });
});
