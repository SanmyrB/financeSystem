import { lazy } from "react";
import { abrirPagina } from "./carregadores";
// A casca do app e a tela de login vêm no arquivo principal (são as
// primeiras telas). As outras páginas são baixadas só quando alguém as
// abre: assim o login não espera pelos gráficos do Dashboard, por exemplo.
// O import() de cada uma fica em carregadores.js, que a barra lateral usa
// para adiantar o download.
import HomePage from "./home";
import AuthPage from "./authPage";

const ResetPassword = lazy(abrirPagina("resetPassword"));
const NewPassword = lazy(abrirPagina("newPassword"));
const DashboardPage = lazy(abrirPagina("dashboard"));
const Wallet = lazy(abrirPagina("wallet"));
const Transactions = lazy(abrirPagina("transactions"));
const Budget = lazy(abrirPagina("budget"));
const Investments = lazy(abrirPagina("investments"));
const SettingsPage = lazy(abrirPagina("settings"));
const PrimeiroAcesso = lazy(abrirPagina("primeiroAcesso"));
const Convite = lazy(abrirPagina("convite"));
const Privacidade = lazy(abrirPagina("privacidade"));
const Termos = lazy(abrirPagina("termos"));

export {
  Privacidade,
  Termos,
  Convite,
  PrimeiroAcesso,
  HomePage,
  AuthPage,
  ResetPassword,
  NewPassword,
  DashboardPage,
  Wallet,
  Transactions,
  Budget,
  Investments,
  SettingsPage,
};
