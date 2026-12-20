import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import Button from "./button";
import Cabecalho from "./Cabecalho";
import Esqueleto from "./Esqueleto";
import ModalMeta from "./ModalMeta";
import MetasEncerradas from "./MetasEncerradas";
import useMoeda from "../hooks/useMoeda";
import {
  buscarAportesDaFamilia,
  buscarMetasDaFamilia,
} from "../services/familia";
import { atualizarMeta } from "../services/investimentos";
import {
  dataBR,
  hojeISO,
  mesAno,
  montarMetasDaCasa,
  pct,
} from "../utils/investimentos";
import { nomesDosMembros } from "../utils/transacoes";

// Metas e investimentos com a Família em uso (modelo 2, MODELO-DO-ACERTO.md):
// as metas da casa, com o quanto cada pessoa aportou. Cada um aporta do
// próprio espaço pessoal (Novo aporte › meta da Família); aqui conta só o
// valor aportado, sem o rendimento, e não há aplicações nem contas da casa.
// familia: { id, membros } (pages/home.jsx, useEspacos)
export default function MetasDaFamilia({ session, familia }) {
  const { brl } = useMoeda();
  const hoje = hojeISO();
  const membros = familia.membros;
  const nomes = useMemo(() => nomesDosMembros(membros), [membros]);
  const [dados, setDados] = useState(() => {
    const metas = buscarMetasDaFamilia.agora(familia.id);
    const aportes = buscarAportesDaFamilia.agora();
    return metas && aportes ? { metas, aportes } : null;
  });
  const [erro, setErro] = useState("");
  const [versao, setVersao] = useState(0);
  const [editando, setEditando] = useState(null); // null | "nova" | meta

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  const fechar = useCallback(() => setEditando(null), []);

  useEffect(() => {
    let ativo = true;
    Promise.all([buscarMetasDaFamilia(familia.id), buscarAportesDaFamilia()])
      .then(([metas, aportes]) => {
        if (!ativo) return;
        setDados({ metas, aportes });
        setErro("");
      })
      .catch((err) => {
        console.error(err);
        if (ativo) setErro("Não foi possível carregar as metas da casa.");
      });
    return () => {
      ativo = false;
    };
  }, [familia.id, versao]);

  const metas = useMemo(
    () => (dados ? montarMetasDaCasa(dados.metas, dados.aportes, hoje) : null),
    [dados, hoje],
  );
  async function reativar(m) {
    try {
      await atualizarMeta(m.id, { ativa: true });
      recarregar();
    } catch (err) {
      console.error(err);
      setErro("Não foi possível reativar a meta. Tente de novo.");
    }
  }

  const nomeDe = (id) => {
    const n = nomes.get(id);
    return n ? (n.eu ? "Você" : n.nome) : "Quem saiu";
  };

  function cardMeta(m) {
    const largura = `${Math.min((m.pct ?? 0) * 100, 100)}%`;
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
              {m.prazo ? `até ${mesAno(m.prazo)}` : "sem prazo"}
            </span>
            <button
              type="button"
              onClick={() => setEditando(m)}
              aria-label={`Editar ${m.nome}`}
              className="rounded-full p-1.5 text-ardosia transition hover:bg-celeste/25"
            >
              <Pencil size={15} />
            </button>
          </div>
        </div>

        <p className="text-xl font-semibold tabular-nums">
          {brl(m.valor)}{" "}
          {m.alvo != null && (
            <span className="text-sm font-normal text-muda">
              de {brl(m.alvo)}
            </span>
          )}
        </p>

        <div className="h-2 overflow-hidden rounded-full bg-nevoa">
          <div
            className={`h-2 rounded-full ${m.concluida ? "bg-entrada" : "bg-ardosia"}`}
            style={{ width: largura }}
          />
        </div>

        <p className="text-xs text-muda">
          {m.concluida
            ? "Meta atingida 🎉"
            : m.sugerido != null
              ? m.prazoPassou
                ? `${pct(m.pct)}. O prazo já passou: faltam ${brl(m.falta)}.`
                : `${pct(m.pct)}. ${brl(m.sugerido)} por mês para chegar em ${mesAno(m.prazo)}.`
              : pct(m.pct)}
        </p>

        <div className="border-t border-borda/50 pt-3 text-sm">
          {m.porPessoa.length === 0 ? (
            <p className="text-muda">Ninguém aportou ainda.</p>
          ) : (
            <>
              <ul className="flex flex-col gap-1">
                {m.porPessoa.map((p) => (
                  <li key={p.dono} className="flex justify-between gap-3">
                    <span className="text-grafite">{nomeDe(p.dono)}</span>
                    <span className="tabular-nums text-grafite">
                      {brl(p.valor)}
                    </span>
                  </li>
                ))}
              </ul>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-muda">
                  Ver os aportes ({m.movimentos.length})
                </summary>
                <ul className="mt-2 flex flex-col gap-1 text-xs">
                  {m.movimentos.map((a) => (
                    <li key={a.id} className="flex justify-between gap-3">
                      <span className="text-muda">
                        {dataBR(a.data)}, {nomeDe(a.dono)}
                        {a.tipo === "resgate" && " (resgate)"}
                      </span>
                      <span className="tabular-nums text-grafite">
                        {a.tipo === "resgate" ? "− " : ""}
                        {brl(Number(a.valor))}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
      <Cabecalho titulo="Metas e investimentos" session={session}>
        <Button
          onClick={() => setEditando("nova")}
          icon={<Plus size={18} />}
          className="!w-auto"
        >
          Nova meta
        </Button>
      </Cabecalho>

      <p className="-mt-4 max-w-3xl text-sm text-muda">
        As metas da casa. Cada pessoa aporta do próprio espaço pessoal: em
        Metas e investimentos, no &ldquo;Novo aporte&rdquo;, escolha a meta da
        Família. Aqui conta só o valor aportado; o dinheiro e o rendimento
        ficam na aplicação de cada um.
      </p>

      {erro && (
        <p className="rounded-lg bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}

      {metas === null ? (
        !erro && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Esqueleto className="block h-48 w-full rounded-2xl" />
            <Esqueleto className="block h-48 w-full rounded-2xl" />
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {metas.map(cardMeta)}
          <button
            type="button"
            onClick={() => setEditando("nova")}
            className="flex min-h-40 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-borda p-5 text-sm text-muda transition hover:border-ardosia hover:text-ardosia"
          >
            <Plus size={20} />
            {metas.length ? "Nova meta" : "Criar a primeira meta da casa"}
          </button>
        </div>
      )}

      {dados && (
        <MetasEncerradas
          metas={dados.metas}
          onReativar={reativar}
          motivoDeBloqueio={(m) =>
            m.tipo === "reserva"
              ? "A Família não tem reserva de emergência."
              : null
          }
        />
      )}

      <ModalMeta
        aberto={editando !== null}
        onFechar={fechar}
        onSalvo={recarregar}
        meta={editando && editando !== "nova" ? editando : undefined}
        semReserva
      />
    </div>
  );
}
