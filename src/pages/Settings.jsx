import Cabecalho from "../components/Cabecalho";
import SecaoFamilia from "../components/SecaoFamilia";
import TutorialDaPagina from "../components/TutorialDaPagina";

// Configurações da conta: por enquanto, a Família (quem participa e o
// convite). Perfil e tema ficam no menu do círculo; categorias, no Orçamento.
const SettingsPage = ({ session }) => (
  <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 md:p-6 lg:p-8 2xl:p-12">
    <Cabecalho
      titulo="Configurações"
      subtitulo="A Família: quem participa, o convite e o nome."
      semValores
      session={session}
    />
    <div className="w-full max-w-2xl">
      <SecaoFamilia />
    </div>
    <TutorialDaPagina nome="configuracoes" session={session} />
  </div>
);

export default SettingsPage;
