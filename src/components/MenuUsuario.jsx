import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Megaphone, User, Users } from "lucide-react";
import EscolhaTema from "./EscolhaTema";
import ModalPerfil from "./ModalPerfil";
import JanelaMensagens from "./JanelaMensagens";
import usePopover from "../hooks/usePopover";
import { souAdministrador } from "../services/avisos";
import { sair } from "../services/perfil";
import { ROTAS } from "../utils/rotas";
import { nomeDaSessao } from "../utils/texto";

function Item({ icone: Icone, children, ...props }) {
  return (
    <button
      type="button"
      role="menuitem"
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-grafite transition hover:bg-nevoa hover:text-ardosia focus-visible:bg-nevoa focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-celeste"
      {...props}
    >
      <Icone size={18} className="shrink-0 text-muda" aria-hidden />
      {children}
    </button>
  );
}

const Divisor = () => <div className="my-1 border-t border-borda/50" />;

// O círculo com a inicial (canto direito de todas as páginas) abre este
// menu: perfil, Família, tema e Sair (desde a gravura, dez/2026, o Sair
// saiu da barra lateral). Para o administrador, também "Mensagens do A Par".
export default function MenuUsuario({ session }) {
  const { aberto, setAberto, caixa } = usePopover();
  const [perfil, setPerfil] = useState(false);
  const [mensagens, setMensagens] = useState(false);
  const [admin, setAdmin] = useState(() => souAdministrador.agora() === true);
  const navigate = useNavigate();
  const nome = nomeDaSessao(session) || "Usuário";
  const email = session?.user?.email ?? "";

  // A permissão de verdade fica no banco; aqui só decide se mostra o item
  useEffect(() => {
    let ativo = true;
    // Sem resposta, o item só não aparece
    souAdministrador().then(
      (sim) => ativo && setAdmin(sim),
      (err) => console.error(err),
    );
    return () => {
      ativo = false;
    };
  }, []);

  const irPara = (rota) => {
    setAberto(false);
    navigate(rota);
  };

  // A guarda das rotas (App.jsx) leva para a entrada quando a sessão acaba
  function sairDaConta() {
    setAberto(false);
    sair();
  }

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-label="Menu da sua conta"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ardosia font-semibold uppercase text-cartao transition hover:bg-ardosia-forte focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste"
      >
        {nome[0]}
      </button>

      {aberto && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-3 w-72 rounded-2xl bg-cartao p-2 shadow-xl ring-1 ring-borda/60"
        >
          <div className="px-3 py-2">
            <p className="truncate font-semibold text-grafite">{nome}</p>
            <p className="truncate text-xs text-muda">{email}</p>
          </div>
          <Divisor />
          <Item icone={User} onClick={() => {
            setAberto(false);
            setPerfil(true);
          }}>
            Meu perfil
          </Item>
          <Item icone={Users} onClick={() => irPara(ROTAS.configuracoes)}>
            Família
          </Item>
          {admin && (
            <Item icone={Megaphone} onClick={() => {
              setAberto(false);
              setMensagens(true);
            }}>
              Mensagens do A Par
            </Item>
          )}
          <Divisor />
          <div className="px-3 py-2">
            <p className="mb-2 text-xs text-muda">Tema</p>
            <EscolhaTema />
          </div>
          <Divisor />
          <Item icone={LogOut} onClick={sairDaConta}>
            Sair
          </Item>
        </div>
      )}

      <ModalPerfil aberto={perfil} onFechar={() => setPerfil(false)} />
      {admin && (
        <JanelaMensagens aberto={mensagens} onFechar={() => setMensagens(false)} />
      )}
    </div>
  );
}
