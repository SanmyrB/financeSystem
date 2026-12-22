import {
  DiagramSankey,
  HandCoins,
  House,
  Landmark,
  Settings,
  Wallet,
} from "lucide-react";
import { ROTAS } from "../utils/rotas";

// ---------------------------------------------------------------------
// Itens do menu lateral (components/sideBar.jsx) e da barra de baixo do
// celular (components/BarraDeAbas.jsx), numa lista só.
//   pagina: nome em pages/carregadores.js, para adiantar o download
//   naBarra: também vai na barra de baixo. Os outros ficam no "Mais", que
//   acende quando um deles está aberto.
// ---------------------------------------------------------------------

export const ABAS = [
  {
    rota: ROTAS.inicio,
    pagina: "dashboard",
    rotulo: "Início",
    icone: House,
    naBarra: true,
  },
  {
    rota: ROTAS.transacoes,
    pagina: "transactions",
    rotulo: "Transações",
    icone: DiagramSankey,
    naBarra: true,
  },
  {
    rota: ROTAS.carteira,
    pagina: "wallet",
    rotulo: "Carteira",
    icone: Wallet,
    naBarra: true,
  },
  {
    rota: ROTAS.orcamento,
    pagina: "budget",
    rotulo: "Orçamento",
    icone: HandCoins,
    naBarra: true,
  },
  {
    rota: ROTAS.investimentos,
    pagina: "investments",
    rotulo: "Metas e investimentos",
    icone: Landmark,
  },
];

// Seção "Conta e ajuda" do menu lateral. Ajuda saiu (não há página ainda);
// no lugar dela, "Ver tutorial" abre o tutorial da página aberta.
export const CONTA_E_AJUDA = [
  {
    rota: ROTAS.configuracoes,
    pagina: "settings",
    rotulo: "Configurações",
    icone: Settings,
  },
];

export const NA_BARRA = ABAS.filter((item) => item.naBarra);
export const NO_MAIS = [...ABAS, ...CONTA_E_AJUDA].filter(
  (item) => !item.naBarra,
);

// Como o useMatch do React Router: o endereço do navegador vem codificado
// ("transa%C3%A7%C3%B5es") e as rotas, não
export function decodificar(caminho) {
  try {
    return decodeURI(caminho);
  } catch {
    // "%" solto no endereço digitado: compara como está
    return caminho;
  }
}

// O item do menu do endereço aberto (pathname do navegador), ou undefined
export const itemDoEndereco = (pathname) =>
  [...ABAS, ...CONTA_E_AJUDA].find((item) => item.rota === decodificar(pathname));
