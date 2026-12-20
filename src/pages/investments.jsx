import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { History, Pencil, Plus, Trash2 } from "lucide-react";
import Cabecalho from "../components/Cabecalho";
import TutorialDaPagina from "../components/TutorialDaPagina";
import Button from "../components/button";
import ModalMovimento from "../components/ModalMovimento";
import ModalAplicacao from "../components/ModalAplicacao";
import ModalMeta from "../components/ModalMeta";
import MetasDaFamilia from "../components/MetasDaFamilia";
import MetasEncerradas from "../components/MetasEncerradas";
import { buscarMetasDaFamilia } from "../services/familia";
import {
  atualizarAplicacao,
  atualizarMeta,
  buscarCarteirasDeConta,
  buscarDadosInvestimentos,
  excluirAtualizacao,
  excluirMovimento,
} from "../services/investimentos";
import { restaurarDaLixeira } from "../services/searchData";
import { avisar } from "../utils/avisos";
import {
  CLASSES,
  LIQUIDEZ,
  dataBR,
  diaMes,
  hojeISO,
  mensagemDeErro,
  mesAno,
  montarPagina,
  nomeMes,
  pct,
  qtd,
} from "../utils/investimentos";
import useMoeda from "../hooks/useMoeda";

// ---------------------------------------------------------------------
// Peças da página
// ---------------------------------------------------------------------

// Aba lembrada neste navegador (só conveniência; sem ela abre em Metas)
function lerAba() {
  try {
    return localStorage.getItem("abaInvestimentos") === "investimentos"
      ? "investimentos"
      : "metas";
  } catch {
    return "metas";
  }
}
function guardarAba(aba) {
  try {
    localStorage.setItem("abaInvestimentos", aba);
  } catch {
    /* sem armazenamento: só não lembra */
  }
}

// Aviso que abre ao passar o mouse (ou tocar/focar no celular)
function Aviso({ rotulo, children, lado = "right" }) {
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
  const neg = v < -0.004;
  return (
    <span
      className={`tabular-nums ${neg ? "text-erro" : "text-entrada"} ${className}`}
    >
      {neg ? "− " : "+ "}
      {brl(Math.abs(v))}
    </span>
  );
}

const ROTULO_MOV = {
  aporte: { saldo: "Aporte", cotas: "Compra" },
  resgate: { saldo: "Resgate", cotas: "Venda" },
  provento: { saldo: "Provento", cotas: "Provento" },
  atualizar: { saldo: "Saldo atualizado", cotas: "Cotação" },
};

// ---------------------------------------------------------------------

const Investments = ({ session, familiaId = null }) => {
  // Valores em reais, ou escondidos pelo olho do cabeçalho
  const { brl, preco } = useMoeda();
  const hoje = hojeISO();
  const [aba, setAba] = useState(lerAba);
  // Voltando à página, o que já está no cache aparece na hora; a busca
  // abaixo atualiza se estiver velho (services/cache.js)
  const [dados, setDados] = useState(
    () => buscarDadosInvestimentos.agora(hoje) ?? null,
  );
  const [carteiras, setCarteiras] = useState(
    () => buscarCarteirasDeConta.agora() ?? [],
  );
  const [erro, setErro] = useState("");
  const [versao, setVersao] = useState(0);
  // { tipo: "movimento" | "aplicacao" | "meta", item?, inicial? }
  const [modal, setModal] = useState(null);
  const [historicoAberto, setHistoricoAberto] = useState(null);
  const [excluindo, setExcluindo] = useState(null); // item do histórico a confirmar
  // Com Família: as metas da casa também aparecem no "Novo aporte"
  const [metasDaFamilia, setMetasDaFamilia] = useState(
    () => (familiaId && buscarMetasDaFamilia.agora(familiaId)) || [],
  );

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  const fechar = useCallback(() => setModal(null), []);

  useEffect(() => {
    let ativo = true;
    Promise.all([buscarDadosInvestimentos(hoje), buscarCarteirasDeConta()])
      .then(([d, c]) => {
        if (!ativo) return;
        setDados(d);
        setCarteiras(c);
        setErro("");
      })
      .catch(
        (err) =>
          ativo && setErro(mensagemDeErro(err, "carregar seus investimentos")),
      );
    return () => {
      ativo = false;
    };
  }, [versao, hoje]);

  useEffect(() => {
    if (!familiaId) return;
    let ativo = true;
    buscarMetasDaFamilia(familiaId)
      .then((m) => ativo && setMetasDaFamilia(m))
      .catch(console.error);
    return () => {
      ativo = false;
    };
  }, [familiaId, versao]);

  const pagina = useMemo(
    () => (dados ? montarPagina(dados, hoje) : null),
    [dados, hoje],
  );

  function trocarAba(a) {
    setAba(a);
    guardarAba(a);
  }

  async function excluir(item) {
    try {
      if (item.origem === "atualizacao") {
        await excluirAtualizacao(item.id);
        avisar("Atualização excluída");
      } else {
        // O movimento vai para a Lixeira (em Transações), onde fica 30 dias
        await excluirMovimento(item.id);
        avisar("Movimento excluído", {
          acao: {
            rotulo: "Desfazer",
            executar: async () => {
              await restaurarDaLixeira([item.id]);
              avisar("Exclusão desfeita");
              recarregar();
            },
          },
        });
      }
      setExcluindo(null);
      recarregar();
    } catch (err) {
      setErro(mensagemDeErro(err, "excluir"));
    }
  }

  async function reativarMeta(m) {
    try {
      await atualizarMeta(m.id, { ativa: true });
      recarregar();
    } catch (err) {
      setErro(mensagemDeErro(err, "reativar"));
    }
  }

  async function reativar(a) {
    try {
      await atualizarAplicacao(a.id, { ativa: true });
      recarregar();
    } catch (err) {
      setErro(mensagemDeErro(err));
    }
  }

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
  function cardMeta(m) {
    const reserva = m.tipo === "reserva";
    const largura = `${Math.min((m.pct ?? 0) * 100, 100)}%`;
    const cor = m.concluida ? "bg-entrada" : "bg-ardosia";
    return (
      <article
        key={m.id}
        className="flex flex-col gap-3 rounded-2xl bg-cartao p-5"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-lg font-semibold leading-snug">
            {m.icone && <span className="mr-1.5">{m.icone}</span>}
            {m.nome}
          </h3>
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-xs text-muda">
              {m.prazo
                ? `até ${mesAno(m.prazo)}`
                : reserva
                  ? "alvo dinâmico"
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

        {reserva ? (
          <p className="text-xl font-semibold">
            {m.mesesCobertos != null ? (
              <>
                Cobre{" "}
                {m.mesesCobertos.toLocaleString("pt-BR", {
                  maximumFractionDigits: 1,
                })}{" "}
                {m.mesesCobertos >= 0.95 && m.mesesCobertos < 1.05
                  ? "mês"
                  : "meses"}{" "}
                <span className="text-sm font-normal text-muda">
                  de {m.meses_reserva}
                </span>
              </>
            ) : (
              <>
                {brl(m.valor)}{" "}
                <span className="text-sm font-normal text-muda">guardados</span>
              </>
            )}
          </p>
        ) : (
          <p className="text-xl font-semibold tabular-nums">
            {brl(m.valor)}{" "}
            <span className="text-sm font-normal text-muda">
              de {brl(m.alvo)}
            </span>
          </p>
        )}

        <div className="relative h-2 overflow-hidden rounded-full bg-nevoa">
          <div
            className={`h-2 rounded-full ${cor}`}
            style={{ width: largura }}
          />
          {reserva && (
            <div className="absolute inset-0 flex justify-between">
              {Array.from({ length: m.meses_reserva + 1 }, (_, i) => (
                <span key={i} className="h-2 w-0.5 bg-cartao" />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-muda">
          <span className="tabular-nums">
            {reserva && m.alvo != null
              ? `${brl(m.valor)} de ${brl(m.alvo)}`
              : m.concluida
                ? "Meta atingida 🎉"
                : pct(m.pct)}
          </span>
          <Aviso
            rotulo={
              m.sugerido != null && !m.concluida
                ? `${brl(m.sugerido)}/mês`
                : "detalhes"
            }
          >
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
                  Math.abs(m.alvo - m.alvoAnterior) >= 1 && (
                    <p className="mt-1 text-cartao/70">
                      Alvo {m.alvo > m.alvoAnterior ? "subiu" : "desceu"}{" "}
                      {brl(Math.abs(m.alvo - m.alvoAnterior))} desde o mês
                      passado.
                    </p>
                  )}
              </div>
            )}
            {m.sugerido != null && !m.concluida && (
              <p className="mt-2 border-t border-cartao/20 pt-2 text-cartao/70">
                {m.prazoPassou
                  ? `O prazo (${mesAno(m.prazo)}) já passou: faltam ${brl(m.falta)}.`
                  : `${brl(m.sugerido)} por mês nos próximos ${m.mesesRestantes} ${m.mesesRestantes === 1 ? "mês" : "meses"} para chegar em ${mesAno(m.prazo)}.`}
              </p>
            )}
          </Aviso>
        </div>
      </article>
    );
  }

  function abaMetas() {
    return (
      <>
        <div
          data-tour="metas"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {metas.map(cardMeta)}
          <button
            type="button"
            onClick={() => setModal({ tipo: "meta" })}
            className="flex min-h-40 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-borda p-5 text-sm text-muda transition hover:border-ardosia hover:text-ardosia"
          >
            <Plus size={20} />
            {temReserva
              ? "Nova meta"
              : "Criar reserva de emergência ou outra meta"}
          </button>
        </div>
        <MetasEncerradas
          metas={dados?.metas}
          onReativar={reativarMeta}
          motivoDeBloqueio={(m) =>
            m.tipo === "reserva" && temReserva
              ? "Encerre a reserva de emergência atual para reativar esta."
              : null
          }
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
        {a.historico.slice(0, 15).map((h) => {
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
        {a.historico.length > 15 && (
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
            className="flex items-center gap-1 rounded-lg bg-celeste/25 px-3 py-1.5 text-xs font-semibold text-ardosia transition hover:bg-celeste/40"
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
          <h3 className="truncate font-semibold">{titulo}</h3>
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
        className="flex flex-col gap-3 rounded-2xl bg-cartao p-5"
      >
        {cabecaCard(
          a,
          a.nome,
          sub,
          idsComReserva.has(a.id) && (
            <span
              className="rounded-full bg-salvia px-2 py-0.5 text-[11px]"
              title="Guarda dinheiro da reserva de emergência"
            >
              🛟 Reserva
            </span>
          ),
        )}
        <div>
          <p className="text-2xl font-semibold tabular-nums">{brl(a.valor)}</p>
          <p className="text-sm">
            <ComSinal v={a.rendimento} />{" "}
            <span className="text-muda">({pct(a.pct)})</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-y-1 border-t pt-3 text-xs">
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
        className="flex flex-col gap-3 rounded-2xl bg-cartao p-5"
      >
        {cabecaCard(a, a.codigo || a.nome, sub)}
        <div>
          <p className="text-2xl font-semibold tabular-nums">{brl(a.valor)}</p>
          <div className="text-sm">
            <Aviso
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
              {Math.abs(a.realizado) >= 0.01 && (
                <Linha rotulo="Ganho em vendas" valor={brl(a.realizado)} />
              )}
              <Linha
                rotulo="Total"
                valor={brl(a.rendimento)}
                className="mt-1 border-t border-cartao/20 pt-1 font-semibold"
              />
            </Aviso>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-y-1 border-t pt-3 text-xs">
          <span className="text-muda">
            {a.classe === "cripto" ? "Quantidade" : "Cotas"}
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
              {a.classe === "etf" ? "não paga" : "—"}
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
          className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_2fr_1fr]"
        >
          <div>
            <p className="text-sm text-muda">Patrimônio investido</p>
            <p className="text-4xl font-semibold tracking-tight tabular-nums">
              {brl(r.patrimonio)}
            </p>
            <p className="mt-1 text-sm text-muda">
              Aportado: {brl(r.aportado)}
            </p>
          </div>
          <div>
            {r.porClasse.length > 0 ? (
              <Aviso
                lado="left"
                rotulo={
                  <span className="flex h-3 w-[min(36rem,70vw)] overflow-hidden rounded-full lg:w-[28rem] xl:w-[34rem]">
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
              </Aviso>
            ) : (
              <div className="h-3 rounded-full bg-ardosia/15" />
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
            <p className="text-2xl font-semibold">
              <ComSinal v={r.rendimento} />
            </p>
            <p className="text-sm text-muda">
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
              <h2 className="text-xl">Renda fixa e fundos</h2>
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
              <h2 className="text-xl">Renda variável</h2>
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
                    className="shrink-0 rounded-lg bg-celeste/25 px-3 py-1.5 text-xs font-semibold text-ardosia transition hover:bg-celeste/40"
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
        <div data-tour="botoes" className="flex gap-2">
          <button
            type="button"
            className={botaoSec}
            aria-label={aba === "metas" ? "Nova meta" : "Nova aplicação"}
            title={aba === "metas" ? "Nova meta" : "Nova aplicação"}
            onClick={() =>
              setModal({ tipo: aba === "metas" ? "meta" : "aplicacao" })
            }
          >
            <Plus size={16} />
            <span className="hidden sm:inline">
              {aba === "metas" ? "Nova meta" : "Nova aplicação"}
            </span>
          </button>
          <Button
            onClick={() => setModal({ tipo: "movimento" })}
            icon={<Plus size={18} />}
            className="!w-auto"
          >
            Novo aporte
          </Button>
        </div>
      </Cabecalho>

      <div
        data-tour="abas"
        className="flex w-fit gap-1 rounded-xl bg-cartao p-1 text-sm"
      >
        {[
          ["metas", "Metas"],
          ["investimentos", "Investimentos"],
        ].map(([v, r]) => (
          <button
            key={v}
            type="button"
            onClick={() => trocarAba(v)}
            className={`rounded-lg px-5 py-2 transition ${
              aba === v
                ? "bg-celeste/40 font-semibold text-ardosia"
                : "text-muda hover:text-ardosia"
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
export default function InvestmentsPage(props) {
  const espacos = useOutletContext();
  return espacos?.naFamilia ? (
    <MetasDaFamilia {...props} familia={espacos.familia} />
  ) : (
    <Investments {...props} familiaId={espacos?.familia?.id ?? null} />
  );
}
