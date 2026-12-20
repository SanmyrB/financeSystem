import { useCallback, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus } from "lucide-react";
import Button from "./button";
import BotaoOlho from "./BotaoOlho";
import SinoDeAvisos from "./SinoDeAvisos";
import MenuUsuario from "./MenuUsuario";

// "Ana Maria Souza" -> "Ana"
const primeiroNome = (session) =>
  String(session?.user?.user_metadata?.Complete_Name ?? "")
    .trim()
    .split(/\s+/)[0];

// saudacao: "Olá, Ana." no lugar do subtítulo (página Início)
// semValores: página sem dinheiro na tela, sem o olho de ocultar valores
export default function Cabecalho({
  titulo,
  subtitulo,
  saudacao = false,
  semValores = false,
  session,
  rotuloAcao,
  Modal,
  onSalvo,
  children,
}) {
  const [aberto, setAberto] = useState(false);
  // O sino fica só no espaço pessoal: os avisos são da pessoa, inclusive os
  // da Família (proposta de divisão, categoria dividida com você), e
  // aparecem quando ela volta para "Eu" (pages/home.jsx passa os espaços)
  const naFamilia = !!useOutletContext()?.naFamilia;
  const fechar = useCallback(() => setAberto(false), []);
  const temAcao = Modal && rotuloAcao;
  const nome = primeiroNome(session);
  const texto = saudacao ? (nome ? `Olá, ${nome}.` : "Olá!") : subtitulo;

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ardosia">{titulo}</h1>
          {texto && <p className="text-sm text-muda">{texto}</p>}
        </div>

        <div className="flex items-center gap-4 lg:gap-7">
          {children}
          {temAcao && (
            <Button
              onClick={() => setAberto(true)}
              icon={<Plus size={18} />}
              className="!w-auto hidden sm:inline-flex"
              data-tour="acao"
            >
              {rotuloAcao}
            </Button>
          )}
          <div className="flex items-center gap-2">
            {!naFamilia && <SinoDeAvisos />}
            {!semValores && <BotaoOlho />}
            <MenuUsuario session={session} />
          </div>
        </div>
      </header>

      {temAcao && (
        <>
          {/* No celular o botão vira um "+" redondo no canto, logo acima
              da barra de abas (components/BarraDeAbas.jsx) */}
          <button
            type="button"
            onClick={() => setAberto(true)}
            aria-label={rotuloAcao}
            data-tour="acao"
            className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 flex size-14 items-center justify-center rounded-full bg-ardosia text-cartao shadow-lg sm:hidden"
          >
            <Plus size={24} />
          </button>

          <Modal
            session={session}
            aberto={aberto}
            onFechar={fechar}
            onSalvo={onSalvo}
          />
        </>
      )}
    </>
  );
}
