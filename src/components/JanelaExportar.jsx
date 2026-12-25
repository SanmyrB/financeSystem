import { useState } from "react";
import { FileBraces, FileSpreadsheet, ReceiptText, Table } from "lucide-react";
import FaixaDeErro from "./FaixaDeErro";
import Janela from "./Janela";
import JanelaImpostoDeRenda from "./JanelaImpostoDeRenda";
import useAcao from "../hooks/useAcao";
import {
  buscarTodosOsDados,
  buscarTodosOsLancamentos,
} from "../services/exportacao";
import {
  baixarArquivo,
  gerarCSV,
  gerarJSON,
  montarCopia,
  nomeDoArquivo,
  planilhaDeTodosOsLancamentos,
} from "../utils/exportacao";
import { plural } from "../utils/texto";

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

function semArquivo() {
  return "Não foi possível preparar o arquivo. Confira a internet e tente de novo.";
}

// Os arquivos que leem o banco de novo: todos os lançamentos (CSV) ou a
// cópia da conta inteira (JSON)
async function baixarDoBanco(qual) {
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
}

// Conteúdo da janela: só existe enquanto ela está aberta, então cada
// abertura começa sem erro e sem nada em andamento
function Opcoes({ onFechar, onResumo, linhas, contas, mes }) {
  // ocupado: "lancamentos" | "dados" enquanto prepara o arquivo
  const { ocupado, erro, executar } = useAcao(semArquivo);

  async function baixar(qual) {
    if (await executar(qual, () => baixarDoBanco(qual))) onFechar();
  }

  return (
    <div className="flex flex-col gap-3">
      <FaixaDeErro>{erro}</FaixaDeErro>

      <Opcao
        Icone={Table}
        titulo="Esta tabela (CSV)"
        texto={
          linhas.length
            ? `O mês e os filtros de agora: ${plural(linhas.length, "lançamento", "lançamentos")}.`
            : "Não há lançamentos na tabela com o mês e os filtros de agora."
        }
        disabled={!!ocupado || !linhas.length}
        onClick={() => {
          baixarArquivo(gerarCSV(linhas, contas), `transacoes-${mes}.csv`);
          onFechar();
        }}
      />
      <Opcao
        Icone={FileSpreadsheet}
        titulo="Todos os lançamentos (CSV)"
        texto="Todos os meses, numa planilha que abre no Excel."
        preparando={ocupado === "lancamentos"}
        disabled={!!ocupado}
        onClick={() => baixar("lancamentos")}
      />
      <Opcao
        Icone={FileBraces}
        titulo="Todos os meus dados (JSON)"
        texto="Uma cópia completa da sua conta: lançamentos, categorias, carteiras, cartões, orçamentos, metas e investimentos. É o formato para levar os dados a outro sistema."
        preparando={ocupado === "dados"}
        disabled={!!ocupado}
        onClick={() => baixar("dados")}
      />
      <Opcao
        Icone={ReceiptText}
        titulo="Resumo para o Imposto de Renda"
        texto="Os números de um ano para conferir a declaração: contas e investimentos em 31/12, proventos e pagamentos do ano."
        disabled={!!ocupado}
        onClick={onResumo}
      />

      <p className="text-sm text-muda">Os arquivos levam o que você vê no app.</p>
    </div>
  );
}

// Exportar, aberto em Transações (só no espaço pessoal: na Família a página
// é outra, sem Exportar). linhas e contas: a tabela como está na tela (o mês
// "AAAA-MM" e os filtros de agora), para o CSV "Esta tabela". O "Resumo
// para o Imposto de Renda" fecha o Exportar e abre a janela dele.
export default function JanelaExportar({ aberto, onFechar, linhas, contas, mes }) {
  const [vendoResumo, setVendoResumo] = useState(false);
  return (
    <>
      <Janela aberto={aberto} titulo="Exportar" onFechar={onFechar}>
        <Opcoes
          onFechar={onFechar}
          onResumo={() => {
            onFechar();
            setVendoResumo(true);
          }}
          linhas={linhas}
          contas={contas}
          mes={mes}
        />
      </Janela>
      <JanelaImpostoDeRenda
        aberto={vendoResumo}
        onFechar={() => setVendoResumo(false)}
      />
    </>
  );
}
