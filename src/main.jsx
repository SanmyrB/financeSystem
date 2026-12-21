import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { LucideProvider } from "lucide-react";
import "./theme/tailwind.css";
import { aplicarTema, acompanharSistema } from "./utils/tema";
import { soAdiantando } from "./pages/carregadores";
import LimiteDeErro from "./components/LimiteDeErro";
import { instalarRegistroDeErros } from "./services/registroDeErros";

// Erros que o app não esperava vão para o banco (supabase/registro-de-erros.sql)
instalarRegistroDeErros();

// O index.html já aplicou o tema; aqui ele passa a acompanhar o sistema
// (quando a escolha é "Igual ao navegador")
aplicarTema();
acompanharSistema();

// Depois de uma publicação nova, os arquivos antigos das páginas somem do
// servidor. Quem estava com o app aberto recebe erro ao abrir outra página:
// recarrega uma vez para pegar a versão nova (no máximo 1x por minuto).
// Download só adiantado (mouse sobre um link da barra lateral) não recarrega:
// se a pessoa clicar, a abertura da página falha e recarrega aqui.
window.addEventListener("vite:preloadError", (evento) => {
  if (soAdiantando()) return;
  const ultima = Number(sessionStorage.getItem("recarregou_em") || 0);
  if (Date.now() - ultima < 60_000) return;
  evento.preventDefault();
  sessionStorage.setItem("recarregou_em", String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      {/* Ícones em traço fino (1,5), como a gravura (dez/2026). Quem passa
          strokeWidth no ícone continua valendo */}
      <LucideProvider strokeWidth={1.5}>
        {/* Última rede: se algo quebrar fora das páginas internas (login,
            configuração inicial, convite), aparece um aviso, não a tela
            branca */}
        <LimiteDeErro telaCheia>
          <App />
        </LimiteDeErro>
      </LucideProvider>
    </BrowserRouter>
  </StrictMode>,
);
