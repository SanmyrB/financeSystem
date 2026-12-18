import { useEffect, useState } from "react";
import { Send, Trash2 } from "lucide-react";
import Janela from "./Janela";
import Button from "./button";
import {
  apagarMensagem,
  buscarMensagensEnviadas,
  enviarMensagem,
} from "../services/avisos";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

const TITULO_MAX = 80;
const TEXTO_MAX = 1000;

const CAMPO =
  "w-full rounded-lg border border-borda bg-superficie px-3.5 text-sm text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60";

const diaMes = (iso) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

function Contador({ atual, maximo }) {
  return (
    <span className={`text-xs ${atual > maximo ? "text-erro" : "text-muda"}`}>
      {atual}/{maximo}
    </span>
  );
}

// Escrever e enviar
function Formulario({ onEnviada }) {
  const [para, setPara] = useState("todos"); // "todos" | "uma"
  const [email, setEmail] = useState("");
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const t = titulo.trim();
  const x = texto.trim();
  const e = email.trim();

  function conferir(ev) {
    ev.preventDefault();
    setErro("");
    if (!t || t.length > TITULO_MAX)
      return setErro(`Escreva um título de até ${TITULO_MAX} letras.`);
    if (!x || x.length > TEXTO_MAX)
      return setErro(`Escreva um texto de até ${TEXTO_MAX} letras.`);
    if (para === "uma" && !/^\S+@\S+\.\S+$/.test(e))
      return setErro("Escreva o e-mail da conta da pessoa.");
    setConfirmando(true);
  }

  async function enviar() {
    setEnviando(true);
    setErro("");
    try {
      const n = await enviarMensagem({
        titulo: t,
        texto: x,
        para: para === "uma" ? e : null,
      });
      avisar(`Mensagem enviada para ${n} ${n === 1 ? "pessoa" : "pessoas"}`);
      setTitulo("");
      setTexto("");
      setEmail("");
      setConfirmando(false);
      onEnviada();
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err, "enviar a mensagem"));
      setConfirmando(false);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={conferir} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold text-grafite">Para</legend>
        <div className="flex gap-1 self-start rounded-xl bg-superficie p-1">
          {[
            ["todos", "Todas as contas"],
            ["uma", "Uma pessoa"],
          ].map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              aria-pressed={para === valor}
              onClick={() => {
                setPara(valor);
                setConfirmando(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                para === valor ? "bg-cartao text-ardosia shadow-sm" : "text-muda hover:text-grafite"
              }`}
            >
              {rotulo}
            </button>
          ))}
        </div>
        {para === "uma" && (
          <input
            type="email"
            value={email}
            onChange={(ev) => {
              setEmail(ev.target.value);
              setConfirmando(false);
            }}
            placeholder="E-mail da conta da pessoa"
            aria-label="E-mail da conta da pessoa"
            className={`${CAMPO} h-11`}
          />
        )}
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="flex items-baseline justify-between text-sm font-semibold text-grafite">
          Título <Contador atual={t.length} maximo={TITULO_MAX} />
        </span>
        <input
          value={titulo}
          onChange={(ev) => {
            setTitulo(ev.target.value);
            setConfirmando(false);
          }}
          maxLength={TITULO_MAX + 20}
          className={`${CAMPO} h-11`}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="flex items-baseline justify-between text-sm font-semibold text-grafite">
          Texto <Contador atual={x.length} maximo={TEXTO_MAX} />
        </span>
        <textarea
          value={texto}
          onChange={(ev) => {
            setTexto(ev.target.value);
            setConfirmando(false);
          }}
          rows={5}
          className={`${CAMPO} resize-y py-2.5`}
        />
      </label>

      <p className="text-sm text-muda">
        A mensagem aparece no sino de cada pessoa, assinada &quot;A Par&quot;,
        e fica 30 dias. É só texto: links não ficam clicáveis. Nunca peça
        senha ou código por mensagem.
      </p>

      {erro && (
        <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}

      {confirmando ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-superficie px-3 py-2 text-sm">
          <span className="mr-2 font-medium text-grafite">
            {para === "todos" ? "Enviar para todas as contas?" : `Enviar para ${e}?`}
          </span>
          <button
            type="button"
            onClick={enviar}
            disabled={enviando}
            className="rounded-md bg-ardosia px-3 py-1 font-semibold text-cartao hover:bg-ardosia-forte disabled:opacity-50"
          >
            {enviando ? "Enviando…" : "Enviar"}
          </button>
          <button
            type="button"
            onClick={() => setConfirmando(false)}
            className="rounded-md px-3 py-1 font-semibold text-grafite hover:bg-cartao/60"
          >
            Voltar
          </button>
        </div>
      ) : (
        <Button type="submit" icon={<Send size={16} />} className="!w-auto self-start">
          Enviar mensagem
        </Button>
      )}
    </form>
  );
}

// As enviadas nos últimos 30 dias, com quantas pessoas leram
function Enviadas({ versao, onMudou }) {
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState("");
  const [apagando, setApagando] = useState(null); // id em confirmação

  useEffect(() => {
    let ativo = true;
    buscarMensagensEnviadas().then(
      (dados) => ativo && setLista(dados),
      (err) => {
        console.error(err);
        if (ativo) setErro(mensagemDoErro(err, "carregar as mensagens enviadas"));
      },
    );
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function apagar(id) {
    setErro("");
    try {
      await apagarMensagem(id);
      avisar("Mensagem apagada");
      setApagando(null);
      onMudou();
    } catch (err) {
      console.error(err);
      setErro(mensagemDoErro(err, "apagar a mensagem"));
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold text-grafite">Enviadas nos últimos 30 dias</h3>
      {erro && (
        <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}
      {lista === null ? (
        !erro && <p className="text-sm text-muda">Carregando…</p>
      ) : lista.length === 0 ? (
        <p className="text-sm text-muda">Nenhuma mensagem enviada.</p>
      ) : (
        <ul className="divide-y divide-borda">
          {lista.map((m) => (
            <li key={m.id} className="flex items-start gap-4 py-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="truncate font-semibold text-grafite">{m.titulo}</p>
                <p className="line-clamp-2 whitespace-pre-line text-sm text-muda">{m.texto}</p>
                <p className="text-xs text-muda">
                  {diaMes(m.criado_em)}, para {m.para === "Todos" ? "todas as contas" : m.para}.
                  Lida por {m.lidas} de {m.enviadas}.
                </p>
              </div>
              {apagando === m.id ? (
                <span className="flex shrink-0 items-center gap-2 rounded-lg bg-erro-fundo px-3 py-1.5 text-xs text-erro">
                  Apagar para todos?
                  <button type="button" onClick={() => setApagando(null)} className="font-medium text-grafite">
                    Não
                  </button>
                  <button type="button" onClick={() => apagar(m.id)} className="font-semibold">
                    Apagar
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setApagando(m.id)}
                  aria-label={`Apagar a mensagem ${m.titulo}`}
                  className="shrink-0 rounded p-1.5 text-muda transition hover:bg-erro-fundo hover:text-erro"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Conteudo() {
  const [versao, setVersao] = useState(0);
  const mudou = () => setVersao((v) => v + 1);
  return (
    <div className="flex flex-col gap-8">
      <Formulario onEnviada={mudou} />
      <Enviadas versao={versao} onMudou={mudou} />
    </div>
  );
}

// Tela do administrador (aberta pelo menu da conta, só para quem o banco
// diz que é administrador). Cada função do banco confere de novo.
export default function JanelaMensagens({ aberto, onFechar }) {
  return (
    <Janela aberto={aberto} titulo="Mensagens do A Par" onFechar={onFechar} largura="max-w-2xl">
      <Conteudo />
    </Janela>
  );
}
