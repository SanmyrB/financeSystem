import { lazy } from "react";
// A casca do app e a tela de login vêm no arquivo principal (são as
// primeiras telas). As outras páginas são baixadas só quando alguém as
// abre: assim o login não espera pelos gráficos do Dashboard, por exemplo.
import HomePage from "./home";
import AuthPage from "./authPage";

const ResetPassword = lazy(() => import("./resetPassword"));
const NewPassword = lazy(() => import("./newPassword"));
const DashboardPage = lazy(() => import("./dashboard"));
const Wallet = lazy(() => import("./wallet"));
const Transactions = lazy(() => import("./transactions"));
const Budget = lazy(() => import("./budget"));
const Investments = lazy(() => import("./investments"));
const SettingsPage = lazy(() => import("./Settings"));
const PrimeiroAcesso = lazy(() => import("./primeiroAcesso"));
const Convite = lazy(() => import("./convite"));
const Privacidade = lazy(() => import("./privacidade"));
const Termos = lazy(() => import("./termos"));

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
