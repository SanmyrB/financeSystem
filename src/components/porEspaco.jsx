import { useOutletContext } from "react-router-dom";

// Página que muda com o espaço em uso (Transações, Carteira, Metas e
// investimentos): com a Família em uso, abre DaFamilia, a janela do que cada
// pessoa divide com a casa; no espaço pessoal, abre Pessoal.
// Os espaços vêm de pages/home.jsx (useEspacos). As duas recebem familia
// ({ id, membros }): o Pessoal recebe null sem Família e a usa para marcar o
// que é dividido.
export function porEspaco(Pessoal, DaFamilia) {
  return function PaginaDoEspaco(props) {
    const espacos = useOutletContext();
    return espacos?.naFamilia ? (
      <DaFamilia {...props} familia={espacos.familia} />
    ) : (
      <Pessoal {...props} familia={espacos?.familia ?? null} />
    );
  };
}
