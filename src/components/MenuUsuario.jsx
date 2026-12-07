import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, User, Users } from "lucide-react";
import { supabase } from "../services/connectionLogin";
import EscolhaTema from "./EscolhaTema";
import ModalPerfil from "./ModalPerfil";

function Item({ icone: Icone, children, ...props }) {
  return (
    <button
      type="button"
      role="menuitem"
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-grafite transition hover:bg-nevoa hover:text-ardosia focus-visible:bg-nevoa focus-visible:outline-none"
      {...props}
    >
      <Icone size={18} className="shrink-0 text-muda" aria-hidden />
      {children}
    </button>
  );
}

const Divisor = () => <div className="my-1 border-t border-borda/50" />;

// O círculo com a inicial (canto direito de todas as páginas) abre este
// menu: perfil, Família, tema e sair
export default function MenuUsuario({ session }) {
  const [aberto, setAberto] = useState(false);
  const [perfil, setPerfil] = useState(false);
  const caixa = useRef(null);
  const navigate = useNavigate();
  const nome = session?.user?.user_metadata?.Complete_Name || "Usuário";
  const email = session?.user?.email ?? "";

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
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-cartao font-semibold uppercase text-ardosia ring-4 ring-ardosia transition hover:bg-celeste/25 focus-visible:outline-none focus-visible:ring-celeste"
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
    </div>
  );
}
