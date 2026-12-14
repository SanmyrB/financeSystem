import { NavLink, useMatch } from "react-router-dom";
import { Menu } from "lucide-react";
import { adiantarPagina } from "../pages/carregadores";

// Barra fixa embaixo, só no celular e no tablet (no computador fica a
// barra lateral). Mostra as quatro abas do dia a dia; "Mais" abre o menu
// completo (components/sideBar.jsx), com as outras abas, o tutorial e Sair.
// itens: os quatro primeiros do menu principal da barra lateral
export default function BarraDeAbas({ itens, menuAberto, onMais }) {
  // As abas que só estão no "Mais" acendem o "Mais"
  const naMetas = useMatch("/home/investimentos");
  const naConfiguracoes = useMatch("/home/configuracoes");
  const maisAtivo = !!(naMetas || naConfiguracoes);

  return (
    <nav
      aria-label="Abas"
      data-tour="menu-celular"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-borda/60 bg-cartao pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {itens.map(({ to, pagina, curto, label, icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              onPointerEnter={() => adiantarPagina(pagina)}
              onFocus={() => adiantarPagina(pagina)}
              className={({ isActive }) => estilo(isActive)}
            >
              {({ isActive }) => (
                <Aba icone={icon} ativo={isActive} rotulo={curto ?? label} />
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
