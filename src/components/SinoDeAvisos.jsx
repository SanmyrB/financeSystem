import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, RotateCcw } from "lucide-react";
import useMoeda from "../hooks/useMoeda";
import { buscarAvisos, marcarAvisosLidos } from "../services/avisos";
import { restaurarCompra, restaurarDaLixeira } from "../services/searchData";
import {
  detalheDaDivisao,
  detalheDaExclusao,
  frase,
  mudancas,
  naoLidos,
  quando,
  textoDoNumero,
} from "../utils/sino";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

// Um aviso: a frase, o que mudou (ou o texto da mensagem) e de onde veio
function Item({ aviso, novo, brl, restaurando, onRestaurar, onResponder }) {
  const lista = aviso.tipo === "editou" ? mudancas(aviso, brl) : [];
  return (
    <li
      className={`flex flex-col gap-1 rounded-lg px-3 py-3 ${novo ? "bg-celeste/15" : ""}`}
    >
      <p className="text-sm font-semibold text-grafite">
        {novo && <span className="sr-only">Novo: </span>}
        {frase(aviso)}
      </p>
      {aviso.tipo === "mensagem" && (
        // Só texto: um link na mensagem não fica clicável
        <p className="whitespace-pre-line break-words text-sm text-grafite">
          {aviso.texto}
        </p>
      )}
      {aviso.tipo === "excluiu" && (
        <p className="text-sm text-muda">{detalheDaExclusao(aviso, brl)}</p>
      )}
      {aviso.tipo === "divisao" && (
        <p className="text-sm text-muda">{detalheDaDivisao(aviso)}</p>
      )}
      {lista.length > 0 && (
        <ul className="text-sm text-muda">
          {lista.map((m) => (
            <li key={m.campo}>
              {m.campo}: {m.antes} → {m.depois}
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muda">
          {aviso.tipo === "mensagem" ? "A Par" : aviso.espaco},{" "}
          {quando(aviso.criado_em)}
        </p>
        {/* Aceitar ou recusar fica em Configurações › Família */}
        {aviso.tipo === "divisao" && (
          <button
            type="button"
            onClick={onResponder}
            className="shrink-0 rounded-lg border border-borda px-2.5 py-1 text-xs font-semibold text-grafite transition hover:bg-nevoa focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60"
          >
            Ver a proposta
          </button>
        )}
        {aviso.pode_restaurar && (
          <button
            type="button"
            onClick={() => onRestaurar(aviso)}
            disabled={restaurando !== null}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-borda px-2.5 py-1 text-xs font-semibold text-grafite transition hover:bg-nevoa focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw size={12} aria-hidden />
            {restaurando === aviso.id ? "Restaurando…" : "Restaurar"}
          </button>
        )}
      </div>
    </li>
  );
}

// O sino do cabeçalho (ao lado do olho): avisos da Família e mensagens do
// A Par. Lê ao abrir a página, ao voltar para a aba e ao abrir o painel;
// abrir o painel marca tudo como lido (o que era novo fica destacado até
// fechar).
export default function SinoDeAvisos() {
  const { brl } = useMoeda();
  const [lista, setLista] = useState(() => buscarAvisos.agora() ?? null);
  const [aberto, setAberto] = useState(false);
  const [novos, setNovos] = useState(() => new Set());
  const [erro, setErro] = useState("");
  const [restaurando, setRestaurando] = useState(null); // id do aviso
  const caixa = useRef(null);
  const navigate = useNavigate();

  // Proposta de divisão: responder em Configurações › Família
  const responder = () => {
    setAberto(false);
    navigate("/home/configuracoes");
  };

  const carregar = useCallback(async () => {
    try {
      const dados = await buscarAvisos();
      setLista(dados);
      return dados;
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err, "carregar os avisos"));
      return null;
    }
  }, []);

  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === "visible") carregar();
    };
    aoVoltar();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [carregar]);

  // Fecha ao clicar fora ou apertar Esc
  useEffect(() => {
    if (!aberto) return;
    const fora = (e) =>
      caixa.current && !caixa.current.contains(e.target) && setAberto(false);
    const esc = (e) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      window.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  async function abrir() {
    if (aberto) {
      setAberto(false);
      return;
    }
    setErro("");
    setAberto(true);
    const dados = (await carregar()) ?? [];
    const ids = dados.filter((a) => !a.lido).map((a) => a.id);
    setNovos(new Set(ids));
    if (!ids.length) return;
    try {
      await marcarAvisosLidos(ids);
      setLista((l) =>
        l?.map((a) => (ids.includes(a.id) ? { ...a, lido: true } : a)),
      );
    } catch (err) {
      console.error(err);
    }
  }

  async function restaurar(aviso) {
    setRestaurando(aviso.id);
    setErro("");
    try {
      if (aviso.detalhes?.compra) await restaurarCompra(aviso.detalhes.compra);
      else await restaurarDaLixeira([aviso.lancamento_id]);
      avisar(aviso.detalhes?.compra ? "Compra restaurada" : "Lançamento restaurado");
      await carregar();
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err, "restaurar"));
    } finally {
      setRestaurando(null);
    }
  }

  const n = naoLidos(lista);

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={abrir}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-label={n ? `Avisos: ${n} ${n === 1 ? "novo" : "novos"}` : "Avisos"}
        title="Avisos"
        className="relative flex size-11 shrink-0 items-center justify-center rounded-full text-muda transition hover:bg-cartao hover:text-ardosia focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste"
      >
        <Bell size={20} aria-hidden />
        {n > 0 && (
          <span
            aria-hidden
            className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-erro px-1 text-[11px] font-bold leading-none text-cartao"
          >
            {textoDoNumero(n)}
          </span>
        )}
      </button>

      {aberto && (
        <div
          role="dialog"
          aria-label="Avisos"
          className="absolute right-0 top-full z-40 mt-3 w-[23rem] max-w-[calc(100vw-2rem)] rounded-2xl bg-cartao p-2 shadow-xl ring-1 ring-borda/60"
        >
          <div className="flex items-baseline justify-between px-3 py-2">
            <p className="font-semibold text-grafite">Avisos</p>
            <p className="text-xs text-muda">Últimos 30 dias</p>
          </div>
          {erro && (
            <p role="alert" className="mx-1 mb-2 rounded-xl bg-erro-fundo px-3 py-2 text-sm text-erro">
              {erro}
            </p>
          )}
          {lista === null ? (
            !erro && <p className="px-3 py-6 text-center text-sm text-muda">Carregando…</p>
          ) : lista.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muda">
              Nenhum aviso. Aqui aparecem as mensagens do A Par e, na Família,
              quando outra pessoa exclui ou edita um lançamento seu ou propõe
              uma divisão dos gastos da casa.
            </p>
          ) : (
            <ul className="flex max-h-[70vh] flex-col gap-1 overflow-y-auto">
              {lista.map((a) => (
                <Item
                  key={a.id}
                  aviso={a}
                  novo={novos.has(a.id)}
                  brl={brl}
                  restaurando={restaurando}
                  onRestaurar={restaurar}
                  onResponder={responder}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
