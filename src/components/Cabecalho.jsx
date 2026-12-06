import { useCallback, useState } from "react";
import { Plus } from "lucide-react";
import Button from "./button";

export default function Cabecalho({
  titulo,
  subtitulo,
  session,
  rotuloAcao,
  Modal,
  onSalvo,
  children,
}) {
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  const nome = session?.user?.user_metadata?.Complete_Name || "Usuário";
  const temAcao = Modal && rotuloAcao;

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ardosia">{titulo}</h1>
          <p className="text-sm text-gray-400">
            {subtitulo ?? `Olá, ${nome}. Bem-vindo de volta.`}
          </p>
        </div>

        <div className="flex items-center gap-4 lg:gap-7">
          {children}
          {temAcao && (
            <Button
              onClick={() => setAberto(true)}
              icon={<Plus size={18} />}
              className="!w-auto hidden sm:inline-flex"
            >
              {rotuloAcao}
            </Button>
          )}
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white font-semibold uppercase text-ardosia ring-4 ring-ardosia">
            {nome[0]}
          </div>
        </div>
      </header>

      {temAcao && (
        <>
          {/* No celular o botão vira um "+" redondo no canto */}
          <button
            type="button"
            onClick={() => setAberto(true)}
            aria-label={rotuloAcao}
            className="fixed bottom-6 right-6 z-30 flex size-14 items-center justify-center rounded-full bg-ardosia text-white shadow-lg sm:hidden"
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
