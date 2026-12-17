import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Users } from "lucide-react";
import Aside from "../components/sideBar";
import Carregando from "../components/Carregando";
import Avisos from "../components/Avisos";
import LimiteDeErro from "../components/LimiteDeErro";
import LembreteDoisFatores from "../components/LembreteDoisFatores";
import useEspacos from "../hooks/useEspacos";
import { lerConvitePendente } from "../services/familia";

const HomePage = ({ session }) => {
  const espacos = useEspacos();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Muda a cada troca de espaço: a página aberta é montada de novo e
  // busca os dados do espaço escolhido
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    const trocou = () => setVersao((v) => v + 1);
    window.addEventListener("espaco-ativo", trocou);
    return () => window.removeEventListener("espaco-ativo", trocou);
  }, []);

  // Abriu um convite antes de entrar na conta: volta para ele.
  // lerConvitePendente só devolve código em formato válido (services/familia.js)
  useEffect(() => {
    const codigo = lerConvitePendente();
    if (codigo)
      navigate(`/convite/${encodeURIComponent(codigo)}`, { replace: true });
  }, [navigate]);

  return (
    <div className="flex min-h-screen">
      <Aside session={session} espacos={espacos} />
      {/* Folga embaixo no celular: a barra de abas (e o "+" da página,
          logo acima dela) não cobrem o fim da página */}
      <main className="flex-1 overflow-y-auto bg-nevoa pb-[calc(9rem+env(safe-area-inset-bottom))] sm:pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
        {/* No celular a barra lateral fica escondida: avisa que é a Família */}
        {espacos.naFamilia && (
          <div className="flex items-center justify-between gap-3 bg-celeste/25 px-4 py-2 text-sm text-ardosia lg:hidden">
            <span className="flex min-w-0 items-center gap-2">
              <Users size={16} className="shrink-0" aria-hidden />
              <span className="truncate">
                Finanças da <strong>{espacos.familia.nome}</strong>
              </span>
            </span>
            <button
              type="button"
              onClick={() => espacos.escolher(espacos.individual)}
              className="shrink-0 font-semibold underline underline-offset-2"
            >
              Ver as minhas
            </button>
          </div>
        )}
        {/* Recomenda a verificação em duas etapas para quem não ativou */}
        <LembreteDoisFatores session={session} />
        {/* A barra lateral fica na tela enquanto a página é baixada e
            também se a página quebrar (LimiteDeErro): trocar de aba ou de
            espaço tenta desenhar de novo */}
        <LimiteDeErro chave={`${pathname}|${versao}`}>
          <Suspense key={versao} fallback={<Carregando />}>
            {/* As páginas leem os espaços daqui (useOutletContext), sem
                buscar a Família de novo */}
            <Outlet context={espacos} />
          </Suspense>
        </LimiteDeErro>
      </main>
      {/* Confirmações curtas depois de salvar (components/Avisos.jsx) */}
      <Avisos />
    </div>
  );
};

export default HomePage;
