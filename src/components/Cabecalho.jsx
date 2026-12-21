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

// "Boa tarde" pela hora; "Segunda-feira, 21 de dezembro"
function saudacaoDeAgora(nome) {
  const agora = new Date();
  const h = agora.getHours();
  const oi = h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite";
  const dia = agora.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return {
    titulo: nome ? `${oi}, ${nome}` : oi,
    data: dia.charAt(0).toUpperCase() + dia.slice(1),
  };
}

// saudacao: no Início o título vira "Boa tarde, Ana" e o subtítulo, a data
// de hoje (gravura, dez/2026)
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
  // Calculada uma vez ao abrir a página
  const [oi] = useState(() => saudacaoDeAgora(primeiroNome(session)));
  const tituloNaTela = saudacao ? oi.titulo : titulo;
  const texto = saudacao ? oi.data : subtitulo;

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] font-medium leading-tight tracking-tight text-ardosia">
            {tituloNaTela}
          </h1>
          {texto && <p className="text-sm text-muda">{texto}</p>}
        </div>

        {/* Ordem da gravura: mês, olho, sino, ação principal e a conta */}
        <div className="flex items-center gap-3">
          {children}
          {!semValores && <BotaoOlho />}
          {!naFamilia && <SinoDeAvisos />}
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
          <MenuUsuario session={session} />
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
