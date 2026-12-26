// ---------------------------------------------------------------------
// Importar extrato (Transações, plano de ação 5.3 e 5.4)
// Quatro etapas na mesma janela:
//   arquivo: a conta que recebe e o arquivo OFX ou CSV;
//   colunas: só quando o app não reconhece as colunas do CSV;
//   revisao: os grupos com a categoria, o que já está no app e o que fica
//            de fora (utils/importarExtrato.js);
//   pronto:  quantos entraram.
// O arquivo é lido no navegador (utils/arquivoDoExtrato.js) e o extrato
// fica só na memória desta janela: fechar ou recarregar a página começa do
// zero. Só os lançamentos confirmados são gravados.
// ---------------------------------------------------------------------
import { useMemo, useState } from "react";
import {
  CircleCheck,
  FileText,
  FileUp,
  Info,
  TriangleAlert,
} from "lucide-react";
import Button from "./button";
import FaixaDeErro from "./FaixaDeErro";
import Janela from "./Janela";
import useMoeda from "../hooks/useMoeda";
import {
  buscarLancamentos,
  criarLancamentosImportados,
} from "../services/searchData";
import { ACEITOS, LIMITE_MB, lerArquivoDoExtrato } from "../utils/arquivoDoExtrato";
import { dataBR, diaMes, somarDias } from "../utils/datas";
import { mensagemDoErro } from "../utils/erros";
import {
  FORA,
  acharDuplicados,
  agruparParaImportar,
  categoriaSugerida,
  escolhaDoGrupo,
  montarLancamentos,
} from "../utils/importarExtrato";
import { DIAS_NA_LIXEIRA } from "../utils/lixeira";
import { plural } from "../utils/texto";

const CAMPO = "campo campo-pequeno bg-cartao";
const BOTAO_LEVE = "!w-auto ring-1 ring-borda";
const LARGURAS = {
  arquivo: "max-w-xl",
  colunas: "max-w-2xl",
  revisao: "max-w-[820px]",
  pronto: "max-w-lg",
};

// carteiras: as contas ativas ({ id, nome }); temCartao: se há cartão de
// crédito ativo no app (a fatura paga no extrato fica de fora);
// categorias: as ativas ({ id, nome, tipo }); titular: o nome da pessoa,
// para reconhecer o Pix para contas dela
export default function JanelaImportar({ aberto, ...props }) {
  // O conteúdo só existe com a janela aberta: cada abertura começa do zero
  return aberto ? <Importar {...props} /> : null;
}

function Importar({
  onFechar,
  onImportado,
  carteiras,
  temCartao,
  categorias,
  titular,
}) {
  const [etapa, setEtapa] = useState("arquivo");
  const [carteiraId, setCarteiraId] = useState(carteiras[0]?.id ?? null);
  const [arquivo, setArquivo] = useState(null);
  const [colunas, setColunas] = useState(null); // o que lerCsv não reconheceu
  const [lido, setLido] = useState(null); // { extrato, existentes }
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState(null);

  const conta = carteiras.find((c) => c.id === carteiraId);

  async function ler(escolhido, mapa = null) {
    setLendo(true);
    setErro("");
    try {
      let extrato;
      try {
        extrato = await lerArquivoDoExtrato(escolhido, mapa);
      } catch (err) {
        if (err.colunas) {
          setArquivo(escolhido);
          setColunas(err.colunas);
          setEtapa("colunas");
        } else setErro(err.message || "Não foi possível ler o arquivo.");
        return;
      }
      // O que já está na conta no período do extrato (para não duplicar)
      let existentes;
      try {
        existentes = await buscarLancamentos(
          extrato.periodo.inicio,
          somarDias(extrato.periodo.fim, 1),
        );
      } catch (err) {
        setErro(mensagemDoErro(err, "conferir os lançamentos da conta"));
        return;
      }
      setLido({ extrato, existentes });
      setEtapa("revisao");
    } finally {
      setLendo(false);
    }
  }

  function concluir(quantos, linhas) {
    const datas = linhas.map((l) => l.data).sort();
    setResultado({
      quantos,
      semCategoria: linhas.filter((l) => l.categoria_id == null).length,
      inicio: datas[0],
      fim: datas.at(-1),
    });
    setEtapa("pronto");
    onImportado();
  }

  const titulos = {
    arquivo: "Importar extrato",
    colunas: "Importar extrato",
    revisao: "Confira o extrato",
    pronto: "Extrato importado",
  };
  const subtitulo =
    etapa === "arquivo" ? (
      <p className="mt-0.5 text-sm text-muda">
        Traga os movimentos da conta pelo arquivo do banco.
      </p>
    ) : etapa === "pronto" ? null : (
      <p className="mt-0.5 text-sm text-muda">
        {conta?.nome} · {lido?.extrato.arquivo ?? arquivo?.name}
      </p>
    );

  return (
    <Janela
      aberto
      titulo={titulos[etapa]}
      subtitulo={subtitulo}
      icone={
        etapa === "pronto" ? (
          <CircleCheck size={22} className="text-entrada" aria-hidden />
        ) : null
      }
      onFechar={onFechar}
      largura={LARGURAS[etapa]}
    >
      {etapa === "arquivo" && (
        <EscolherArquivo
          carteiras={carteiras}
          carteiraId={carteiraId}
          onConta={setCarteiraId}
          lendo={lendo}
          erro={erro}
          onArquivo={(a) => ler(a)}
          onFechar={onFechar}
        />
      )}
      {etapa === "colunas" && (
        <EscolherColunas
          colunas={colunas}
          lendo={lendo}
          erro={erro}
          onVoltar={() => {
            setErro("");
            setEtapa("arquivo");
          }}
          onContinuar={(mapa) => ler(arquivo, mapa)}
        />
      )}
      {etapa === "revisao" && (
        <RevisaoDoExtrato
          extrato={lido.extrato}
          existentes={lido.existentes}
          carteiraId={carteiraId}
          temCartao={temCartao}
          categorias={categorias}
          titular={titular}
          onVoltar={() => {
            setErro("");
            setEtapa("arquivo");
          }}
          onGravado={concluir}
        />
      )}
      {etapa === "pronto" && (
        <Pronto resultado={resultado} conta={conta} onFechar={onFechar} />
      )}
    </Janela>
  );
}

// ---------------------------------------------------------------------
// Etapa 1: a conta e o arquivo
// ---------------------------------------------------------------------
function EscolherArquivo({
  carteiras,
  carteiraId,
  onConta,
  lendo,
  erro,
  onArquivo,
  onFechar,
}) {
  const semConta = !carteiras.length;
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-grafite">
        Conta
        <select
          value={carteiraId ?? ""}
          onChange={(e) => onConta(Number(e.target.value))}
          disabled={semConta || lendo}
          className={CAMPO}
        >
          {carteiras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </label>
      {semConta && (
        <p className="text-sm text-muda">
          Cadastre uma conta em Carteira antes de importar o extrato.
        </p>
      )}

      <div className="flex flex-col items-start gap-3.5 rounded-xl border border-dashed border-borda p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label
            className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-ardosia px-4 py-2.5 text-sm font-semibold text-cartao transition hover:bg-ardosia-forte focus-within:ring-4 focus-within:ring-celeste/60 ${
              lendo || semConta ? "pointer-events-none opacity-60" : ""
            }`}
          >
            <FileUp size={18} aria-hidden />
            {lendo ? "Lendo o arquivo…" : "Escolher o arquivo"}
            <input
              type="file"
              accept={ACEITOS}
              className="sr-only"
              disabled={lendo || semConta}
              onChange={(e) => {
                const escolhido = e.target.files?.[0];
                e.target.value = "";
                if (escolhido) onArquivo(escolhido);
              }}
            />
          </label>
          <span className="text-sm text-muda">
            OFX ou CSV, até {LIMITE_MB} MB
          </span>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muda">
          <li>
            Baixe o extrato da conta em OFX ou CSV no app ou no site do banco.
            PDF e planilha do Excel não são lidos.
          </li>
          <li>
            <strong className="font-semibold text-grafite">
              A fatura do cartão de crédito não entra por aqui:
            </strong>{" "}
            lance as compras do cartão à mão, em Nova transação.
          </li>
          <li>
            O arquivo é lido aqui no seu navegador e não é enviado para lugar
            nenhum. Só os lançamentos que você confirmar são gravados.
          </li>
          <li>
            O que já está nesta conta, no mesmo dia e com o mesmo valor, vem
            desmarcado, para não duplicar.
          </li>
        </ul>
      </div>
      <FaixaDeErro>{erro}</FaixaDeErro>

      <Rodape>
        <span />
        <Button
          type="button"
          variante="fantasma"
          onClick={onFechar}
          className={BOTAO_LEVE}
        >
          Cancelar
        </Button>
      </Rodape>
    </div>
  );
}

// ---------------------------------------------------------------------
// Etapa 2 (só CSV): qual coluna é qual
// ---------------------------------------------------------------------
// colunas: { linhaDosTitulos, titulos, amostra } (utils/csv.js)
export function EscolherColunas({ colunas, lendo, erro, onVoltar, onContinuar }) {
  const [escolha, setEscolha] = useState({
    data: "",
    valor: "",
    debito: "",
    credito: "",
    descricao: "",
    saldo: "",
  });
  const [duas, setDuas] = useState(false);
  const mudar = (campo) => (e) =>
    setEscolha((atual) => ({ ...atual, [campo]: e.target.value }));
  const indice = (v) => (v === "" ? null : Number(v));

  const nomeDaColuna = (i) => colunas.titulos[i]?.trim() || `Coluna ${i + 1}`;
  const total = Math.max(
    colunas.titulos.length,
    ...colunas.amostra.map((l) => l.length),
  );
  const indices = Array.from({ length: total }, (_, i) => i);

  // O que cada coluna virou, para a amostra
  const papeis = {
    data: "Data",
    descricao: "Descrição",
    ...(duas ? { debito: "Débito", credito: "Crédito" } : { valor: "Valor" }),
    saldo: "Saldo",
  };
  const papelDe = (i) =>
    Object.entries(papeis).find(([campo]) => escolha[campo] === String(i))?.[1];

  const pronto =
    escolha.data !== "" &&
    escolha.descricao !== "" &&
    (duas ? escolha.debito !== "" && escolha.credito !== "" : escolha.valor !== "");

  function continuar() {
    onContinuar({
      linhaDosTitulos: colunas.linhaDosTitulos,
      data: indice(escolha.data),
      valor: duas ? null : indice(escolha.valor),
      debito: duas ? indice(escolha.debito) : null,
      credito: duas ? indice(escolha.credito) : null,
      descricao: indice(escolha.descricao),
      historico: null,
      saldo: indice(escolha.saldo),
      natureza: null,
    });
  }

  // Chamado como função (e não <Seletor />), para o select não ser recriado
  const seletor = ({ campo, rotulo, opcional = false }) => (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-grafite">
      <span>
        {rotulo}
        {opcional && <span className="font-normal text-muda"> (se tiver)</span>}
      </span>
      <select value={escolha[campo]} onChange={mudar(campo)} className={CAMPO}>
        <option value="">{opcional ? "Nenhuma" : "Escolha a coluna"}</option>
        {indices.map((i) => (
          <option key={i} value={i}>
            {nomeDaColuna(i)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-2.5 rounded-lg border border-borda/55 bg-superficie px-3.5 py-3 text-sm">
        <TriangleAlert size={18} className="mt-0.5 shrink-0 text-ardosia" aria-hidden />
        <p>
          <span className="font-semibold">
            Não reconhecemos as colunas deste CSV.
          </span>
          <br />
          <span className="text-muda">
            Diga qual coluna é a data, qual é o valor e qual é a descrição. As
            outras ficam de fora.
          </span>
        </p>
      </div>

      <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
        {seletor({ campo: "data", rotulo: "Data" })}
        {duas
          ? seletor({ campo: "debito", rotulo: "Débito" })
          : seletor({ campo: "valor", rotulo: "Valor" })}
        {duas && seletor({ campo: "credito", rotulo: "Crédito" })}
        {seletor({ campo: "descricao", rotulo: "Descrição" })}
        {seletor({ campo: "saldo", rotulo: "Saldo", opcional: true })}
      </div>
      <label className="flex items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          checked={duas}
          onChange={(e) => setDuas(e.target.checked)}
          className="h-4 w-4 accent-ardosia"
        />
        O valor vem em duas colunas, uma de débito e outra de crédito
      </label>

      <section>
        <h3 className="text-sm font-semibold text-grafite">
          As primeiras linhas do arquivo
        </h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="bg-superficie">
                {indices.map((i) => (
                  <th
                    key={i}
                    className="border-b border-borda px-2 py-1.5 align-bottom text-[12.5px] font-semibold"
                  >
                    {nomeDaColuna(i)}
                    <small className="block font-normal italic text-muda">
                      {papelDe(i) ?? "fica de fora"}
                    </small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {colunas.amostra.map((linha, n) => (
                <tr key={n}>
                  {indices.map((i) => (
                    <td
                      key={i}
                      className={`border-b border-borda/30 px-2 py-1.5 ${
                        papelDe(i) ? "" : "text-muda"
                      }`}
                    >
                      {linha[i] ?? ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <FaixaDeErro>{erro}</FaixaDeErro>

      <Rodape>
        <small className="max-w-sm text-[13px] text-muda">
          Na maior parte dos bancos esta tela nem aparece: o app reconhece as
          colunas pelo nome.
        </small>
        <div className="flex gap-2.5">
          <Button
            type="button"
            variante="fantasma"
            onClick={onVoltar}
            disabled={lendo}
            className={BOTAO_LEVE}
          >
            Voltar
          </Button>
          <Button
            type="button"
            onClick={continuar}
            disabled={!pronto}
            carregando={lendo}
            className="!w-auto"
          >
            Continuar
          </Button>
        </div>
      </Rodape>
    </div>
  );
}

// ---------------------------------------------------------------------
// Etapa 3: revisão
// ---------------------------------------------------------------------
export function RevisaoDoExtrato({
  extrato,
  existentes,
  carteiraId,
  temCartao,
  categorias,
  titular,
  onVoltar,
  onGravado,
}) {
  const { brl } = useMoeda();
  const reais = (centavos) => brl(centavos / 100);
  const [escolhas, setEscolhas] = useState({});
  const [incluidos, setIncluidos] = useState(() => new Set());
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  const repetidos = useMemo(
    () => acharDuplicados(extrato.movimentos, existentes, carteiraId),
    [extrato, existentes, carteiraId],
  );
  // Os repetidos ficam na lista própria; marcado, volta para o grupo dele
  const grupos = useMemo(
    () =>
      agruparParaImportar(
        {
          movimentos: extrato.movimentos.filter(
            (m) => !repetidos.has(m.ordem) || incluidos.has(m.ordem),
          ),
        },
        { titular, temCartao },
      ),
    [extrato, repetidos, incluidos, titular, temCartao],
  );
  const linhas = useMemo(
    () =>
      montarLancamentos(grupos, {
        escolhas,
        categorias,
        carteiraId,
        repetidos,
        incluidos,
      }),
    [grupos, escolhas, categorias, carteiraId, repetidos, incluidos],
  );

  // Separados pela sugestão (e não pela escolha), para o grupo não mudar de
  // lugar enquanto a pessoa escolhe a categoria
  const sugerida = (g) => categoriaSugerida(g.sugestao, g.tipo, categorias);
  const pendentes = grupos.filter((g) => !g.fora && sugerida(g) == null);
  const prontos = grupos.filter((g) => !g.fora && sugerida(g) != null);
  const deFora = grupos.filter((g) => g.fora);
  const duplicados = extrato.movimentos.filter((m) => repetidos.has(m.ordem));

  const escolher = (chave, valor) =>
    setEscolhas((atual) => ({
      ...atual,
      [chave]: valor === "" ? null : valor === FORA ? FORA : Number(valor),
    }));
  const alternar = (ordem) =>
    setIncluidos((atual) => {
      const novo = new Set(atual);
      if (novo.has(ordem)) novo.delete(ordem);
      else novo.add(ordem);
      return novo;
    });

  const entradas = linhas
    .filter((l) => l.tipo === "entrada")
    .reduce((s, l) => s + Math.round(l.valor * 100), 0);
  const saidas = linhas
    .filter((l) => l.tipo === "saida")
    .reduce((s, l) => s + Math.round(l.valor * 100), 0);
  const somas = [
    entradas ? `${reais(entradas)} de entradas` : null,
    saidas ? `${reais(saidas)} de saídas` : null,
  ]
    .filter(Boolean)
    .join(" e ");

  async function gravar() {
    setGravando(true);
    setErro("");
    try {
      const quantos = await criarLancamentosImportados(linhas);
      onGravado(quantos, linhas);
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err, "importar o extrato"));
      setGravando(false);
    }
  }

  const { periodo, saldoFinal, conferencia, modelo } = extrato;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-2.5 rounded-lg border border-borda/55 bg-superficie px-3.5 py-3 text-sm">
        <FileText size={18} className="mt-0.5 shrink-0 text-ardosia" aria-hidden />
        <div>
          <p>
            <span className="font-semibold">
              {plural(extrato.movimentos.length, "movimento", "movimentos")} de{" "}
              {dataBR(periodo.inicio)} a {dataBR(periodo.fim)}
            </span>
            {saldoFinal?.valor != null && (
              <span className="text-muda">
                {" "}
                · saldo no banco em {diaMes(saldoFinal.data)}:{" "}
                {reais(saldoFinal.valor)}
              </span>
            )}
          </p>
          <Conferencia modelo={modelo} conferencia={conferencia} />
        </div>
      </div>

      <SecaoDeGrupos
        titulo={`Escolha a categoria (${pendentes.length})`}
        texto="Não encontramos uma categoria para estes."
        grupos={pendentes}
        escolhas={escolhas}
        categorias={categorias}
        reais={reais}
        escolher={escolher}
      />
      <SecaoDeGrupos
        titulo={`Já sugerimos (${prontos.length})`}
        texto="Confira e troque se precisar."
        grupos={prontos}
        escolhas={escolhas}
        categorias={categorias}
        reais={reais}
        escolher={escolher}
      />

      {duplicados.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-grafite">
            Já estão no app ({duplicados.length})
          </h3>
          <p className="text-sm text-muda">
            Mesmo dia e mesmo valor de um lançamento desta conta. Ficam de
            fora; marque se for outro.
          </p>
          <ul className="mt-1.5 flex flex-col divide-y divide-borda/40">
            {duplicados.map((m) => (
              <li
                key={m.ordem}
                className="flex items-center justify-between gap-4 py-2.5"
              >
                <label className="flex min-w-0 items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={incluidos.has(m.ordem)}
                    onChange={() => alternar(m.ordem)}
                    className="h-4 w-4 shrink-0 accent-ardosia"
                  />
                  <span className="truncate">
                    {diaMes(m.data)} · {m.descricao || "Sem descrição"}
                  </span>
                </label>
                <span
                  className={`whitespace-nowrap text-sm tabular-nums ${
                    m.valor > 0 ? "text-entrada" : ""
                  }`}
                >
                  {m.valor > 0 ? "+ " : ""}
                  {reais(Math.abs(m.valor))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {deFora.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-grafite">
            Ficam de fora ({deFora.length})
          </h3>
          <ul className="mt-1.5 flex flex-col divide-y divide-borda/40">
            {deFora.map((g) => (
              <li
                key={g.chave}
                className="flex items-start justify-between gap-4 py-2.5"
              >
                <span className="min-w-0">
                  <span className="block font-medium text-grafite">{g.rotulo}</span>
                  <span className="block text-[13px] text-muda">{g.motivo}</span>
                </span>
                <span className="whitespace-nowrap text-sm tabular-nums">
                  {plural(g.qtd, "vez", "vezes")} · {reais(g.total)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FaixaDeErro>{erro}</FaixaDeErro>
      <Rodape>
        <p className="max-w-md text-sm">
          {linhas.length ? (
            <>
              Vão entrar{" "}
              <span className="font-semibold">
                {plural(linhas.length, "lançamento", "lançamentos")}
              </span>
              : {somas}. O que ficar sem categoria dá para ajustar depois em
              Transações.
            </>
          ) : (
            "Nada vai entrar: todos os movimentos estão de fora."
          )}
        </p>
        <div className="flex gap-2.5">
          <Button
            type="button"
            variante="fantasma"
            onClick={onVoltar}
            disabled={gravando}
            className={BOTAO_LEVE}
          >
            Voltar
          </Button>
          <Button
            type="button"
            onClick={gravar}
            disabled={!linhas.length}
            carregando={gravando}
            className="!w-auto"
          >
            {linhas.length
              ? `Importar ${plural(linhas.length, "lançamento", "lançamentos")}`
              : "Nada para importar"}
          </Button>
        </div>
      </Rodape>
    </div>
  );
}

// O que deu para conferir da leitura
function Conferencia({ modelo, conferencia }) {
  const linha = "mt-1 flex items-start gap-1.5";
  if (modelo === "csv" && conferencia?.situacao === "ok")
    return (
      <p className={`${linha} text-ardosia`}>
        <CircleCheck size={16} className="mt-0.5 shrink-0" aria-hidden />O
        saldo de cada linha bate com o valor dela.
      </p>
    );
  if (modelo === "csv" && conferencia?.situacao === "nao_fecha")
    return (
      <p className={`${linha} text-erro`}>
        <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />O
        saldo parou de fechar em {dataBR(conferencia.data)}. Confira se as
        colunas estão certas antes de importar.
      </p>
    );
  return (
    <p className={`${linha} text-muda`}>
      <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
      {modelo === "ofx"
        ? "O OFX não traz o saldo do começo, então não dá para conferir a soma. Confira os totais no fim."
        : "O arquivo não tem coluna de saldo, então não dá para conferir a soma. Confira os totais no fim."}
    </p>
  );
}

function SecaoDeGrupos({ titulo, texto, grupos, escolhas, categorias, reais, escolher }) {
  if (!grupos.length) return null;
  return (
    <section>
      <h3 className="text-sm font-semibold text-grafite">{titulo}</h3>
      <p className="text-sm text-muda">{texto}</p>
      <ul className="mt-1.5 flex flex-col divide-y divide-borda/40">
        {grupos.map((g) => {
          const { fora, categoriaId } = escolhaDoGrupo(g, escolhas, categorias);
          const valor = fora ? FORA : (categoriaId ?? "");
          const opcoes = categorias.filter((c) => c.tipo === g.tipo);
          return (
            <li
              key={g.chave}
              className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <details className="min-w-0 flex-1">
                <summary className="cursor-pointer list-none">
                  <span className="block truncate font-medium text-grafite">
                    {g.rotulo || "Sem descrição"}
                  </span>
                  <span className="text-xs text-muda">
                    {g.tipo === "entrada" ? "Entrada" : "Saída"} ·{" "}
                    {plural(g.qtd, "vez", "vezes")} · {reais(g.total)} ·{" "}
                    <span className="underline underline-offset-2">
                      ver datas
                    </span>
                  </span>
                </summary>
                <ul className="mt-1 text-xs text-muda">
                  {g.linhas.map((l) => (
                    <li key={l.ordem}>
                      {dataBR(l.data)} · {l.descricao} · {reais(Math.abs(l.valor))}
                    </li>
                  ))}
                </ul>
              </details>
              <select
                value={valor}
                onChange={(e) => escolher(g.chave, e.target.value)}
                aria-label={`Categoria de ${g.rotulo}`}
                className={`${CAMPO} sm:w-56 ${fora ? "italic text-muda" : ""}`}
              >
                <option value="">Sem categoria</option>
                {opcoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
                <option value={FORA}>Não importar</option>
              </select>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------
// Etapa 4: pronto
// ---------------------------------------------------------------------
export function Pronto({ resultado, conta, onFechar }) {
  const { quantos, semCategoria, inicio, fim } = resultado;
  return (
    <div className="flex flex-col gap-3">
      <p>
        <span className="font-semibold">
          {plural(quantos, "lançamento", "lançamentos")}
        </span>{" "}
        {quantos === 1 ? "entrou" : "entraram"} na {conta?.nome}
        {inicio === fim
          ? `, em ${diaMes(inicio)}`
          : `, de ${diaMes(inicio)} a ${diaMes(fim)}`}
        . {quantos === 1 ? "Ele já conta" : "Eles já contam"} no Início, no
        Orçamento e na Carteira.
      </p>
      <p className="text-sm text-muda">
        {semCategoria > 0 &&
          `${plural(semCategoria, "ficou", "ficaram")} sem categoria: dá para escolher editando o lançamento. `}
        Se algo entrou errado, selecione os lançamentos e exclua: eles ficam{" "}
        {DIAS_NA_LIXEIRA} dias na Lixeira.
      </p>
      <Rodape>
        <span />
        <Button type="button" onClick={onFechar} className="!w-auto">
          Fechar
        </Button>
      </Rodape>
    </div>
  );
}

function Rodape({ children }) {
  return (
    <div className="mt-2 flex flex-col gap-3 border-t border-borda/45 pt-4 sm:flex-row sm:items-center sm:justify-between">
      {children}
    </div>
  );
}
