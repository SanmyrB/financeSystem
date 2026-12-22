import { Link } from "react-router-dom";
import { ROTAS } from "../utils/rotas";

// Termos de Uso e Política de Privacidade, no pé das telas de entrada
// (TelaDeEntrada.jsx) e das próprias páginas legais (DocumentoLegal.jsx)
export default function LinksLegais({ className, classeDoLink }) {
  return (
    <nav className={className}>
      <Link to={ROTAS.termos} className={classeDoLink}>
        Termos de Uso
      </Link>
      <Link to={ROTAS.privacidade} className={classeDoLink}>
        Política de Privacidade
      </Link>
    </nav>
  );
}
