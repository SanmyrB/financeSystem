import { useState } from "react";
import { RotateCcw } from "lucide-react";
import FaixaDeErro from "./FaixaDeErro";
import Janela from "./Janela";
import useAcao from "../hooks/useAcao";
import useLeitura from "../hooks/useLeitura";
import useMoeda from "../hooks/useMoeda";
import { buscarLixeira, restaurarDaLixeira } from "../services/searchData";
import {
  DIAS_NA_LIXEIRA,
  agruparLixeira,
  diasRestantes,
  textoDasParcelas,
  textoDosDias,
} from "../utils/lixeira";
import { dataBR, diaMesDoMomento } from "../utils/datas";
import { mensagemDoErro } from "../utils/erros";

// Uma linha da lixeira: o que era, quando saiu, quanto tempo ainda fica.
// restaurando: a chave do item que está voltando ("" com nenhum)
function Item({ item, brl, restaurando, onRestaurar }) {
  const parcelas = textoDasParcelas(item);
  const detalhes = [item.rotuloDoTipo, item.categoria, item.conta, parcelas]
    .filter(Boolean)
    .join(", ");
  return (
    <li className="flex items-start gap-4 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate font-semibold text-grafite">{item.descricao}</p>
        <p className="text-sm text-muda">
          {dataBR(item.data)}
          {detalhes ? `. ${detalhes}` : ""}
        </p>
        {item.faturaPaga && (
          <p className="text-sm text-muda">
            Era o pagamento de uma fatura: ao restaurar, a fatura volta paga.
          </p>
        )}
        <p className="text-xs text-muda">
          Excluído em {diaMesDoMomento(item.excluidoEm)}.{" "}
          {textoDosDias(diasRestantes(item.excluidoEm))}.
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <span className="font-semibold tabular-nums text-grafite">
          {item.tipo === "entrada" ? "+" : ""}
          {brl(item.valor)}
        </span>
        <button
          type="button"
          onClick={() => onRestaurar(item)}
          disabled={!!restaurando}
          className="flex items-center gap-1.5 rounded-lg border border-borda px-3 py-1.5 text-xs font-semibold text-grafite transition hover:bg-nevoa focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RotateCcw size={13} aria-hidden />
          {restaurando === item.chave ? "Restaurando…" : "Restaurar"}
        </button>
      </div>
    </li>
  );
}

function semRestaurar(err) {
  return mensagemDoErro(err, "restaurar");
}

// Conteúdo da janela: só existe enquanto ela está aberta, então cada
// abertura lê de novo e começa sem erro
function Conteudo({ onRestaurado }) {
  const { brl } = useMoeda();
  const [versao, setVersao] = useState(0);
  const { dados: lista, erro: erroAoAbrir } = useLeitura(buscarLixeira, [], {
    versao,
  });
  const { ocupado, erro: erroAoRestaurar, executar } = useAcao(semRestaurar);

  async function restaurar(item) {
    const voltou = await executar(
      item.chave,
      () => restaurarDaLixeira(item.ids),
      item.ids.length > 1 ? "Compra restaurada" : "Lançamento restaurado",
    );
    if (!voltou) return;
    onRestaurado();
    setVersao((v) => v + 1);
  }

  const erro =
    erroAoRestaurar ||
    (erroAoAbrir ? mensagemDoErro(erroAoAbrir, "abrir a lixeira") : "");
  const itens = lista ? agruparLixeira(lista) : null;

  return (
    <div className="flex flex-col gap-3">
      <FaixaDeErro>{erro}</FaixaDeErro>

      {itens === null ? (
        !erro && <p className="py-6 text-center text-sm text-muda">Abrindo a lixeira…</p>
      ) : itens.length === 0 ? (
        <p className="py-6 text-center text-sm text-muda">
          A lixeira está vazia. O que você excluir fica aqui por{" "}
          {DIAS_NA_LIXEIRA} dias e pode voltar.
        </p>
      ) : (
        <ul className="divide-y divide-borda">
          {itens.map((item) => (
            <Item
              key={item.chave}
              item={item}
              brl={brl}
              restaurando={ocupado}
              onRestaurar={restaurar}
            />
          ))}
        </ul>
      )}

      <p className="text-sm text-muda">
        Depois de {DIAS_NA_LIXEIRA} dias o lançamento é apagado de vez. Só
        você vê a sua Lixeira.
      </p>
    </div>
  );
}

// Lixeira do espaço pessoal (aberta em Transações). onRestaurado:
// recarregar a página atrás.
export default function JanelaLixeira({ aberto, onFechar, onRestaurado }) {
  return (
    <Janela aberto={aberto} titulo="Lixeira" onFechar={onFechar} largura="max-w-2xl">
      <Conteudo onRestaurado={onRestaurado} />
    </Janela>
  );
}
