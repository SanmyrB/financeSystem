import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import "./theme/tailwind.css";
import { aplicarTema, acompanharSistema } from "./utils/tema";

// O index.html já aplicou o tema; aqui ele passa a acompanhar o sistema
// (quando a escolha é "Igual ao navegador")
aplicarTema();
acompanharSistema();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
