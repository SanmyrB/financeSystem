import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import Janela from "./Janela";
import useMoeda from "../hooks/useMoeda";
import { buscarLixeira, restaurarDaLixeira } from "../services/searchData";
import {
  DIAS_NA_LIXEIRA,
  agruparLixeira,
  diasRestantes,
  textoDasParcelas,
  textoDosDias,
} from "../utils/lixeira";
import { dataBR } from "../utils/investimentos";
import { autorDe } from "../utils/transacoes";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

const diaDaExclusao = (iso) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

// Uma linha da lixeira: o que era, quando saiu, quanto tempo ainda fica
function Item({ item, autores, brl, restaurando, onRestaurar }) {
  const parcelas = textoDasParcelas(item);
  const detalhes = [item.rotuloDoTipo, item.categoria, item.conta, parcelas]
    .filter(Boolean)
    .join(", ");
  // Na Família, diz quem excluiu
  const quem = autores
    ? ` por ${autorDe({ criado_por: item.excluidoPor }, autores).frase}`
    : "";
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
          Excluído em {diaDaExclusao(item.excluidoEm)}
          {quem}. {textoDosDias(diasRestantes(item.excluidoEm))}.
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
          disabled={restaurando !== null}
          className="flex items-center gap-1.5 rounded-lg border border-borda px-3 py-1.5 text-xs font-semibold text-grafite transition hover:bg-nevoa focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RotateCcw size={13} aria-hidden />
          {restaurando === item.chave ? "Restaurando…" : "Restaurar"}
        </button>
      </div>
    </li>
  );
}

// Conteúdo da janela: só existe enquanto ela está aberta, então cada
// abertura lê de novo e começa sem erro
function Conteudo({ autores, onRestaurado }) {
  const { brl } = useMoeda();
  const [lista, setLista] = useState(() => buscarLixeira.agora());
  const [erro, setErro] = useState("");
  const [restaurando, setRestaurando] = useState(null); // chave do item
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    buscarLixeira().then(
      (dados) => ativo && setLista(dados),
      (err) => {
        console.error(err);
        if (ativo) setErro(mensagemDoErro(err, "abrir a lixeira"));
      },
    );
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function restaurar(item) {
    setRestaurando(item.chave);
    setErro("");
    try {
      await restaurarDaLixeira(item.ids);
      avisar(item.ids.length > 1 ? "Compra restaurada" : "Lançamento restaurado");
      onRestaurado();
      setVersao((v) => v + 1);
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err, "restaurar"));
    } finally {
      setRestaurando(null);
    }
  }

  const itens = lista ? agruparLixeira(lista) : null;

  return (
    <div className="flex flex-col gap-3">
      {erro && (
        <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}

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
              autores={autores}
              brl={brl}
              restaurando={restaurando}
              onRestaurar={restaurar}
            />
          ))}
        </ul>
      )}

      <p className="text-sm text-muda">
        Depois de {DIAS_NA_LIXEIRA} dias o lançamento é apagado de vez.
        {autores
          ? " Todos da Família veem esta lixeira, menos os lançamentos privados de outras pessoas. O gasto da casa só quem pagou restaura."
          : ""}
      </p>
    </div>
  );
}

// Lixeira do espaço em uso (aberta em Transações). autores: os nomes da
// Família (null fora dela). onRestaurado: recarregar a página atrás.
export default function JanelaLixeira({ aberto, onFechar, autores, onRestaurado }) {
  return (
    <Janela aberto={aberto} titulo="Lixeira" onFechar={onFechar} largura="max-w-2xl">
      <Conteudo autores={autores} onRestaurado={onRestaurado} />
    </Janela>
  );
}
