import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import Button from "./button";
import Janela from "./Janela";
import { pagarFatura } from "../services/searchCards";
import { faltaPagar } from "../utils/cartao";
import { dataBR, hojeISO } from "../utils/datas";
import { paraCampo, paraNumero } from "../utils/numero";
import { plural } from "../utils/texto";
// Sem o olho de ocultar: o valor pago é o que a pessoa digitou
import { brl as reais } from "../utils/moeda";
import { mensagemDoErro } from "../utils/erros";

// O formulário só existe com a janela aberta: começa sempre com o valor da
// fatura e a data de hoje
function Formulario({ fatura, cartao, carteiras, onFechar, onPago }) {
  const [valor, setValor] = useState(paraCampo(fatura.valor));
  const [data, setData] = useState(hojeISO());
  const [carteiraId, setCarteiraId] = useState(
    String(cartao?.carteira_pagamento_id ?? carteiras[0]?.id ?? ""),
  );
  const [gerarSaida, setGerarSaida] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Pagando menos que a fatura (e não só marcando como paga sem valor)
  const pago = paraNumero(valor) ?? 0;
  const falta =
    Number.isFinite(pago) && pago >= 0 && (pago > 0 || gerarSaida)
      ? faltaPagar(fatura.valor, pago)
      : 0;

  async function confirmar(e) {
    e.preventDefault();
    const numero = paraNumero(valor) ?? 0; // vazio = 0
    if (!(numero >= 0)) return setErro("Valor inválido.");
    if (gerarSaida && !carteiraId)
      return setErro("Escolha a carteira de onde saiu o dinheiro.");

    setSalvando(true);
    setErro("");
    try {
      await pagarFatura({
        cartaoId: fatura.cartaoId,
        vencimento: fatura.vencimento,
        valor: numero,
        carteiraId: gerarSaida ? Number(carteiraId) : null,
        data,
      });
      onPago();
    } catch (falha) {
      console.error(falha);
      setErro(
        mensagemDoErro(falha, "registrar o pagamento", {
          23505: "Essa fatura já está marcada como paga.",
        }),
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <p className="mb-4 text-sm text-muda">
        {fatura.cartao}, vence em {dataBR(fatura.vencimento)}.{" "}
        {plural(fatura.compras, "lançamento", "lançamentos")}.
      </p>

      <form onSubmit={confirmar} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-grafite">
            Valor pago (R$)
            <input
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className="campo"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-grafite">
            Pago em
            <input
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
              required
              className="campo"
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-grafite">
          <input
            type="checkbox"
            checked={gerarSaida}
            onChange={(e) => setGerarSaida(e.target.checked)}
            className="size-4 accent-ardosia"
          />
          Tirar o valor de uma carteira
        </label>

        {gerarSaida ? (
          <label className="flex flex-col gap-1.5 text-sm font-medium text-grafite">
            Pago com
            <select
              value={carteiraId}
              onChange={(e) => setCarteiraId(e.target.value)}
              className="campo"
            >
              <option value="" disabled>
                Selecione
              </option>
              {carteiras.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="-mt-2 text-sm text-muda">
            Só marca como paga. Use para faturas que você pagou antes de
            registrar no app.
          </p>
        )}

        {falta > 0 && (
          <div className="flex gap-2.5 rounded-xl bg-alerta/10 px-4 py-3 text-sm text-grafite">
            <TriangleAlert
              size={18}
              className="mt-0.5 shrink-0 text-alerta"
              aria-hidden
            />
            <p>
              Você está pagando {reais(pago)} de uma fatura de{" "}
              {reais(fatura.valor)}. O A Par marca a fatura como paga, e os{" "}
              {reais(falta)} que faltam não passam sozinhos para a próxima
              fatura. Se o banco cobrar o restante (com juros) na próxima
              fatura, lance o valor cobrado como uma compra neste cartão, com
              a data de hoje.
            </p>
          </div>
        )}

        {erro && <p className="text-sm text-erro">{erro}</p>}

        <div className="mt-2 flex gap-3">
          <Button type="button" variante="secundario" onClick={onFechar}>
            Cancelar
          </Button>
          <Button type="submit" carregando={salvando}>
            Confirmar pagamento
          </Button>
        </div>
      </form>
    </>
  );
}

// Pagar uma fatura da Carteira (pages/wallet.jsx). fatura: uma de
// proximasFaturas (utils/cartao.js), ou null com a janela fechada.
// cartao: o cartão da fatura (de onde vem a carteira de pagamento sugerida).
// onFechar deve ser estável (useCallback): a Janela escuta o Esc com ele.
export default function PagarFatura({
  fatura,
  cartao,
  carteiras,
  onFechar,
  onPago,
}) {
  return (
    <Janela
      aberto={!!fatura}
      titulo="Pagar fatura"
      onFechar={onFechar}
      largura="max-w-md"
    >
      <Formulario
        fatura={fatura}
        cartao={cartao}
        carteiras={carteiras}
        onFechar={onFechar}
        onPago={onPago}
      />
    </Janela>
  );
}
