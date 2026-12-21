import { useCallback, useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { adiantarPagina } from "../pages/carregadores";
import BarraDeAbas from "./BarraDeAbas";
import SeletorEspaco from "./SeletorEspaco";
import RelatarProblema from "./RelatarProblema";
import { Capim } from "./Gravuras";
import {
  House,
  Wallet,
  Settings,
  X,
  DiagramSankey,
  HandCoins,
  Landmark,
  CircleHelp,
  MessageSquareWarning,
} from "lucide-react";

// pagina: nome em pages/carregadores.js, para adiantar o download
// Os quatro primeiros também ficam na barra de abas do celular (BarraDeAbas)
const menuPrincipal = [
  { to: "inicio", pagina: "dashboard", label: "Início", icon: House },
  {
    to: "transações",
    pagina: "transactions",
    label: "Transações",
    icon: DiagramSankey,
  },
  { to: "carteira", pagina: "wallet", label: "Carteira", icon: Wallet },
  { to: "orçamento", pagina: "budget", label: "Orçamento", icon: HandCoins },
  {
    to: "investimentos",
    pagina: "investments",
    label: "Metas e investimentos",
    icon: Landmark,
  },
];
const abasDoCelular = menuPrincipal.slice(0, 4);

// Ajuda saiu do menu (não há página ainda); no lugar dela, "Ver tutorial"
// abre o tutorial da página aberta
const menuOutros = [
  {
    to: "configuracoes",
    pagina: "settings",
    label: "Configurações",
    icon: Settings,
  },
];

function Item({ to, pagina, label, icon: Icon, onNavegar }) {
  // Mouse (ou dedo) sobre o link, ou foco pelo teclado: começa a baixar a
  // página, para a troca parecer imediata no clique
  const adiantar = () => adiantarPagina(pagina);
  return (
    <NavLink
      to={to}
      onClick={onNavegar}
      onPointerEnter={adiantar}
      onFocus={adiantar}
      // Ativo como na gravura (dez/2026): o papel mais escuro e um traço
      // marrom à esquerda
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-[0.5625rem] text-[0.9375rem] transition
        ${
          isActive
            ? "bg-superficie font-semibold text-ardosia shadow-[inset_3px_0_0_rgb(var(--cor-ardosia))]"
            : "text-grafite hover:bg-superficie hover:text-ardosia"
        }`
      }
    >
      <Icon size={18} />
      {label}
    </NavLink>
  );
}

// tour: marca usada pelo tutorial para destacar a seção
function Secao({ rotulo, itens, onNavegar, tour, children }) {
  return (
    <nav aria-label={rotulo} data-tour={tour} className="flex flex-col gap-1">
      {itens.map((item) => (
        <Item key={item.to} {...item} onNavegar={onNavegar} />
      ))}
      {children}
    </nav>
  );
}

export default function Sidebar({ espacos }) {
  const [aberto, setAberto] = useState(false);
  const [relatando, setRelatando] = useState(false);
  const onFechar = useCallback(() => setAberto(false), []);
  const { pathname } = useLocation();

  const [paginaAnterior, setPaginaAnterior] = useState(pathname);
  if (pathname !== paginaAnterior) {
    setPaginaAnterior(pathname);
    setAberto(false);
  }

  useEffect(() => {
    if (!aberto) return;
    const esc = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, onFechar]);

  return (
    <>
      {/* No celular: as abas ficam embaixo, e "Mais" abre esta barra */}
      <BarraDeAbas
        itens={abasDoCelular}
        menuAberto={aberto}
        onMais={() => setAberto(true)}
      />

      <div
        aria-hidden="true"
        onClick={onFechar}
        className={`fixed inset-0 z-40 bg-grafite/40 transition-opacity lg:hidden
          ${aberto ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />

      <aside
        id="menu-lateral"
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 shrink-0 flex-col border-r border-borda/55 bg-cartao px-4 py-6 shadow-md lg:shadow-none
          transition-transform duration-200
          ${aberto ? "translate-x-0" : "-translate-x-full"}
          lg:sticky lg:top-0 lg:w-56 lg:translate-x-0 xl:w-64`}
      >
        <div className="mb-6 flex items-center justify-between gap-2 px-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-[1.875rem] items-center justify-center rounded-full bg-ardosia text-sm font-semibold text-cartao">
              A
            </span>
            <span className="font-titulo text-[1.2rem] font-medium text-ardosia">
              A Par
            </span>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar menu"
            className="rounded-full p-1.5 text-muda transition hover:bg-nevoa lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {espacos && <SeletorEspaco espacos={espacos} />}
          <Secao
            rotulo="Abas"
            itens={menuPrincipal}
            onNavegar={onFechar}
            tour="menu"
          />
          <div className="mx-2.5 my-3 border-t border-borda/45" />
          <Secao rotulo="Conta e ajuda" itens={menuOutros} onNavegar={onFechar}>
            {/* Abre o tutorial da página aberta (TutorialDaPagina.jsx) */}
            <button
              type="button"
              onClick={() => {
                onFechar();
                window.dispatchEvent(new Event("ver-tutorial"));
              }}
              className="flex items-center gap-3 rounded-lg px-3 py-[0.5625rem] text-left text-[0.9375rem] text-grafite transition hover:bg-superficie hover:text-ardosia"
            >
              <CircleHelp size={18} />
              Ver tutorial
            </button>
            {/* E-mail com a página e o último erro (RelatarProblema.jsx) */}
            <button
              type="button"
              onClick={() => {
                onFechar();
                setRelatando(true);
              }}
              className="flex items-center gap-3 rounded-lg px-3 py-[0.5625rem] text-left text-[0.9375rem] text-grafite transition hover:bg-superficie hover:text-ardosia"
            >
              <MessageSquareWarning size={18} />
              Relatar um problema
            </button>
          </Secao>
        </div>

        {/* Capim em gravura (dez/2026): só no computador, e some quando a
            tela é baixa, para não apertar o menu */}
        <Capim className="pointer-events-none mb-2 hidden h-36 w-36 shrink-0 text-ardosia/80 lg:block [@media(max-height:820px)]:lg:hidden" />
        {/* Sair fica no menu da conta (círculo com a inicial, MenuUsuario) */}
        <div className="shrink-0">
          {/* Numa linha só: cabe na largura da barra com letra 11px */}
          <p className="flex gap-x-1.5 whitespace-nowrap px-1 text-[0.6875rem] text-muda">
            <span>© A Par 2026</span>
            <span aria-hidden="true">·</span>
            <NavLink
              to="/privacidade"
              onClick={onFechar}
              className="hover:text-ardosia hover:underline"
            >
              Privacidade
            </NavLink>
            <span aria-hidden="true">·</span>
            <NavLink
              to="/termos"
              onClick={onFechar}
              className="hover:text-ardosia hover:underline"
            >
              Termos
            </NavLink>
          </p>
        </div>
      </aside>

      {/* Fora da barra: no celular ela é movida com transform, e a janela
          ficaria presa dentro dela */}
      {relatando && <RelatarProblema onFechar={() => setRelatando(false)} />}
    </>
  );
}
