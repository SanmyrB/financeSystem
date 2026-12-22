import { useCallback, useState } from "react";
import { History, Pencil, Plus, Trash2 } from "lucide-react";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import Button from "../components/button";
import ModalMovimento from "../components/ModalMovimento";
import ModalAplicacao from "../components/ModalAplicacao";
import ModalMeta from "../components/ModalMeta";
import MetasDaFamilia from "../components/MetasDaFamilia";
import MetasEncerradas from "../components/MetasEncerradas";
import { porEspaco } from "../components/porEspaco";
import useLeitura from "../hooks/useLeitura";
import useMoeda from "../hooks/useMoeda";
import { leituraFixa } from "../services/cache";
import { buscarMetasDaFamilia } from "../services/familia";
import {
  atualizarAplicacao,
  atualizarMeta,
  buscarCarteirasDeConta,
  buscarPaginaDeInvestimentos,
  excluirAtualizacao,
  excluirMovimento,
} from "../services/investimentos";
import { restaurarDaLixeira } from "../services/searchData";
import { avisar } from "../utils/avisos";
import { CHAVES, gravarLocal, lerLocal } from "../utils/armazenamento";
import { dataBR, diaMes, hojeISO, mesAno, nomeMes } from "../utils/datas";
import { avisarComDesfazer } from "../utils/desfazer";
import { mensagemDoErro } from "../utils/erros";
import {
  CLASSES,
  LIQUIDEZ,
  fraseDaMeta,
  pct,
  qtd,
} from "../utils/investimentos";
import { motivoParaNaoReativar } from "../utils/reativarMeta";

// ---------------------------------------------------------------------
// Peças da página
// ---------------------------------------------------------------------

// A página inteira, montada do que o service trouxe. cadastradas: todas as
// metas do banco, também as encerradas (para MetasEncerradas).
const NENHUMA = [];
// Sem Família, no lugar da leitura das metas da casa
const SEM_LEITURA = leituraFixa(null);

// O histórico de cada aplicação mostra só os lançamentos mais novos
const LIMITE_DO_HISTORICO = 15;

// Abaixo disso, o valor some no arredondamento para centavos: não ganha o "−"
const ZERO_NA_TELA = 0.004;
// Com uma casa decimal, os meses cobertos aparecem como "1" neste intervalo
const UM_MES_NA_TELA = { de: 0.95, ate: 1.05 };
// Mudança do alvo da reserva que vale contar (R$ 1)
const MUDANCA_DO_ALVO = 1;
// Ganho em vendas menor que um centavo não aparece
const UM_CENTAVO = 0.01;

// Aba lembrada neste aparelho (só conveniência; sem ela abre em Metas)
const lerAba = () =>
  lerLocal(CHAVES.abaInvestimentos) === "investimentos"
    ? "investimentos"
    : "metas";

// Dica que abre ao passar o mouse (ou tocar/focar no celular)
function Dica({ rotulo, children, lado = "right" }) {
  return (
    <span className="group relative inline-flex" tabIndex={0}>
      <span className="cursor-help underline decoration-dotted underline-offset-2">
        {rotulo}
      </span>
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute bottom-full z-20 mb-2 w-72 max-w-[80vw] rounded-xl bg-grafite p-3 text-left text-xs font-normal text-cartao opacity-0 shadow-lg transition group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100 ${
          lado === "right" ? "right-0" : "left-0"
        }`}
      >
        {children}
      </span>
    </span>
  );
}

const Linha = ({ rotulo, valor, className = "" }) => (
  <div className="flex justify-between gap-3">
    <span>{rotulo}</span>
    <span className={`tabular-nums ${className}`}>{valor}</span>
  </div>
);

// + R$ 10,00 (verde) | − R$ 10,00 (vermelho)
function ComSinal({ v, className = "" }) {
  const { brl } = useMoeda();
  const neg = v < -ZERO_NA_TELA;
  return (
    <span
      className={`tabular-nums ${neg ? "text-erro" : "text-entrada"} ${className}`}
    >
      {neg ? "− " : "+ "}
      {brl(Math.abs(v))}
    </span>
  );
}

// Na reserva de emergência, a barra vira uma régua em meses de gasto, com
// a anotação de prancha da tela: onde está hoje e qual é o alvo
function ReguaDaReserva({ meta: m, brl }) {
  const meses = m.meses_reserva;
  const coberto = Math.min(Math.max(m.mesesCobertos ?? 0, 0), meses);
  const ate = `${(coberto / meses) * 100}%`;
  const fmt = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const umMes =
    m.mesesCobertos >= UM_MES_NA_TELA.de && m.mesesCobertos < UM_MES_NA_TELA.ate;
  return (
    <div>
      {m.mesesCobertos != null && (
        <p className="mb-1.5 text-sm italic text-muda">
          hoje: {fmt(m.mesesCobertos)} {umMes ? "mês" : "meses"} de gasto
          {m.alvo != null && ` · o alvo é ${brl(m.alvo)}`}
        </p>
      )}
      <div
        className="relative h-4"
        role="img"
        aria-label={`Cobre ${fmt(m.mesesCobertos ?? 0)} de ${meses} meses de gasto`}
      >
        <span className="absolute inset-x-0 top-1/2 h-px bg-borda/70" />
        <span
          className={`absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full ${
            m.concluida ? "bg-entrada" : "bg-ardosia"
          }`}
          style={{ width: ate }}
        />
        {Array.from({ length: meses + 1 }, (_, i) => (
          <span
            key={i}
            className={`absolute top-1/2 w-px -translate-y-1/2 bg-ardosia/70 ${
              i === 0 || i === meses ? "h-4" : "h-2.5"
            }`}
            style={{ left: `${(i / meses) * 100}%` }}
          />
        ))}
        <span
          className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ardosia"
          style={{ left: ate }}
        />
      </div>
      <div className="relative mt-1 h-4 text-xs tabular-nums text-muda">
        {Array.from({ length: meses + 1 }, (_, i) => (
          <span
            key={i}
            className={`absolute whitespace-nowrap ${
              i === 0 ? "" : i === meses ? "-translate-x-full" : "-translate-x-1/2"
            }`}
            style={{ left: `${(i / meses) * 100}%` }}
          >
            {i === meses ? `${i} meses` : i}
          </span>
        ))}
      </div>
    </div>
  );
}

// Negrito nos valores da frase ("Faltam R$ 300,00"), funcionando também
// com o olho fechado: procura os mesmos textos que a frase recebeu
const escaparRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function destacar(frase, trechos) {
  const lista = [...new Set(trechos.filter(Boolean))];
  if (!lista.length) return frase;
  const re = new RegExp(`(${lista.map(escaparRegex).join("|")})`);
  return frase.split(re).map((parte, i) =>
    lista.includes(parte) ? (
      <b key={i} className="font-semibold">
        {parte}
      </b>
    ) : (
      parte
    ),
  );
}

// Etiqueta só com contorno (tipo da meta, "Reserva" na aplicação)
const ETIQUETA =
  "shrink-0 whitespace-nowrap rounded-full border border-borda/75 px-2 py-px text-xs text-muda";

const ROTULO_MOV = {
  aporte: { saldo: "Aporte", cotas: "Compra" },
  resgate: { saldo: "Resgate", cotas: "Venda" },
  provento: { saldo: "Provento", cotas: "Provento" },
  atualizar: { saldo: "Saldo atualizado", cotas: "Cotação" },
};

// ---------------------------------------------------------------------

const Investments = ({ session, familia }) => {
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl, preco } = useMoeda();
  const hoje = hojeISO();
  const familiaId = familia?.id ?? null;
  const [aba, setAba] = useState(lerAba);
  const [versao, setVersao] = useState(0);
  // Voltando à página, o que já está no cache aparece na hora; as leituras
  // atualizam se estiver velho (services/cache.js)
  const paginaLida = useLeitura(buscarPaginaDeInvestimentos, [hoje], { versao });
  const carteirasLidas = useLeitura(buscarCarteirasDeConta, [], {
    versao,
    vazio: NENHUMA,
  });
  // Com Família: as metas da casa também aparecem no "Novo aporte"
  const { dados: metasDaFamilia } = useLeitura(
    familiaId ? buscarMetasDaFamilia : SEM_LEITURA,
    [familiaId ?? ""],
    { versao, vazio: NENHUMA },
  );
  // Sem as carteiras (falhou sem nada lido antes), a página não monta: o
  // "Novo aporte" não abre sem ter onde aplicar
  const pagina =
    carteirasLidas.erro && carteirasLidas.dados === NENHUMA
      ? null
      : (paginaLida.dados ?? null);
  const carteiras = carteirasLidas.dados;
  const erroDaLeitura = paginaLida.erro ?? carteirasLidas.erro;
  // Erro de excluir ou reativar: sai quando a página relê
  const [erroDaAcao, setErroDaAcao] = useState("");
  const erro =
    erroDaAcao ||
    (erroDaLeitura
      ? mensagemDoErro(erroDaLeitura, "carregar seus investimentos")
      : "");
  // { tipo: "movimento" | "aplicacao" | "meta", item?, inicial? }
  const [modal, setModal] = useState(null);
  const [historicoAberto, setHistoricoAberto] = useState(null);
  const [excluindo, setExcluindo] = useState(null); // item do histórico a confirmar

  const recarregar = useCallback(() => {
    setErroDaAcao("");
    setVersao((v) => v + 1);
  }, []);
  const fechar = useCallback(() => setModal(null), []);

  function trocarAba(a) {
    setAba(a);
    gravarLocal(CHAVES.abaInvestimentos, a);
  }

  // Botões do histórico e de reativar. acao: o verbo da mensagem de erro
  // ("Não foi possível excluir.", utils/erros.js)
  async function tentar(acao, fazer) {
    try {
      await fazer();
    } catch (err) {
      console.error(err);
      setErroDaAcao(mensagemDoErro(err, acao));
    }
  }

  const excluir = (item) =>
    tentar("excluir", async () => {
      if (item.origem === "atualizacao") {
        await excluirAtualizacao(item.id);
        avisar("Atualização excluída");
      } else {
        // O movimento vai para a Lixeira (em Transações)
        await excluirMovimento(item.id);
        avisarComDesfazer(
          "Movimento excluído",
          () => restaurarDaLixeira([item.id]),
          recarregar,
        );
      }
      setExcluindo(null);
      recarregar();
    });

  const reativarMeta = (m) =>
    tentar("reativar", async () => {
      await atualizarMeta(m.id, { ativa: true });
      recarregar();
    });

  const reativar = (a) =>
    tentar("salvar", async () => {
      await atualizarAplicacao(a.id, { ativa: true });
      recarregar();
    });

  const inv = pagina?.investimentos;
  const ativas = inv ? [...inv.saldo, ...inv.cotas].filter((a) => a.ativa) : [];
  const metas = pagina?.metas ?? [];
  const temReserva = metas.some((m) => m.tipo === "reserva");
  // Aplicações que guardam dinheiro da reserva (para o selo 🛟 no card)
  const idsComReserva = new Set(
    metas
      .filter((m) => m.tipo === "reserva")
      .flatMap((m) => m.ondeEsta.filter((o) => o.valor > 0).map((o) => o.id)),
  );

  // ---------- Metas ----------
  // Cartão de meta em frase (gravura, dez/2026): valor grande, barra fina
  // (na reserva, a régua em meses de gasto), quanto falta e quando chega, e
  // uma linha com onde está, aportado e rendimento
  function cardMeta(m) {
    const reserva = m.tipo === "reserva";
    const largura = `${Math.min((m.pct ?? 0) * 100, 100)}%`;
    const cor = m.concluida ? "bg-entrada" : "bg-ardosia";
    const lugares = m.ondeEsta.filter((o) => o.valor > 0);
    const frase = fraseDaMeta(m, brl);
    const destaques = [
      m.falta != null && brl(m.falta),
      m.sugerido != null && brl(m.sugerido),
      m.prazo && mesAno(m.prazo),
    ];
    return (
      <article
        key={m.id}
        className="flex flex-col gap-3 rounded-xl border border-borda/60 bg-cartao px-6 py-6 md:px-7"
      >
        <div className="flex items-center gap-2.5">
          {m.icone && (
            <span aria-hidden="true" className="text-lg leading-none">
              {m.icone}
            </span>
          )}
          <h3 className="min-w-0 flex-1 text-[1.1875rem] font-medium leading-snug">
            {m.nome}
          </h3>
          <div className="flex shrink-0 items-center gap-1">
            <span className={ETIQUETA}>
              {m.prazo
                ? `até ${mesAno(m.prazo)}`
                : reserva
                  ? "em meses de gasto"
                  : "sem prazo"}
            </span>
            <button
              type="button"
              onClick={() => setModal({ tipo: "meta", item: m })}
              aria-label={`Editar ${m.nome}`}
              className="rounded-full p-1.5 text-ardosia transition hover:bg-celeste/25"
            >
              <Pencil size={15} />
            </button>
          </div>
        </div>

        <p className="mt-1 font-titulo text-[2rem] font-medium leading-tight tabular-nums text-ardosia">
          {brl(m.valor)}{" "}
          <span className="ml-1 font-sans text-[0.9375rem] font-normal text-muda">
            {reserva || m.alvo == null ? "guardados" : `de ${brl(m.alvo)}`}
          </span>
        </p>

        {reserva && m.meses_reserva > 0 ? (
          <ReguaDaReserva meta={m} brl={brl} />
        ) : (
          <div className="h-1 overflow-hidden rounded-full bg-borda/30">
            <div
              className={`h-1 rounded-full ${cor}`}
              style={{ width: largura }}
            />
          </div>
        )}

        {(frase || (reserva && pagina.gasto.media != null)) && (
          <p className="text-[0.9375rem] text-grafite">
            {frase && destacar(frase, destaques)}
            {reserva && pagina.gasto.media != null && (
              <span className="block text-sm italic text-muda">
                O mês de gasto é a média dos últimos {pagina.gasto.meses.length}{" "}
                meses fechados: {brl(pagina.gasto.media)}.
              </span>
            )}
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-borda/40 pt-4">
          <dl className="grid flex-1 grid-cols-3 gap-3">
            <div>
              <dt className="text-[0.8125rem] text-muda">Onde está</dt>
              <dd className="font-medium text-grafite">
                {lugares.length === 0
                  ? "—"
                  : lugares.length === 1
                    ? lugares[0].nome
                    : `${lugares[0].nome} e mais ${lugares.length - 1}`}
              </dd>
            </div>
            <div>
              <dt className="text-[0.8125rem] text-muda">Aportado</dt>
              <dd className="font-medium tabular-nums text-grafite">
                {brl(m.aportado)}
              </dd>
            </div>
            <div>
              <dt className="text-[0.8125rem] text-muda">Rendimento</dt>
              <dd className="font-medium">
                <ComSinal v={m.rendimento} />
              </dd>
            </div>
          </dl>
          <span className="shrink-0 text-xs text-muda">
            <Dica rotulo="detalhes">
              <p className="mb-1.5 font-semibold">Onde está o dinheiro</p>
              {m.ondeEsta.length ? (
                m.ondeEsta.map((o) => (
                  <Linha key={o.id} rotulo={o.nome} valor={brl(o.valor)} />
                ))
              ) : (
                <p className="text-cartao/70">
                  Nenhum aporte ligado a esta meta ainda.
                </p>
              )}
              <div className="mt-2 border-t border-cartao/20 pt-2">
                <Linha rotulo="Aportado" valor={brl(m.aportado)} />
                <Linha rotulo="Rendimento" valor={brl(m.rendimento)} />
              </div>
              {reserva && pagina.gasto.media != null && (
                <div className="mt-2 border-t border-cartao/20 pt-2">
                  <p className="mb-1 font-semibold">Gasto dos meses fechados</p>
                  <div className="grid grid-cols-3 gap-x-3">
                    {pagina.gasto.meses.map((g) => (
                      <span key={g.mes} className="flex justify-between gap-1">
                        <span>{nomeMes(g.mes)}</span>
                        <span className="tabular-nums">
                          {Math.round(g.total).toLocaleString("pt-BR")}
                        </span>
                      </span>
                    ))}
                  </div>
                  <Linha
                    rotulo={`Média × ${m.meses_reserva}`}
                    valor={brl(m.alvo)}
                    className="mt-1.5 font-semibold"
                  />
                  {m.alvoAnterior != null &&
                    Math.abs(m.alvo - m.alvoAnterior) >= MUDANCA_DO_ALVO && (
                      <p className="mt-1 text-cartao/70">
                        Alvo {m.alvo > m.alvoAnterior ? "subiu" : "desceu"}{" "}
                        {brl(Math.abs(m.alvo - m.alvoAnterior))} desde o mês
                        passado.
                      </p>
                    )}
                </div>
              )}
            </Dica>
          </span>
        </div>
      </article>
    );
  }

  const reservaAtiva = metas.find((m) => m.tipo === "reserva");
  const colunasDasMetas = reservaAtiva
    ? [[reservaAtiva], metas.filter((m) => m !== reservaAtiva)]
    : [
        metas.filter((_, i) => i % 2 === 0),
        metas.filter((_, i) => i % 2 === 1),
      ];

  function abaMetas() {
    return (
      <>
        {/* Duas colunas (gravura, dez/2026): a reserva sozinha à esquerda e
            as outras metas empilhadas à direita; sem reserva, alternadas */}
        <div
          data-tour="metas"
          className="grid grid-cols-1 items-stretch gap-7 lg:grid-cols-[1.25fr_1fr]"
        >
          <div className="flex flex-col gap-7">
            {colunasDasMetas[0].map(cardMeta)}
          </div>
          <div className="flex flex-col gap-7">
            {colunasDasMetas[1].map(cardMeta)}
            <button
              type="button"
              onClick={() => setModal({ tipo: "meta" })}
              className="flex min-h-32 flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-borda p-5 text-sm text-muda transition hover:border-ardosia hover:text-ardosia"
            >
              <Plus size={20} />
              {temReserva
                ? "Nova meta"
                : "Criar reserva de emergência ou outra meta"}
            </button>
          </div>
        </div>
        <MetasEncerradas
          metas={pagina.cadastradas}
          onReativar={reativarMeta}
          motivoDeBloqueio={(m) => motivoParaNaoReativar(m, { temReserva })}
        />
      </>
    );
  }

  // ---------- Investimentos ----------
  function historico(a) {
    const modo = a.modo;
    return (
      <div className="flex flex-col gap-1 border-t pt-3 text-xs">
        {a.historico.length === 0 && (
          <p className="text-muda">Nada lançado ainda.</p>
        )}
        {a.historico.slice(0, LIMITE_DO_HISTORICO).map((h) => {
          const chave = `${h.origem}-${h.id}`;
          const confirmando = excluindo === chave;
          const valor =
            h.origem === "atualizacao"
              ? h.saldo != null
                ? brl(h.saldo)
                : preco(h.preco)
              : brl(h.valor);
          return (
            <div key={chave} className="flex items-center gap-2">
              <span
                className="w-16 shrink-0 tabular-nums text-muda"
                title={dataBR(h.data)}
              >
                {h.data.slice(0, 4) === hoje.slice(0, 4)
                  ? diaMes(h.data)
                  : dataBR(h.data)}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {ROTULO_MOV[h.tipo][modo]}
                {h.quantidade ? `, ${qtd(h.quantidade)}` : ""}
                {h.meta_familia_id ? " (meta da Família)" : ""}
              </span>
              <span className="tabular-nums">{valor}</span>
              {confirmando ? (
                <span className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => excluir(h)}
                    className="font-semibold text-erro"
                  >
                    Excluir
                  </button>
                  <button
                    type="button"
                    onClick={() => setExcluindo(null)}
                    className="text-muda"
                  >
                    Não
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setExcluindo(chave)}
                  aria-label="Excluir"
                  className="rounded p-1 text-muda transition hover:bg-erro-fundo hover:text-erro"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          );
        })}
        {a.historico.length > LIMITE_DO_HISTORICO && (
          <p className="text-muda">
            Os mais antigos estão na página Transações.
          </p>
        )}
      </div>
    );
  }

  function rodape(a, textoAcao) {
    const aberto = historicoAberto === a.id;
    return (
      <>
        <div className="flex items-center justify-between gap-2 text-xs text-muda">
          <span>
            {a.atualizadoEm
              ? `${a.modo === "cotas" ? "Preço de" : "Saldo de"} ${dataBR(a.atualizadoEm)}`
              : a.modo === "saldo"
                ? "Sem saldo informado: mostra o aportado"
                : "Sem cotação"}
            {/* Aportes/resgates lançados depois do saldo informado */}
            {a.atualizadoEm && a.depoisDoSaldo ? (
              <span title="Lançados depois do saldo informado: já estão somados no valor acima">
                {a.depoisDoSaldo > 0
                  ? ` + ${brl(a.depoisDoSaldo)} de aportes depois`
                  : ` − ${brl(-a.depoisDoSaldo)} de resgates depois`}
              </span>
            ) : null}
            {". "}
            <button
              type="button"
              onClick={() =>
                setModal({
                  tipo: "movimento",
                  inicial: { aplicacaoId: a.id, aba: "atualizar" },
                })
              }
              className="font-medium text-ardosia underline underline-offset-2"
            >
              Atualizar
            </button>
          </span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setModal({
                tipo: "movimento",
                inicial: { aplicacaoId: a.id, aba: "aporte" },
              })
            }
            className="flex items-center gap-1 rounded-lg border border-borda px-3 py-1.5 text-xs font-semibold text-grafite transition hover:bg-superficie"
          >
            <Plus size={14} /> {textoAcao}
          </button>
          <button
            type="button"
            onClick={() => {
              setHistoricoAberto(aberto ? null : a.id);
              setExcluindo(null);
            }}
            className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              aberto ? "bg-nevoa text-grafite" : "text-muda hover:bg-nevoa"
            }`}
          >
            <History size={14} /> Histórico
          </button>
        </div>
        {aberto && historico(a)}
      </>
    );
  }

  function cabecaCard(a, titulo, subtitulo, selo) {
    return (
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[1.1875rem] font-medium">{titulo}</h3>
          <p className="truncate text-xs text-muda">
            <i
              className="mr-1 inline-block size-2 rounded-sm"
              style={{ background: CLASSES[a.classe].cor }}
            />
            {subtitulo}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {selo}
          {!a.ativa && (
            <span className="text-[11px] text-muda">(desativada)</span>
          )}
          <button
            type="button"
            onClick={() => setModal({ tipo: "aplicacao", item: a })}
            aria-label={`Editar ${a.nome}`}
            className="rounded-full p-1.5 text-ardosia transition hover:bg-celeste/25"
          >
            <Pencil size={15} />
          </button>
        </div>
      </div>
    );
  }

  function cardSaldo(a) {
    const sub = [CLASSES[a.classe].rotulo, a.rentabilidade, a.instituicao]
      .filter(Boolean)
      .join(", ");
    return (
      <article
        key={a.id}
        className="flex flex-col gap-3 rounded-xl border border-borda/60 bg-cartao px-6 py-6"
      >
        {cabecaCard(
          a,
          a.nome,
          sub,
          idsComReserva.has(a.id) && (
            <span
              className={ETIQUETA}
              title="Guarda dinheiro da reserva de emergência"
            >
              Reserva
            </span>
          ),
        )}
        <div>
          <p className="font-titulo text-[1.75rem] font-medium leading-tight tabular-nums text-ardosia">
            {brl(a.valor)}
          </p>
          <p className="text-sm">
            <ComSinal v={a.rendimento} />{" "}
            <span className="text-muda">({pct(a.pct)})</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-y-1 border-t border-borda/40 pt-3 text-[0.8125rem]">
          <span className="text-muda">Aportado</span>
          <span className="text-right tabular-nums">{brl(a.aportado)}</span>
          <span className="text-muda">Liquidez</span>
          <span className="text-right">{LIQUIDEZ[a.liquidez] ?? "—"}</span>
          <span className="text-muda">Vencimento</span>
          <span className="text-right">
            {a.vencimento ? dataBR(a.vencimento) : "—"}
          </span>
        </div>
        {rodape(a, "Aporte")}
      </article>
    );
  }

  function cardCotas(a) {
    const classe = CLASSES[a.classe];
    const sub = [classe.rotulo, a.codigo ? a.nome : null, a.instituicao]
      .filter(Boolean)
      .join(", ");
    return (
      <article
        key={a.id}
        className="flex flex-col gap-3 rounded-xl border border-borda/60 bg-cartao px-6 py-6"
      >
        {cabecaCard(a, a.codigo || a.nome, sub)}
        <div>
          <p className="font-titulo text-[1.75rem] font-medium leading-tight tabular-nums text-ardosia">
            {brl(a.valor)}
          </p>
          <div className="text-sm">
            <Dica
              rotulo={
                <>
                  <ComSinal v={a.rendimento} />{" "}
                  <span className="text-muda">({pct(a.pct)})</span>
                </>
              }
              lado="left"
            >
              <p className="mb-1.5 font-semibold">Rendimento total</p>
              <Linha rotulo="Variação da cota" valor={brl(a.variacao)} />
              {classe.provento && (
                <Linha rotulo={classe.provento} valor={brl(a.proventos)} />
              )}
              {Math.abs(a.realizado) >= UM_CENTAVO && (
                <Linha rotulo="Ganho em vendas" valor={brl(a.realizado)} />
              )}
              <Linha
                rotulo="Total"
                valor={brl(a.rendimento)}
                className="mt-1 border-t border-cartao/20 pt-1 font-semibold"
              />
            </Dica>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-y-1 border-t border-borda/40 pt-3 text-[0.8125rem]">
          <span className="text-muda">
            {CLASSES[a.classe]?.quantidade ?? "Cotas"}
          </span>
          <span className="text-right tabular-nums">{qtd(a.cotas)}</span>
          <span className="text-muda">Preço médio</span>
          <span className="text-right tabular-nums">
            {a.precoMedio != null ? preco(a.precoMedio) : "—"}
          </span>
          <span className="text-muda">Preço atual</span>
          <span className="text-right tabular-nums">
            {a.precoAtual ? preco(a.precoAtual) : "—"}
          </span>
          <span className="text-muda">Variação da cota</span>
          <ComSinal v={a.variacao} className="text-right" />
          <span className="text-muda">{classe.provento ?? "Proventos"}</span>
          {classe.provento ? (
            <ComSinal v={a.proventos} className="text-right" />
          ) : (
            <span className="text-right text-muda">
              {CLASSES[a.classe]?.semProvento ?? "—"}
            </span>
          )}
        </div>
        {rodape(a, "Compra")}
      </article>
    );
  }

  function abaInvestimentos() {
    const r = inv.resumo;
    const vazio = inv.saldo.length + inv.cotas.length === 0;
    return (
      <div className="flex flex-col gap-8">
        <section
          data-tour="patrimonio"
          className="grid grid-cols-1 items-center gap-6 rounded-xl border border-borda/60 bg-cartao px-7 py-6 lg:grid-cols-[1fr_2fr_1fr]"
        >
          <div>
            <p className="text-sm text-muda">Patrimônio investido</p>
            <p className="font-titulo text-[2rem] font-medium leading-tight tabular-nums text-ardosia">
              {brl(r.patrimonio)}
            </p>
            <p className="mt-1 text-sm italic text-muda">
              Aportado: {brl(r.aportado)}
            </p>
          </div>
          <div>
            {r.porClasse.length > 0 ? (
              <Dica
                lado="left"
                rotulo={
                  <span className="flex h-1.5 w-[min(36rem,70vw)] overflow-hidden rounded-full lg:w-[28rem] xl:w-[34rem]">
                    {r.porClasse.map((c) => (
                      <span
                        key={c.classe}
                        style={{ width: `${c.pct * 100}%`, background: c.cor }}
                      />
                    ))}
                  </span>
                }
              >
                <p className="mb-1.5 font-semibold">Por classe</p>
                {r.porClasse.map((c) => (
                  <Linha
                    key={c.classe}
                    rotulo={`${c.rotulo} (${pct(c.pct)})`}
                    valor={brl(c.valor)}
                  />
                ))}
              </Dica>
            ) : (
              <div className="h-1.5 rounded-full bg-borda/30" />
            )}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {r.porClasse.map((c) => (
                <span key={c.classe}>
                  <i
                    className="mr-1 inline-block size-2.5 rounded-sm"
                    style={{ background: c.cor }}
                  />
                  {c.rotulo} <b>{pct(c.pct)}</b>
                </span>
              ))}
            </div>
          </div>
          <div className="lg:text-right">
            <p className="text-sm text-muda">Rendimento total</p>
            <p className="font-titulo text-2xl font-medium">
              <ComSinal v={r.rendimento} />
            </p>
            <p className="text-sm italic text-muda">
              Em {nomeMes(hoje)}: <ComSinal v={r.mes.total} />
              {r.mes.proventos > 0 && ` (proventos ${brl(r.mes.proventos)})`}
            </p>
          </div>
        </section>

        {vazio && (
          <p className="rounded-2xl border border-dashed border-borda p-6 text-sm text-muda">
            Nenhuma aplicação ainda. Comece cadastrando a sua (ex.: CDB
            Santander) em “Nova aplicação”, depois registre os aportes.
          </p>
        )}

        {inv.saldo.length > 0 && (
          <section>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-medium">Renda fixa e fundos</h2>
              <span className="text-sm text-muda">
                Você aporta e atualiza o saldo
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {inv.saldo.map(cardSaldo)}
            </div>
          </section>
        )}

        {inv.cotas.length > 0 && (
          <section>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-medium">Renda variável</h2>
              <span className="text-sm text-muda">
                Em cotas: o preço muda todo dia
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {inv.cotas.map(cardCotas)}
            </div>
          </section>
        )}

        {inv.desativadas.length > 0 && (
          <details className="border-t border-borda/40 pt-4 text-sm">
            <summary className="cursor-pointer text-muda">
              Aplicações desativadas ({inv.desativadas.length})
            </summary>
            <ul className="mt-3 divide-y divide-borda/40">
              {inv.desativadas.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <span className="min-w-0 truncate">
                    {a.codigo || a.nome}{" "}
                    <span className="text-xs text-muda">
                      {CLASSES[a.classe].rotulo}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => reativar(a)}
                    className="shrink-0 rounded-lg border border-borda px-3 py-1.5 text-xs font-semibold text-grafite transition hover:bg-superficie"
                  >
                    Reativar
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    );
  }

  const botaoSec =
    "inline-flex items-center gap-1.5 rounded-lg border border-borda bg-cartao px-3 py-2.5 text-sm font-medium text-grafite transition hover:border-ardosia hover:text-ardosia";

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho titulo="Metas e investimentos" session={session}>
        {/* No celular o botão secundário fica só com o "+" para os dois
            caberem numa linha ao lado do avatar */}
        {/* Como na gravura (dez/2026): Novo aporte secundário e Nova meta
            (ou Nova aplicação) como o botão principal */}
        <div data-tour="botoes" className="flex gap-2">
          <button
            type="button"
            className={botaoSec}
            aria-label="Novo aporte"
            title="Novo aporte"
            onClick={() => setModal({ tipo: "movimento" })}
          >
            <Plus size={16} />
            <span className="hidden sm:inline">Novo aporte</span>
          </button>
          <Button
            onClick={() =>
              setModal({ tipo: aba === "metas" ? "meta" : "aplicacao" })
            }
            icon={<Plus size={18} />}
            className="!w-auto"
          >
            {aba === "metas" ? "Nova meta" : "Nova aplicação"}
          </Button>
        </div>
      </Cabecalho>

      <div
        data-tour="abas"
        className="flex gap-7 border-b border-borda/60"
      >
        {[
          ["metas", "Metas"],
          ["investimentos", "Investimentos"],
        ].map(([v, r]) => (
          <button
            key={v}
            type="button"
            onClick={() => trocarAba(v)}
            aria-pressed={aba === v}
            className={`-mb-px border-b-2 px-0.5 pb-2.5 text-[0.97rem] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste ${
              aba === v
                ? "border-ardosia font-semibold text-ardosia"
                : "border-transparent text-muda hover:text-ardosia"
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {erro && (
        <p className="rounded-lg bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}

      {!pagina
        ? !erro && <p className="text-sm text-muda">Carregando…</p>
        : aba === "metas"
          ? abaMetas()
          : abaInvestimentos()}

      <ModalMovimento
        aberto={modal?.tipo === "movimento"}
        onFechar={fechar}
        onSalvo={recarregar}
        aplicacoes={ativas}
        metas={metas}
        metasDaFamilia={metasDaFamilia}
        carteiras={carteiras}
        inicial={modal?.inicial}
      />
      <ModalAplicacao
        aberto={modal?.tipo === "aplicacao"}
        onFechar={fechar}
        onSalvo={recarregar}
        aplicacao={modal?.tipo === "aplicacao" ? modal.item : undefined}
      />
      <ModalMeta
        aberto={modal?.tipo === "meta"}
        onFechar={fechar}
        onSalvo={recarregar}
        meta={modal?.tipo === "meta" ? modal.item : undefined}
        temReserva={temReserva}
        gasto={pagina?.gasto}
      />

      <TutorialDaPagina
        nome="investimentos"
        session={session}
        pronto={!!pagina}
        condicoes={{
          naMetas: aba === "metas",
          naInvestimentos: aba === "investimentos",
        }}
      />
    </div>
  );
};

// Com a Família em uso, a página mostra as metas da casa
// (components/MetasDaFamilia.jsx)
const InvestmentsPage = porEspaco(Investments, MetasDaFamilia);
export default InvestmentsPage;
