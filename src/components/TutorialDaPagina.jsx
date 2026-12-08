import { Suspense, lazy, useEffect, useState } from "react";
import { lerConvitePendente } from "../services/familia";
import { marcarTutorialVisto, tutorialJaVisto } from "../services/tutorial";
import { TUTORIAIS } from "../utils/tutoriais";

// O tour só é baixado quando abre
const Tutorial = lazy(() => import("./Tutorial"));

// Tutorial de uma página (passos em utils/tutoriais.js). Abre sozinho na
// primeira visita, quando a página termina de carregar (pronto), e sempre
// que o menu dispara "ver-tutorial" (Ver tutorial, na barra lateral).
// condicoes: liga os passos marcados com "se" (ex.: { temCartao: true })
export default function TutorialDaPagina({
  nome,
  session,
  pronto = true,
  condicoes = {},
}) {
  // null: decide sozinho | true: aberto pelo menu | false: fechado
  const [estado, setEstado] = useState(null);

  useEffect(() => {
    const abrir = () => setEstado(true);
    window.addEventListener("ver-tutorial", abrir);
    return () => window.removeEventListener("ver-tutorial", abrir);
  }, []);

  // Com um convite pendente, a página leva a pessoa para ele logo em seguida
  const aberto =
    estado ??
    (pronto && !lerConvitePendente() && !tutorialJaVisto(session, nome));
  if (!aberto) return null;

  function fechar() {
    setEstado(false);
    marcarTutorialVisto(session, nome);
  }

  const passos = TUTORIAIS[nome].filter((p) => !p.se || condicoes[p.se]);
  return (
    <Suspense fallback={null}>
      <Tutorial passos={passos} onFechar={fechar} />
    </Suspense>
  );
}
