import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { X } from "lucide-react";
import Button from "./button";
import {
  buscarCategoriasAtivas,
  buscarContasPessoais,
  criarCompraParcelada,
  criarLancamento,
  lancarGastoDaCasa,
} from "../services/searchData";
import { buscarCarteiras, buscarCartoes } from "../services/searchCards";
import { paraNumero as lerValor } from "../utils/numero";
// Sem o olho de ocultar: o valor da parcela vem do que a pessoa digitou
import { brl } from "../utils/moeda";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

const CAMPO =
  "h-11 w-full appearance-auto rounded-lg border border-borda bg-superficie px-3.5 text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

function Campo({ label, children, className = "" }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-sm font-medium text-grafite">{label}</span>
      {children}
    </div>
  );
}

// Data de hoje no fuso do computador (toISOString usaria UTC)
const hoje = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const vazio = () => ({
  tipo: "saida",
  data: hoje(),
  descricao: "",
  categoria_id: "",
  valor: "",
  carteira_id: "",
  forma_pagamento: "debito",
  cartao_id: "",
  parcelas: 1,
  // Na Família: "familia" (conta ou cartão da Família) ou "meu" (o dinheiro
  // de quem lança, supabase/acerto-etapa-1.sql)
  pagoCom: "familia",
});

const SEM_CONTAS = { carteiras: [], cartoes: [] };

// Vazio ou inválido conta como 0 (a validação pede valor maior que zero)
const paraNumero = (v) => lerValor(v) || 0;

export default function ModalTransacao({ aberto, onFechar, onSalvo }) {
  // Os espaços vêm de pages/home.jsx. Na Família, a saída pode ser paga com
  // o dinheiro de quem lança.
  const naFamilia = !!useOutletContext()?.naFamilia;
  const [form, setForm] = useState(vazio);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [categorias, setCategorias] = useState([]);
  const [carteiras, setCarteiras] = useState([]);
  const [cartoes, setCartoes] = useState([]);
  const [pessoais, setPessoais] = useState(SEM_CONTAS);

  // Ao abrir: formulário limpo
  const [abertoAntes, setAbertoAntes] = useState(aberto);
  if (aberto !== abertoAntes) {
    setAbertoAntes(aberto);
    if (aberto) {
      setForm(vazio());
      setErro("");
    }
  }

  useEffect(() => {
    if (!aberto) return;
    Promise.all([buscarCategoriasAtivas(), buscarCarteiras(), buscarCartoes()])
      .then(([cats, ws, cs]) => {
        setCategorias(cats);
        setCarteiras(ws);
        setCartoes(cs);
      })
      .catch(console.error);
    if (naFamilia)
      buscarContasPessoais().then(setPessoais).catch(console.error);

    const esc = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, onFechar, naFamilia]);

  if (!aberto) return null;

  const mudar = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const set = (campos) => setForm((p) => ({ ...p, ...campos }));

  // Crédito e Pix só aparecem na saída; a entrada fica como débito
  const credito = form.tipo === "saida" && form.forma_pagamento === "credito";
  const pix = form.tipo === "saida" && form.forma_pagamento === "pix";
  // Gasto da casa pago com o próprio dinheiro: as contas são as pessoais,
  // e só à vista (a compra parcelada da casa vem depois)
  const meuDinheiro =
    naFamilia && form.tipo === "saida" && form.pagoCom === "meu";
  const listaCarteiras = meuDinheiro ? pessoais.carteiras : carteiras;
  const listaCartoes = meuDinheiro ? pessoais.cartoes : cartoes;
  const valorNum = paraNumero(form.valor);
  const qtdParcelas = credito && !meuDinheiro ? Number(form.parcelas) || 0 : 1;

  // Sem escolha feita, usa a primeira carteira / o primeiro cartão
  const carteiraId = form.carteira_id || listaCarteiras[0]?.id || "";
  const cartaoId = form.cartao_id || listaCartoes[0]?.id || "";
  const categoriasDoTipo = categorias.filter((c) => c.tipo === form.tipo);

  async function salvar(e) {
    e.preventDefault();
    if (valorNum <= 0) return setErro("Informe um valor maior que zero.");
    if (!form.categoria_id) return setErro("Escolha uma categoria.");
    if (credito && !cartaoId)
      return setErro(
        meuDinheiro
          ? "Cadastre um cartão no seu espaço pessoal antes."
          : "Cadastre um cartão antes.",
      );
    if (!credito && !carteiraId)
      return setErro(
        meuDinheiro
          ? "Cadastre uma carteira no seu espaço pessoal antes."
          : "Cadastre uma carteira antes.",
      );
    if (credito && (qtdParcelas < 1 || qtdParcelas > 48))
      return setErro("Informe de 1 a 48 parcelas.");

    setSalvando(true);
    setErro("");
    try {
      const base = {
        data: form.data,
        descricao: form.descricao.trim(),
        tipo: form.tipo,
        forma_pagamento: credito ? "credito" : pix ? "pix" : "debito",
        categoria_id: Number(form.categoria_id),
        carteira_id: credito ? null : Number(carteiraId),
        cartao_id: credito ? Number(cartaoId) : null,
      };
      if (meuDinheiro) {
        await lancarGastoDaCasa({ ...base, valor: valorNum });
      } else if (credito && qtdParcelas >= 2) {
        await criarCompraParcelada({
          ...base,
          valorTotal: valorNum,
          parcelas: qtdParcelas,
        });
      } else {
        await criarLancamento({ ...base, valor: valorNum });
      }
      avisar("Transação salva");
      onSalvo?.();
      onFechar();
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err));
    } finally {
      setSalvando(false);
    }
  }

  const alternador = (ativo, cor = "bg-ardosia") =>
    `flex-1 rounded-lg py-2 text-sm font-semibold transition ${
      ativo ? `${cor} text-cartao` : "text-muda hover:bg-nevoa"
    }`;

  return (
    <div
      onClick={onFechar}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className="max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-cartao p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-ardosia">Nova transação</h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="rounded-full p-1 text-muda hover:bg-nevoa"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={salvar} className="flex flex-col gap-4">
          {/* Entrada / Saída (trocar o tipo limpa a categoria) */}
          <div className="flex gap-2 rounded-xl bg-superficie p-1">
            <button
              type="button"
              className={alternador(form.tipo === "entrada", "bg-entrada")}
              onClick={() =>
                set({
                  tipo: "entrada",
                  categoria_id: "",
                  forma_pagamento: "debito",
                })
              }
            >
              Entrada
            </button>
            <button
              type="button"
              className={alternador(form.tipo === "saida", "bg-saida")}
              onClick={() => set({ tipo: "saida", categoria_id: "" })}
            >
              Saída
            </button>
          </div>

          <Campo label="Data">
            <input
              type="date"
              name="data"
              value={form.data}
              onChange={mudar}
              required
              className={CAMPO}
            />
          </Campo>

          <Campo label="Descrição">
            <input
              name="descricao"
              value={form.descricao}
              onChange={mudar}
              required
              className={CAMPO}
            />
          </Campo>

          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
            <Campo label="Categoria">
              <select
                name="categoria_id"
                value={form.categoria_id}
                onChange={mudar}
                className={CAMPO}
                required
              >
                <option value="" disabled>
                  Selecione
                </option>
                {categoriasDoTipo.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </Campo>

            <Campo label="Valor (R$)">
              <input
                name="valor"
                inputMode="decimal"
                placeholder="0,00"
                value={form.valor}
                onChange={mudar}
                required
                className={CAMPO}
              />
            </Campo>
          </div>

          {naFamilia && form.tipo === "saida" && (
            <div className="flex flex-col gap-1 text-sm">
              Pago com
              <div className="flex gap-2 rounded-xl bg-superficie p-1">
                <button
                  type="button"
                  className={alternador(!meuDinheiro)}
                  onClick={() =>
                    set({ pagoCom: "familia", carteira_id: "", cartao_id: "" })
                  }
                >
                  Dinheiro da Família
                </button>
                <button
                  type="button"
                  className={alternador(meuDinheiro)}
                  onClick={() =>
                    set({ pagoCom: "meu", carteira_id: "", cartao_id: "" })
                  }
                >
                  Meu dinheiro
                </button>
              </div>
              {meuDinheiro && (
                <p className="text-muda">
                  O gasto entra na Família e sai da sua conta pessoal. Na
                  Família, todos veem que você pagou, mas não de qual conta.
                </p>
              )}
            </div>
          )}

          {form.tipo === "saida" && (
            <div className="flex flex-col gap-1 text-sm">
              Forma de pagamento
              <div className="flex gap-2 rounded-xl bg-superficie p-1">
                <button
                  type="button"
                  className={alternador(!credito && !pix)}
                  onClick={() => set({ forma_pagamento: "debito" })}
                >
                  Débito
                </button>
                <button
                  type="button"
                  className={alternador(pix)}
                  onClick={() => set({ forma_pagamento: "pix" })}
                >
                  Pix
                </button>
                <button
                  type="button"
                  className={alternador(credito)}
                  onClick={() => set({ forma_pagamento: "credito" })}
                >
                  Crédito
                </button>
              </div>
            </div>
          )}

          {/* Débito, Pix e entrada: carteira | Crédito: cartão + parcelas */}
          {credito ? (
            <>
              <Campo label={meuDinheiro ? "Seu cartão" : "Cartão"}>
                <select
                  name="cartao_id"
                  value={cartaoId}
                  onChange={mudar}
                  className={CAMPO}
                >
                  {listaCartoes.length === 0 && (
                    <option value="">Nenhum cartão cadastrado</option>
                  )}
                  {listaCartoes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </Campo>

              {meuDinheiro ? (
                <p className="text-sm text-muda">
                  À vista. Compra parcelada da casa no seu cartão ainda não dá:
                  para parcelar, use o cartão da Família.
                </p>
              ) : (
                <div className="flex items-end gap-3">
                  <Campo label="Parcelas" className="w-full">
                    <input
                      type="number"
                      name="parcelas"
                      min={1}
                      max={48}
                      value={form.parcelas}
                      onChange={mudar}
                      className={CAMPO}
                    />
                  </Campo>
                  {valorNum > 0 && qtdParcelas >= 2 && (
                    <p className="shrink-0 pb-3 text-sm text-muda">
                      {qtdParcelas}x de{" "}
                      <strong>{brl(valorNum / qtdParcelas)}</strong>
                    </p>
                  )}
                </div>
              )}
            </>
          ) : (
            <Campo label={meuDinheiro ? "Sua carteira" : "Carteira"}>
              <select
                name="carteira_id"
                value={carteiraId}
                onChange={mudar}
                className={CAMPO}
              >
                {listaCarteiras.length === 0 && (
                  <option value="">Nenhuma carteira cadastrada</option>
                )}
                {listaCarteiras.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </Campo>
          )}

          {erro && <p className="text-sm text-erro">{erro}</p>}

          <div className="mt-2 flex gap-3">
            <Button type="button" variante="secundario" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" carregando={salvando}>
              Salvar transação
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
