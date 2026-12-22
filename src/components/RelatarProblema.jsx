import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";
import Janela from "./Janela";
import useCopiar from "../hooks/useCopiar";
import { SUPORTE, detalhesDoRelato, linkDoEmail } from "../utils/suporte";
import { ultimoErroRegistrado } from "../services/registroDeErros";

// "Relatar um problema" (menu lateral e tela de erro). O botão abre o
// e-mail da pessoa já com a página, a data, a versão e o número do último
// erro registrado (utils/suporte.js). Quem usa e-mail no navegador (Gmail,
// Outlook na web) não tem nada que abra o link: por isso dá para copiar o
// endereço e os detalhes. Nada sai sem a pessoa mandar o e-mail.
// Montada só quando abre: a data e o último erro são os desse momento.
// Usa window.location (e não o roteador) para funcionar também na tela de
// erro de fora (components/LimiteDeErro.jsx em main.jsx).
export default function RelatarProblema({ onFechar }) {
  const [relato] = useState(() => {
    const pathname = window.location.pathname;
    const detalhes = detalhesDoRelato({
      pathname,
      agora: new Date(),
      userAgent: navigator.userAgent,
      ultimoErro: ultimoErroRegistrado(),
    });
    return { detalhes, link: linkDoEmail({ pathname, detalhes }) };
  });
  // O que foi copiado por último: "email" | "detalhes" | "falhou". Aqui o
  // "Copiado" fica até a próxima cópia (diz qual dos dois botões copiou),
  // por isso o copiado do hook (que some em 2 s) não é usado.
  const [copiado, setCopiado] = useState(null);
  const { copiar: copiarTexto } = useCopiar();

  function copiar(qual, texto) {
    copiarTexto(texto).then(
      () => setCopiado(qual),
      () => setCopiado("falhou"),
    );
  }

  return (
    <Janela aberto titulo="Relatar um problema" onFechar={onFechar}>
      <div className="flex flex-col gap-5 text-sm text-grafite">
        <p>
          Encontrou um erro ou algo confuso? Conte por e-mail o que aconteceu.
          Respondemos em até {SUPORTE.prazo}.
        </p>

        <div className="flex flex-col gap-2">
          <a
            href={relato.link}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ardosia px-4 py-2.5 font-semibold text-cartao transition hover:bg-ardosia-forte focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60"
          >
            <Mail size={18} aria-hidden />
            Escrever o e-mail
          </a>
          <p className="text-xs text-muda">
            O botão não abriu o seu e-mail? Copie o endereço e os detalhes
            abaixo e cole numa mensagem nova.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-borda px-3 py-2">
          <span className="min-w-0 truncate font-medium text-ardosia">
            {SUPORTE.email}
          </span>
          <BotaoCopiar
            copiado={copiado === "email"}
            onClick={() => copiar("email", SUPORTE.email)}
            rotulo="Copiar e-mail"
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">Detalhes que vão no e-mail</span>
            <BotaoCopiar
              copiado={copiado === "detalhes"}
              onClick={() => copiar("detalhes", relato.detalhes)}
              rotulo="Copiar detalhes"
            />
          </div>
          <pre className="select-all whitespace-pre-wrap break-words rounded-lg bg-nevoa px-3 py-2 font-mono text-xs leading-relaxed text-grafite">
            {relato.detalhes}
          </pre>
        </div>

        {copiado === "falhou" && (
          <p role="alert" className="text-erro">
            Não deu para copiar: selecione o texto e use Ctrl+C.
          </p>
        )}

        <p className="text-xs text-muda">
          Não mande senha, código do app autenticador nem dados de cartão.
        </p>
      </div>
    </Janela>
  );
}

function BotaoCopiar({ copiado, onClick, rotulo }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-latte px-3 py-1.5 text-xs font-semibold text-grafite transition hover:bg-latte-forte focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60"
    >
      {copiado ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
      {copiado ? "Copiado" : rotulo}
    </button>
  );
}
