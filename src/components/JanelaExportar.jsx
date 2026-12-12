import { useState } from "react";
import { FileBraces, FileSpreadsheet, Table } from "lucide-react";
import Janela from "./Janela";
import {
  buscarTodosOsDados,
  buscarTodosOsLancamentos,
} from "../services/exportacao";
import { baixarArquivo } from "../utils/transacoes";
import {
  gerarJSON,
  montarCopia,
  nomeDoArquivo,
  planilhaDeTodosOsLancamentos,
} from "../utils/exportacao";

// Uma opção da janela: ícone, título e explicação, tudo clicável
function Opcao({ Icone, titulo, texto, preparando, ...props }) {
  return (
    <button
      type="button"
      className="flex w-full items-start gap-3 rounded-xl border border-borda p-4 text-left transition hover:bg-celeste/15 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-50"
      {...props}
    >
      <Icone size={20} className="mt-0.5 shrink-0 text-ardosia" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-grafite">
          {preparando ? "Preparando o arquivo…" : titulo}
        </span>
        <span className="text-sm text-muda">{texto}</span>
      </span>
    </button>
  );
}

// Conteúdo da janela: só existe enquanto ela está aberta, então cada
// abertura começa sem erro e sem nada em andamento
function Opcoes({ onFechar, onTabela, linhasNaTabela }) {
  const [baixando, setBaixando] = useState(null); // "lancamentos" | "dados"
  const [erro, setErro] = useState("");

  async function baixar(qual) {
    setBaixando(qual);
    setErro("");
    try {
      if (qual === "lancamentos") {
        const dados = await buscarTodosOsLancamentos();
        baixarArquivo(
          planilhaDeTodosOsLancamentos(dados),
          nomeDoArquivo("lancamentos", "csv"),
        );
      } else {
        const copia = montarCopia(await buscarTodosOsDados());
        baixarArquivo(
          gerarJSON(copia),
          nomeDoArquivo("meus-dados", "json"),
          "application/json;charset=utf-8",
        );
      }
      onFechar();
    } catch (err) {
      console.error(err);
      setErro("Não foi possível preparar o arquivo. Confira a internet e tente de novo.");
      setBaixando(null);
    }
  }

  const ocupado = baixando !== null;

  return (
    <div className="flex flex-col gap-3">
      {erro && (
        <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}

      <Opcao
        Icone={Table}
        titulo="Esta tabela (CSV)"
        texto={
          linhasNaTabela
            ? `O mês e os filtros de agora: ${linhasNaTabela} ${linhasNaTabela === 1 ? "lançamento" : "lançamentos"}.`
            : "Não há lançamentos na tabela com o mês e os filtros de agora."
        }
        disabled={ocupado || !linhasNaTabela}
        onClick={() => {
          onTabela();
          onFechar();
        }}
      />
      <Opcao
        Icone={FileSpreadsheet}
        titulo="Todos os lançamentos (CSV)"
        texto="Todos os meses, do seu espaço e da Família, numa planilha que abre no Excel."
        preparando={baixando === "lancamentos"}
        disabled={ocupado}
        onClick={() => baixar("lancamentos")}
      />
      <Opcao
        Icone={FileBraces}
        titulo="Todos os meus dados (JSON)"
        texto="Uma cópia completa da sua conta: lançamentos, categorias, carteiras, cartões, orçamentos, metas e investimentos. É o formato para levar os dados a outro sistema."
        preparando={baixando === "dados"}
        disabled={ocupado}
        onClick={() => baixar("dados")}
      />

      <p className="text-xs text-muda">
        Os arquivos levam o que você vê no app. Lançamentos privados de outras
        pessoas da Família ficam de fora.
      </p>
    </div>
  );
}

export default function JanelaExportar({ aberto, onFechar, onTabela, linhasNaTabela }) {
  return (
    <Janela aberto={aberto} titulo="Exportar" onFechar={onFechar}>
      <Opcoes
        onFechar={onFechar}
        onTabela={onTabela}
        linhasNaTabela={linhasNaTabela}
      />
    </Janela>
  );
}
