import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Megaphone, User, Users } from "lucide-react";
import EscolhaTema from "./EscolhaTema";
import ModalPerfil from "./ModalPerfil";
import JanelaMensagens from "./JanelaMensagens";
import { souAdministrador } from "../services/avisos";
import { supabase } from "../services/connectionLogin";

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
  const [aberto, setAberto] = useState(false);
  const [perfil, setPerfil] = useState(false);
  const [mensagens, setMensagens] = useState(false);
  const [admin, setAdmin] = useState(() => souAdministrador.agora() === true);
  const caixa = useRef(null);
  const navigate = useNavigate();
  const nome = session?.user?.user_metadata?.Complete_Name || "Usuário";
  const email = session?.user?.email ?? "";

  // A permissão de verdade fica no banco; aqui só decide se mostra o item
  useEffect(() => {
    let ativo = true;
    souAdministrador().then(
      (sim) => ativo && setAdmin(sim),
      () => {},
    );
    return () => {
      ativo = false;
    };
  }, []);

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

  const irPara = (rota) => {
    setAberto(false);
    navigate(rota);
  };

  async function sair() {
    setAberto(false);
    await supabase.auth.signOut();
    navigate("/");
  }

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-label="Menu da sua conta"
        data-tour="conta"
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
          <Item icone={Users} onClick={() => irPara("/home/configuracoes")}>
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
            <EscolhaTema compacto />
          </div>
          <Divisor />
          <Item icone={LogOut} onClick={sair}>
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
