import { Suspense, lazy, useEffect, useState } from "react";
import { marcarTutorialVisto, tutorialJaVisto } from "../services/tutorial";
import { EVENTOS, ouvirEvento } from "../utils/eventos";
import { TUTORIAIS } from "../utils/tutoriais";

// O tour só é baixado quando abre
const Tutorial = lazy(() => import("./Tutorial"));

// Tutorial de uma página (passos em utils/tutoriais.js). Abre sozinho na
// primeira visita, quando a página termina de carregar (pronto), e sempre
// que o menu avisa EVENTOS.verTutorial (Ver tutorial, na barra lateral).
// Com um convite pendente, a página nem abre: pages/home.jsx leva a pessoa
// para ele antes.
// condicoes: liga os passos marcados com "se" (ex.: { temCartao: true })
export default function TutorialDaPagina({
  nome,
  session,
  pronto = true,
  condicoes = {},
}) {
  // null: decide sozinho | true: aberto pelo menu | false: fechado
  const [estado, setEstado] = useState(null);

  useEffect(() => ouvirEvento(EVENTOS.verTutorial, () => setEstado(true)), []);

  const aberto = estado ?? (pronto && !tutorialJaVisto(session, nome));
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
