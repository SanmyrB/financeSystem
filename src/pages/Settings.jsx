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
    {/* Uma seção embaixo da outra (gravura, dez/2026): a Família ganhou a
        gravura do casal e as pessoas ao lado do convite */}
    <div className="flex w-full flex-col gap-6">
      <SecaoFamilia />
      <SecaoJogo session={session} />
    </div>
    <TutorialDaPagina nome="configuracoes" session={session} />
  </div>
);

export default SettingsPage;
