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

// Depois de uma publicação nova, os arquivos antigos das páginas somem do
// servidor. Quem estava com o app aberto recebe erro ao abrir outra página:
// recarrega uma vez para pegar a versão nova (no máximo 1x por minuto).
window.addEventListener("vite:preloadError", (evento) => {
  const ultima = Number(sessionStorage.getItem("recarregou_em") || 0);
  if (Date.now() - ultima < 60_000) return;
  evento.preventDefault();
  sessionStorage.setItem("recarregou_em", String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
