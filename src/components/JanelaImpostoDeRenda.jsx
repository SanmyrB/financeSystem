import { useMemo, useState } from "react";
import { Download, Info, ListChecks, Square, SquareCheck } from "lucide-react";
import Button from "./button";
import Esqueleto from "./Esqueleto";
import FaixaDeErro from "./FaixaDeErro";
import Janela from "./Janela";
import Seletor from "./Seletor";
import useLeitura from "../hooks/useLeitura";
import useMoeda from "../hooks/useMoeda";
import { buscarResumoDoImpostoDeRenda } from "../services/impostoDeRenda";
import { buscarLimitesDeData } from "../services/searchData";
import { TIPOS_CARTEIRA } from "../utils/carteira";
import { dataBR, diaMes, hojeISO } from "../utils/datas";
import { mensagemDoErro } from "../utils/erros";
import { baixarArquivo, nomeDoArquivo } from "../utils/exportacao";
import {
  PARA_JUNTAR,
  anoPadrao,
  anosParaEscolher,
  categoriasParaComecar,
  csvDoResumo,
  dataDoResumo,
  fimDoAno,
  ordemDasCategorias,
  pagamentosEscolhidos,
} from "../utils/impostoDeRenda";
import { qtd } from "../utils/investimentos";
import { juntarNomes, plural } from "../utils/texto";

// ---------------------------------------------------------------------
// "Resumo para o Imposto de Renda", aberto pelo Exportar (Transações).
// Mostra os números de um ano para conferir a declaração e baixa o CSV.
// As contas ficam em utils/impostoDeRenda.js; as regras e os textos, em
// MODELO-DO-IMPOSTO-DE-RENDA.md. Nada é guardado: o ano e as categorias
// escolhidas valem enquanto a janela está aberta.
// ---------------------------------------------------------------------

const NOME_DO_TIPO = Object.fromEntries(
  TIPOS_CARTEIRA.map((t) => [t.valor, t.rotulo]),
);

// Quantas categorias aparecem antes do "Mais N categorias"
const CATEGORIAS_DE_INICIO = 6;

const SEM_LIMITES = {};

// ---------- Peças da janela ----------
function Parte({ numero, Icone, titulo, ficha, children }) {
  return (
    <section className="mt-7">
      <h3 className="flex items-baseline gap-2.5 font-titulo text-[17px] font-medium text-ardosia">
        {numero ? (
          <span className="inline-grid h-[22px] w-[22px] shrink-0 -translate-y-0.5 place-items-center rounded-full border border-borda font-sans text-[13px] font-medium text-muda">
            {numero}
          </span>
        ) : (
          <Icone size={19} className="shrink-0 translate-y-0.5" aria-hidden />
        )}
        {titulo}
        {ficha && (
          <span className="ml-auto font-sans text-[13px] font-normal italic text-muda">
            {ficha}
          </span>
        )}
      </h3>
      {children}
    </section>
  );
}

// Aviso de cada parte: itálico, com um traço à esquerda
function Cuidado({ children }) {
  return (
    <p className="mt-2 border-l-2 border-borda/70 pl-3 text-[13.5px] italic leading-[1.45] text-muda [&+&]:mt-1.5 [&_b]:font-semibold [&_b]:not-italic [&_b]:text-grafite">
      {children}
    </p>
  );
}

function Subtitulo({ children, className = "" }) {
  return (
    <h4 className={`mb-1 mt-3.5 text-[13.5px] font-semibold ${className}`}>
      {children}
    </h4>
  );
}

// colunas: [texto, à direita?, classe extra]
function Tabela({ colunas, children, className = "" }) {
  return (
    <div className="overflow-x-auto">
      <table className={`mt-2 w-full border-collapse text-sm ${className}`}>
        <thead>
          <tr>
            {colunas.map(([texto, direita, extra = ""]) => (
              <th
                key={texto}
                scope="col"
                className={`border-b border-borda px-2 pb-1.5 text-[12.5px] font-medium text-muda ${
                  direita ? "text-right" : "text-left"
                } ${extra}`}
              >
                {texto}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const CELULA_SEM_LINHA = "p-2 align-top";
const CELULA = `${CELULA_SEM_LINHA} border-b border-borda/30`;
const NUMERO = "whitespace-nowrap text-right tabular-nums";
const VALOR = `${CELULA} ${NUMERO}`;
const MUDA = "text-[13px] text-muda";
const DISCRIMINACAO = "mt-px block text-[12.5px] italic text-muda";

function Vazio({ children }) {
  return <p className={`mt-2 ${MUDA}`}>{children}</p>;
}

// ---------- As partes ----------
function Contas({ resumo }) {
  const { brl } = useMoeda();
  const { contas, especie, beneficios } = resumo.contas;
  const dia = dataBR(resumo.ate);
  return (
    <Parte numero={1} titulo={`Contas em ${dia}`} ficha="ficha Bens e direitos">
      {contas.length + especie.length === 0 ? (
        <Vazio>Nenhuma conta com saldo nesse dia.</Vazio>
      ) : (
        <Tabela
          colunas={[["Conta"], ["Tipo"], [`Saldo em ${dia}`, true]]}
        >
          {contas.map((c) => {
            // O aviso vem logo embaixo, sem linha entre os dois
            const celula = c.podeRepetir ? CELULA_SEM_LINHA : CELULA;
            return [
              <tr key={c.id}>
                <td className={celula}>{c.nome}</td>
                <td className={`${celula} ${MUDA}`}>
                  {NOME_DO_TIPO[c.tipo] ?? "Conta"}
                </td>
                <td className={`${celula} ${NUMERO}`}>{brl(c.saldo)}</td>
              </tr>,
              c.podeRepetir && (
                <tr key={`${c.id}-aviso`}>
                  <td
                    colSpan={3}
                    className={`${CELULA} pt-0 text-[12.5px] italic leading-[1.4] text-muda`}
                  >
                    Se esta conta guarda o mesmo dinheiro de uma aplicação da
                    parte 2 (por exemplo, o CDB da reserva), declare uma vez só.
                  </td>
                </tr>
              ),
            ];
          })}
          {especie.map((c) => (
            <tr key={c.id}>
              <td className={CELULA}>
                {c.nome}{" "}
                <span className={MUDA}>· tem regra própria na declaração</span>
              </td>
              <td className={`${CELULA} ${MUDA}`}>{NOME_DO_TIPO.dinheiro}</td>
              <td className={VALOR}>{brl(c.saldo)}</td>
            </tr>
          ))}
          {beneficios.length > 0 && (
            <tr>
              <td colSpan={3} className={`${CELULA_SEM_LINHA} italic ${MUDA}`}>
                {juntarNomes(beneficios.map((b) => b.nome))}{" "}
                {beneficios.length > 1 ? "ficam" : "fica"} de fora: benefício é
                um crédito do empregador, não uma conta sua.
              </td>
            </tr>
          )}
        </Tabela>
      )}
      <Cuidado>
        O saldo do A Par é o que foi lançado. Na declaração vai o saldo do{" "}
        <b>informe do banco</b>. Se for diferente, falta algum lançamento ou o
        saldo inicial da conta está errado.
      </Cuidado>
    </Parte>
  );
}

// "em 30/12", com o ano se for de outro ano
const quando = (data, ano) =>
  data.startsWith(String(ano)) ? diaMes(data) : dataBR(data);

function Investimentos({ resumo }) {
  const { brl } = useMoeda();
  const { saldo, cotas, temAcao } = resumo.investimentos;
  const { ano } = resumo;
  return (
    <Parte
      numero={2}
      titulo={`Investimentos em ${dataBR(resumo.ate)}`}
      ficha="ficha Bens e direitos"
    >
      {saldo.length + cotas.length === 0 && (
        <Vazio>
          Nenhuma aplicação com dinheiro nesse dia nem encerrada no ano.
        </Vazio>
      )}

      {saldo.length > 0 && (
        <>
          <Subtitulo>Renda fixa e fundos</Subtitulo>
          <Tabela
            colunas={[
              ["Aplicação e texto da Discriminação"],
              ["Último saldo informado", true],
              ["Aportado menos resgatado", true],
            ]}
          >
            {saldo.map((l) => (
              <tr key={l.id}>
                <td className={CELULA}>
                  {l.nome}
                  {l.encerrada && (
                    <span className={MUDA}> · resgatada em {ano}</span>
                  )}
                  <span className={DISCRIMINACAO}>{l.discriminacao}</span>
                </td>
                <td className={VALOR}>
                  {brl(l.valor)}{" "}
                  <span className={MUDA}>
                    {l.atualizadoEm
                      ? `em ${quando(l.atualizadoEm, ano)}`
                      : "sem saldo informado"}
                  </span>
                </td>
                <td className={VALOR}>{brl(l.aportado)}</td>
              </tr>
            ))}
          </Tabela>
          <Cuidado>
            Vale o saldo do <b>informe do banco ou da corretora</b> em 31/12. O
            rendimento do ano não aparece aqui: o de CDB e Tesouro vai numa
            ficha, o de poupança, LCI e LCA vai em outra, e o valor vem do
            informe.
          </Cuidado>
          <Cuidado>
            Se alguma aplicação for previdência (PGBL ou VGBL), ela tem regra
            própria: confira no <b>informe da seguradora</b>.
          </Cuidado>
        </>
      )}

      {cotas.length > 0 && (
        <>
          <Subtitulo className={saldo.length ? "mt-[18px]" : ""}>
            Ações, BDRs, FIIs, ETFs e cripto
          </Subtitulo>
          <Tabela
            colunas={[
              ["Aplicação e texto da Discriminação"],
              ["Classe"],
              ["Quantidade", true],
              ["Custo pelo preço médio", true],
            ]}
          >
            {cotas.map((l) => (
              <tr key={l.id}>
                <td className={CELULA}>
                  {l.nome}
                  {l.encerrada && (
                    <span className={MUDA}> · vendida em {ano}</span>
                  )}
                  <span className={DISCRIMINACAO}>{l.discriminacao}</span>
                </td>
                <td className={`${CELULA} ${MUDA}`}>{l.rotuloClasse}</td>
                <td className={VALOR}>{qtd(l.cotas)}</td>
                <td className={VALOR}>{brl(l.custo)}</td>
              </tr>
            ))}
          </Tabela>
          <Cuidado>
            Na declaração vai o <b>custo</b>, não o valor de hoje. Se as taxas
            da corretora não entraram no valor das compras, o custo da nota de
            corretagem pode ser um pouco maior.
          </Cuidado>
          {temAcao && (
            <Cuidado>
              O A Par guarda ações e BDRs na mesma classe, mas a declaração os
              põe em grupos diferentes de Bens e direitos. Confira no{" "}
              <b>informe da corretora</b>.
            </Cuidado>
          )}
        </>
      )}
    </Parte>
  );
}

function Proventos({ resumo }) {
  const { brl } = useMoeda();
  const { proventos, ano } = resumo;
  return (
    <Parte
      numero={3}
      titulo={`Proventos recebidos em ${ano}`}
      ficha="confira com o informe da corretora"
    >
      {proventos.length === 0 ? (
        <Vazio>Nenhum provento lançado em {ano}.</Vazio>
      ) : (
        <>
          <Tabela colunas={[["Aplicação"], ["Tipo"], ["Total no ano", true]]}>
            {proventos.map((p) => (
              <tr key={p.id}>
                <td className={CELULA}>
                  {p.nome}
                  {p.instituicao && (
                    <span className={MUDA}> · {p.instituicao}</span>
                  )}
                </td>
                <td className={`${CELULA} ${MUDA}`}>{p.rotulo}</td>
                <td className={VALOR}>{brl(p.total)}</td>
              </tr>
            ))}
          </Tabela>
          <Cuidado>
            O A Par guarda dividendos e JCP juntos, mas a declaração os separa
            em fichas diferentes. Use o <b>informe da corretora</b> para
            separar. Se a aplicação for um BDR, o provento dele não segue a
            regra do dividendo de ação.
          </Cuidado>
        </>
      )}
    </Parte>
  );
}

function Pagamentos({ resumo, ordem, escolhidas, onMarcar }) {
  const { brl } = useMoeda();
  const [todas, setTodas] = useState(false);
  const { itens } = resumo.pagamentos;
  const marcadas = new Set(escolhidas);
  const visiveis = todas ? ordem : ordem.slice(0, CATEGORIAS_DE_INICIO);
  const escondidas = ordem.length - visiveis.length;
  const listadas = pagamentosEscolhidos(itens, escolhidas);

  return (
    <Parte numero={4} titulo="Pagamentos do ano" ficha="ficha Pagamentos efetuados">
      {ordem.length === 0 ? (
        <Vazio>Nenhuma saída lançada em {resumo.ano}.</Vazio>
      ) : (
        <>
          <p className="mt-2 text-sm" id="categorias-do-resumo">
            Escolha as categorias que quer listar:
          </p>
          <div
            className="mt-2.5 flex flex-wrap gap-2"
            role="group"
            aria-labelledby="categorias-do-resumo"
          >
            {visiveis.map((c) => {
              const sim = marcadas.has(c.chave);
              const Caixa = sim ? SquareCheck : Square;
              return (
                <button
                  key={c.chave}
                  type="button"
                  aria-pressed={sim}
                  onClick={() => onMarcar(c.chave)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 ${
                    sim
                      ? "border-ardosia bg-superficie"
                      : "border-borda hover:bg-superficie"
                  }`}
                >
                  <Caixa size={17} aria-hidden />
                  {c.nome}
                  <span className="text-[12.5px] text-muda">{brl(c.total)}</span>
                </button>
              );
            })}
            {escondidas > 0 && (
              <button
                type="button"
                onClick={() => setTodas(true)}
                className="self-center rounded text-[13.5px] font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60"
              >
                Mais {plural(escondidas, "categoria", "categorias")}
              </button>
            )}
          </div>

          {listadas.length === 0 ? (
            <Vazio>Escolha uma categoria para ver os pagamentos.</Vazio>
          ) : (
            <Tabela
              className="mt-3.5"
              colunas={[["Data", false, "w-[70px]"], ["Descrição"], ["Valor", true]]}
            >
              {listadas.map((c, i) => [
                <tr key={`c-${c.chave}`}>
                  <td
                    colSpan={2}
                    className={`p-2 font-semibold ${i > 0 ? "pt-3.5" : ""}`}
                  >
                    {c.nome}{" "}
                    <span className={`${MUDA} font-normal`}>
                      · {plural(c.quantos, "pagamento", "pagamentos")}
                    </span>
                  </td>
                  <td
                    className={`whitespace-nowrap p-2 text-right font-semibold tabular-nums ${
                      i > 0 ? "pt-3.5" : ""
                    }`}
                  >
                    {brl(c.total)}
                  </td>
                </tr>,
                ...c.itens.map((p) => (
                  <tr key={p.id}>
                    <td className={`${CELULA} ${MUDA}`}>{diaMes(p.data)}</td>
                    <td className={CELULA}>
                      {p.descricao}
                      {p.parcelas && (
                        <span className="ml-1.5 inline-block whitespace-nowrap rounded-full border border-borda/75 px-[9px] py-px text-[12.5px] text-muda">
                          em {p.parcelas}x
                        </span>
                      )}
                    </td>
                    <td className={VALOR}>{brl(p.valor)}</td>
                  </tr>
                )),
              ])}
            </Tabela>
          )}

          <Cuidado>
            Esta ficha é preenchida nos dois modelos, completo e simplificado, e
            inclui pagamentos que não deduzem, como o aluguel. Nem todo gasto
            destas categorias é dedutível, e a dedução só vale na{" "}
            <b>declaração completa</b>. A Receita pede recibo ou nota com o CPF
            ou o CNPJ de quem recebeu, que o A Par não guarda. Confira no recibo
            a data e o valor, e as regras do ano no site da Receita.
          </Cuidado>
          <Cuidado>
            Aqui a compra no cartão conta pela <b>data da compra</b>, como no
            recibo. Em Transações ela conta no mês em que a fatura vence, então
            os totais de dezembro e janeiro podem ser diferentes.
          </Cuidado>
        </>
      )}
    </Parte>
  );
}

function ParaJuntar() {
  return (
    <Parte Icone={ListChecks} titulo="Para juntar antes de declarar">
      <ul className="mt-2 grid gap-1.5 text-sm">
        {PARA_JUNTAR.map((texto) => (
          <li key={texto} className="flex items-start gap-2.5">
            <span
              aria-hidden
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full border-[1.5px] border-muda"
            />
            {texto}
          </li>
        ))}
      </ul>
    </Parte>
  );
}

// Enquanto o resumo chega
function Carregando() {
  return (
    <div className="mt-7 flex flex-col gap-3" aria-label="Carregando o resumo">
      <Esqueleto className="h-5 w-56" />
      <Esqueleto className="h-4 w-full" />
      <Esqueleto className="h-4 w-full" />
      <Esqueleto className="h-4 w-2/3" />
      <Esqueleto className="mt-4 h-5 w-64" />
      <Esqueleto className="h-4 w-full" />
      <Esqueleto className="h-4 w-full" />
    </div>
  );
}

// ---------- A janela ----------
// Conteúdo: só existe com a janela aberta, então cada abertura começa no
// ano passado, com as categorias de saúde e educação marcadas
function Resumo({ onFechar }) {
  const [hoje] = useState(() => hojeISO());
  const [ano, setAno] = useState(() => anoPadrao(hoje));
  // { [ano]: [chaves] } depois que a pessoa mexe nas categorias daquele ano
  const [escolhas, setEscolhas] = useState({});

  const { dados: limites } = useLeitura(buscarLimitesDeData, [], {
    vazio: SEM_LIMITES,
  });
  const { dados: resumo, erro } = useLeitura(buscarResumoDoImpostoDeRenda, [
    ano,
    hoje,
  ]);

  const anos = anosParaEscolher(hoje, limites.min);
  const anoAcabou = dataDoResumo(ano, hoje) === fimDoAno(ano);

  const categorias = resumo?.pagamentos.categorias;
  const iniciais = useMemo(
    () => (categorias ? categoriasParaComecar(categorias) : []),
    [categorias],
  );
  const ordem = useMemo(
    () => (categorias ? ordemDasCategorias(categorias, iniciais) : []),
    [categorias, iniciais],
  );
  const marcadas = escolhas[ano] ?? iniciais;
  // Na ordem da tela, para o CSV sair igual
  const escolhidas = ordem.map((c) => c.chave).filter((k) => marcadas.includes(k));

  function marcar(chave) {
    setEscolhas((e) => ({
      ...e,
      [ano]: marcadas.includes(chave)
        ? marcadas.filter((k) => k !== chave)
        : [...marcadas, chave],
    }));
  }

  function baixar() {
    baixarArquivo(
      csvDoResumo(resumo, escolhidas),
      nomeDoArquivo(`imposto-de-renda-${ano}`, "csv"),
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="ano-do-resumo" className="text-[13.5px] font-medium">
          Ano
        </label>
        <Seletor
          id="ano-do-resumo"
          className="w-28"
          value={ano}
          onChange={(e) => setAno(Number(e.target.value))}
        >
          {anos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Seletor>
        <span className={MUDA}>
          Para a declaração de {ano + 1}.
          {!anoAcabou && " O ano ainda não acabou: os números vão até hoje."}
        </span>
      </div>

      <div className="mt-4 flex gap-2.5 rounded-lg border border-borda/55 bg-superficie px-3.5 py-3 text-sm">
        <Info size={18} className="mt-px shrink-0 text-ardosia" aria-hidden />
        <p>
          O A Par organiza o que você lançou, mas quem vale é o{" "}
          <b className="font-semibold">informe de rendimentos</b> do banco, da
          corretora e do empregador. Use este resumo para conferir e para não
          esquecer nada.
        </p>
      </div>

      {erro && !resumo ? (
        <FaixaDeErro className="mt-6">
          {mensagemDoErro(erro, "carregar o resumo")}
        </FaixaDeErro>
      ) : !resumo ? (
        <Carregando />
      ) : (
        <>
          <Contas resumo={resumo} />
          <Investimentos resumo={resumo} />
          <Proventos resumo={resumo} />
          <Pagamentos
            key={ano}
            resumo={resumo}
            ordem={ordem}
            escolhidas={escolhidas}
            onMarcar={marcar}
          />
        </>
      )}

      <ParaJuntar />

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-borda/45 pt-[18px]">
        <small className="max-w-[380px] text-[13px] text-muda">
          O A Par não calcula imposto nem diz o que é dedutível. Na dúvida, fale
          com um contador.
        </small>
        <div className="flex shrink-0 gap-2.5">
          <Button
            type="button"
            variante="fantasma"
            className="!w-auto whitespace-nowrap border border-borda !px-3 !py-2 text-sm !font-normal text-grafite"
            onClick={onFechar}
          >
            Fechar
          </Button>
          <Button
            type="button"
            className="!w-auto whitespace-nowrap text-[14.5px]"
            icon={<Download size={17} aria-hidden />}
            disabled={!resumo}
            onClick={baixar}
          >
            Baixar o resumo (CSV)
          </Button>
        </div>
      </div>
    </>
  );
}

export default function JanelaImpostoDeRenda({ aberto, onFechar }) {
  return (
    <Janela
      aberto={aberto}
      titulo="Resumo para o Imposto de Renda"
      subtitulo={
        <p className="mt-0.5 text-sm text-muda">
          Os números que você lançou no A Par, para conferir a declaração.
        </p>
      }
      largura="max-w-3xl"
      onFechar={onFechar}
    >
      <Resumo onFechar={onFechar} />
    </Janela>
  );
}
