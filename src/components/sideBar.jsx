import { useCallback, useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { CircleHelp, MessageSquareWarning, X } from "lucide-react";
import { adiantarPagina } from "../pages/carregadores";
import { EVENTOS, avisarEvento } from "../utils/eventos";
import { ROTAS } from "../utils/rotas";
import BarraDeAbas from "./BarraDeAbas";
import SeletorEspaco from "./SeletorEspaco";
import RelatarProblema from "./RelatarProblema";
import QuemFaz from "./QuemFaz";
import Marca from "./Marca";
import { Capim } from "./Gravuras";
import { ABAS, CONTA_E_AJUDA } from "./menu";

function Item({ rota, pagina, rotulo, icone: Icone, onNavegar }) {
  // Mouse (ou dedo) sobre o link, ou foco pelo teclado: começa a baixar a
  // página, para a troca parecer imediata no clique
  const adiantar = () => adiantarPagina(pagina);
  return (
    <NavLink
      to={rota}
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
      <Icone size={18} />
      {rotulo}
    </NavLink>
  );
}

// tour: marca usada pelo tutorial para destacar a seção
function Secao({ rotulo, itens, onNavegar, tour, children }) {
  return (
    <nav aria-label={rotulo} data-tour={tour} className="flex flex-col gap-1">
      {itens.map((item) => (
        <Item key={item.rota} {...item} onNavegar={onNavegar} />
      ))}
      {children}
    </nav>
  );
}

export default function Sidebar({ espacos }) {
  const [aberto, setAberto] = useState(false);
  const [relatando, setRelatando] = useState(false);
  const [vendoQuemFaz, setVendoQuemFaz] = useState(false);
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
      <BarraDeAbas menuAberto={aberto} onMais={() => setAberto(true)} />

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
          <Marca onde="barra" />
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
            itens={ABAS}
            onNavegar={onFechar}
            tour="menu"
          />
          <div className="mx-2.5 my-3 border-t border-borda/45" />
          <Secao
            rotulo="Conta e ajuda"
            itens={CONTA_E_AJUDA}
            onNavegar={onFechar}
          >
            {/* Abre o tutorial da página aberta (TutorialDaPagina.jsx) */}
            <button
              type="button"
              onClick={() => {
                onFechar();
                avisarEvento(EVENTOS.verTutorial);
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
        {/* Em duas linhas desde o "Quem faz" (prévia 22): com ele, não cabe
            numa linha só na largura da barra com letra 11px */}
        <div className="shrink-0 px-1 text-[0.6875rem] leading-relaxed text-muda">
          <p>© A Par 2026</p>
          <p className="flex gap-x-1.5 whitespace-nowrap">
            <NavLink
              to={ROTAS.privacidade}
              onClick={onFechar}
              className="hover:text-ardosia hover:underline"
            >
              Privacidade
            </NavLink>
            <span aria-hidden="true">·</span>
            <NavLink
              to={ROTAS.termos}
              onClick={onFechar}
              className="hover:text-ardosia hover:underline"
            >
              Termos
            </NavLink>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                onFechar();
                setVendoQuemFaz(true);
              }}
              className="font-semibold text-grafite hover:text-ardosia hover:underline"
            >
              Quem faz
            </button>
          </p>
        </div>
      </aside>

      {/* Fora da barra: no celular ela é movida com transform, e a janela
          ficaria presa dentro dela */}
      {relatando && <RelatarProblema onFechar={() => setRelatando(false)} />}
      <QuemFaz aberto={vendoQuemFaz} onFechar={() => setVendoQuemFaz(false)} />
    </>
  );
}
