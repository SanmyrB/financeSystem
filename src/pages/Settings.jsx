import Cabecalho from "../components/Cabecalho";
import SecaoFamilia from "../components/SecaoFamilia";
import SecaoJogo from "../components/SecaoJogo";
import TutorialDaPagina from "../components/TutorialDaPagina";

// Configurações da conta: a Família (quem participa e o convite) e o ninho
// do Renato (liga e desliga o jogo do Início). Perfil e tema ficam no menu
// do círculo; categorias, no Orçamento.
const SettingsPage = ({ session }) => (
  <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
    <Cabecalho titulo="Configurações" semValores session={session} />
    {/* Em tela larga, as duas seções ficam lado a lado */}
    <div className="grid w-full items-start gap-6 xl:grid-cols-2">
      <SecaoFamilia />
      <SecaoJogo session={session} />
    </div>
    <TutorialDaPagina nome="configuracoes" session={session} />
  </div>
);

export default SettingsPage;
