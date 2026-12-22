import { NavLink, matchPath, useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { adiantarPagina } from "../pages/carregadores";
import { NA_BARRA, NO_MAIS, decodificar } from "./menu";

// Barra fixa embaixo, só no celular e no tablet (no computador fica a
// barra lateral). Mostra as abas do dia a dia (NA_BARRA, em menu.js); "Mais"
// abre o menu completo (components/sideBar.jsx), com as outras abas, o
// tutorial e Sair.
export default function BarraDeAbas({ menuAberto, onMais }) {
  // As abas que só estão no "Mais" acendem o "Mais"
  const caminho = decodificar(useLocation().pathname);
  const maisAtivo = NO_MAIS.some(({ rota }) => matchPath(rota, caminho));

  return (
    <nav
      aria-label="Abas"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-borda/60 bg-cartao pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NA_BARRA.map(({ rota, pagina, rotulo, icone }) => (
          <li key={rota}>
            <NavLink
              to={rota}
              onPointerEnter={() => adiantarPagina(pagina)}
              onFocus={() => adiantarPagina(pagina)}
              className={({ isActive }) => estilo(isActive)}
            >
              {({ isActive }) => (
                <Aba icone={icone} ativo={isActive} rotulo={rotulo} />
              )}
            </NavLink>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onMais}
            aria-expanded={menuAberto}
            aria-controls="menu-lateral"
            className={estilo(maisAtivo)}
          >
            <Aba icone={Menu} ativo={maisAtivo} rotulo="Mais" />
          </button>
        </li>
      </ul>
    </nav>
  );
}

const estilo = (ativo) =>
  `flex h-16 w-full flex-col items-center justify-center gap-1 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-celeste ${
    ativo ? "font-semibold text-ardosia" : "text-muda hover:text-ardosia"
  }`;

function Aba({ icone: Icone, ativo, rotulo }) {
  return (
    <>
      <span
        className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
          ativo ? "bg-celeste/40" : ""
        }`}
      >
        <Icone size={20} aria-hidden />
      </span>
      {rotulo}
    </>
  );
}
