import { useState, useEffect, useRef } from "react";
import Janela from "./Janela";
import Campo from "./Campo";
import Button from "./button";
import useEnvio from "../hooks/useEnvio";
import {
  buscarCategoriasAtivas,
  criarCompraParcelada,
  criarLancamento,
} from "../services/searchData";
import { buscarCarteiras, buscarCartoes } from "../services/searchCards";
import { criarCategoria } from "../services/searchCategory";
import { CLASSES_DE_NOVA_SAIDA } from "../utils/categorias";
import {
  MAX_PARCELAS,
  camposDaCategoria,
  problemaDaCategoria,
  problemaDaTransacao,
} from "../utils/formularios";
import { mensagemDaCategoria } from "../utils/orcamento";
import { paraNumero } from "../utils/numero";
import { hojeISO } from "../utils/datas";
import { plural } from "../utils/texto";
// Sem o olho de ocultar: o valor da parcela vem do que a pessoa digitou
import { brl } from "../utils/moeda";
import { avisar } from "../utils/avisos";

const vazio = () => ({
  tipo: "saida",
  data: hojeISO(),
  descricao: "",
  categoria_id: "",
  valor: "",
  carteira_id: "",
  forma_pagamento: "debito",
  cartao_id: "",
  parcelas: 1,
});

// Opção da lista de categorias que abre o "Nova categoria" dentro da janela
const NOVA_CATEGORIA = "__nova__";

// Salvar não fecha a janela: ela fica pronta para a próxima transação (com
// a mesma data, tipo, conta e forma de pagamento) até a pessoa fechar no X.
// A janela fica dentro do formulário porque o título conta quantas foram
// lançadas desde que ela abriu.
export default function ModalTransacao({ aberto, onFechar, onSalvo }) {
  return aberto ? <Formulario onFechar={onFechar} onSalvo={onSalvo} /> : null;
}

function Formulario({ onFechar, onSalvo }) {
  const [form, setForm] = useState(vazio);
  const { salvando, erro, setErro, enviar } = useEnvio();
  const [categorias, setCategorias] = useState([]);
  const [carteiras, setCarteiras] = useState([]);
  const [cartoes, setCartoes] = useState([]);
  // Quantas foram salvas desde que a janela abriu
  const [lancadas, setLancadas] = useState(0);
  // Categoria nova sendo criada aqui: { nome, classificacao } ou null
  const [novaCat, setNovaCat] = useState(null);
  const {
    salvando: criandoCat,
    erro: erroCat,
    setErro: setErroCat,
    enviar: enviarCat,
  } = useEnvio();
  const descricaoRef = useRef(null);

  useEffect(() => {
    Promise.all([buscarCategoriasAtivas(), buscarCarteiras(), buscarCartoes()])
      .then(([cats, ws, cs]) => {
        setCategorias(cats);
        setCarteiras(ws);
        setCartoes(cs);
      })
      .catch(console.error);
  }, []);

  const mudar = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const set = (campos) => setForm((p) => ({ ...p, ...campos }));

  // Crédito e Pix só aparecem na saída; a entrada fica como débito
  const credito = form.tipo === "saida" && form.forma_pagamento === "credito";
  const pix = form.tipo === "saida" && form.forma_pagamento === "pix";
  // Vazio ou inválido conta como 0 (a validação pede valor maior que zero)
  const valorNum = paraNumero(form.valor) || 0;
  const qtdParcelas = credito ? Number(form.parcelas) || 0 : 1;

  // Sem escolha feita, usa a primeira carteira / o primeiro cartão
  const carteiraId = form.carteira_id || carteiras[0]?.id || "";
  const cartaoId = form.cartao_id || cartoes[0]?.id || "";
  const categoriasDoTipo = categorias.filter((c) => c.tipo === form.tipo);

  function salvar(e) {
    e.preventDefault();
    const problema = problemaDaTransacao({
      valor: valorNum,
      categoriaId: form.categoria_id,
      credito,
      cartaoId,
      carteiraId,
      parcelas: qtdParcelas,
    });
    if (problema) return setErro(problema);

    enviar(async () => {
      const base = {
        data: form.data,
        descricao: form.descricao.trim(),
        tipo: form.tipo,
        forma_pagamento: credito ? "credito" : pix ? "pix" : "debito",
        categoria_id: Number(form.categoria_id),
        carteira_id: credito ? null : Number(carteiraId),
        cartao_id: credito ? Number(cartaoId) : null,
      };
      if (credito && qtdParcelas >= 2) {
        await criarCompraParcelada({
          ...base,
          valorTotal: valorNum,
          parcelas: qtdParcelas,
          // Para cada parcela cair numa fatura (utils/cartao.js)
          diaFechamento: cartoes.find((c) => String(c.id) === String(cartaoId))
            ?.dia_fechamento,
        });
      } else {
        await criarLancamento({ ...base, valor: valorNum });
      }
      avisar("Transação salva");
      onSalvo?.();
      // Pronta para a próxima: mantém data, tipo, conta e forma
      setLancadas((n) => n + 1);
      setForm((p) => ({
        ...p,
        descricao: "",
        valor: "",
        categoria_id: "",
        parcelas: 1,
      }));
      descricaoRef.current?.focus();
    });
  }

  function escolherCategoria(e) {
    if (e.target.value === NOVA_CATEGORIA) {
      setErroCat("");
      setNovaCat({ nome: "", classificacao: "essencial" });
    } else mudar(e);
  }

  // Cria a categoria sem sair da janela e já a deixa escolhida
  function criarCat() {
    const problema = problemaDaCategoria(novaCat.nome);
    if (problema) return setErroCat(problema);
    enviarCat(async () => {
      const cat = await criarCategoria(
        camposDaCategoria({
          nome: novaCat.nome,
          privada: false,
          classificacao:
            form.tipo === "entrada" ? "entrada" : novaCat.classificacao,
        }),
      );
      setCategorias((cs) =>
        [...cs, cat].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      );
      set({ categoria_id: String(cat.id) });
      setNovaCat(null);
      avisar("Categoria criada");
    }, mensagemDaCategoria);
  }

  const alternador = (ativo, cor = "bg-ardosia") =>
    `flex-1 rounded-lg py-2 text-sm font-semibold transition ${
      ativo ? `${cor} text-cartao` : "text-muda hover:bg-nevoa"
    }`;

  return (
    <Janela
      aberto
      titulo="Nova transação"
      subtitulo={
        lancadas > 0 && (
          <p className="text-sm text-muda" aria-live="polite">
            {plural(lancadas, "lançada", "lançadas")} agora. Feche no X quando
            terminar.
          </p>
        )
      }
      onFechar={onFechar}
    >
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
            className="campo"
          />
        </Campo>

        <Campo label="Descrição">
          <input
            ref={descricaoRef}
            name="descricao"
            value={form.descricao}
            onChange={mudar}
            required
            className="campo"
          />
        </Campo>

        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
          <Campo label="Categoria">
            <select
              name="categoria_id"
              value={form.categoria_id}
              onChange={escolherCategoria}
              className="campo"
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
              <option value={NOVA_CATEGORIA}>+ Nova categoria</option>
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
              className="campo"
            />
          </Campo>
        </div>

        {novaCat && (
          <div className="flex flex-col gap-3 rounded-xl border border-borda p-4">
            <p className="text-sm font-semibold text-grafite">
              Nova categoria de {form.tipo === "entrada" ? "entrada" : "saída"}
            </p>
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
              <Campo label="Nome">
                <input
                  value={novaCat.nome}
                  autoFocus
                  onChange={(e) =>
                    setNovaCat((n) => ({ ...n, nome: e.target.value }))
                  }
                  // Enter cria a categoria (e não salva a transação)
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      criarCat();
                    }
                  }}
                  className="campo"
                />
              </Campo>
              {form.tipo === "saida" && (
                <Campo label="Classificação">
                  <select
                    value={novaCat.classificacao}
                    onChange={(e) =>
                      setNovaCat((n) => ({
                        ...n,
                        classificacao: e.target.value,
                      }))
                    }
                    className="campo"
                  >
                    {CLASSES_DE_NOVA_SAIDA.map((c) => (
                      <option key={c.valor} value={c.valor}>
                        {c.rotulo}
                      </option>
                    ))}
                  </select>
                </Campo>
              )}
            </div>
            {erroCat && <p className="text-sm text-erro">{erroCat}</p>}
            <p className="text-xs text-muda">
              Categoria privada e valor orçado ficam em Orçamento.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={criarCat}
                disabled={criandoCat}
                className="rounded-lg bg-ardosia px-3 py-1.5 text-sm font-semibold text-cartao transition hover:bg-ardosia-forte focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:opacity-50"
              >
                {criandoCat ? "Criando…" : "Criar categoria"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNovaCat(null);
                  setErroCat("");
                }}
                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-grafite transition hover:bg-nevoa"
              >
                Cancelar
              </button>
            </div>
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
            <Campo label="Cartão">
              <select
                name="cartao_id"
                value={cartaoId}
                onChange={mudar}
                className="campo"
              >
                {cartoes.length === 0 && (
                  <option value="">Nenhum cartão cadastrado</option>
                )}
                {cartoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </Campo>

            <div className="flex items-end gap-3">
              <Campo label="Parcelas" className="w-full">
                <input
                  type="number"
                  name="parcelas"
                  min={1}
                  max={MAX_PARCELAS}
                  value={form.parcelas}
                  onChange={mudar}
                  className="campo"
                />
              </Campo>
              {valorNum > 0 && qtdParcelas >= 2 && (
                <p className="shrink-0 pb-3 text-sm text-muda">
                  {qtdParcelas}x de{" "}
                  <strong>{brl(valorNum / qtdParcelas)}</strong>
                </p>
              )}
            </div>
          </>
        ) : (
          <Campo label="Carteira">
            <select
              name="carteira_id"
              value={carteiraId}
              onChange={mudar}
              className="campo"
            >
              {carteiras.length === 0 && (
                <option value="">Nenhuma carteira cadastrada</option>
              )}
              {carteiras.map((c) => (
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
            {lancadas > 0 ? "Fechar" : "Cancelar"}
          </Button>
          <Button type="submit" carregando={salvando}>
            Salvar transação
          </Button>
        </div>
      </form>
    </Janela>
  );
}
