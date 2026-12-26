import { Link } from "react-router-dom";
import { ROTAS } from "../utils/rotas";

// Termos de Uso e Política de Privacidade, no pé das telas de entrada
// (TelaDeEntrada.jsx) e das próprias páginas legais (DocumentoLegal.jsx).
// onQuemFaz (opcional): mostra o "Quem faz" depois dos dois, que abre a
// janela QuemFaz.jsx (só na tela de entrar, como na prévia 22)
export default function LinksLegais({ className, classeDoLink, onQuemFaz }) {
  return (
    <nav className={className}>
      <Link to={ROTAS.termos} className={classeDoLink}>
        Termos de Uso
      </Link>
      <Link to={ROTAS.privacidade} className={classeDoLink}>
        Política de Privacidade
      </Link>
      {onQuemFaz && (
        <button
          type="button"
          onClick={onQuemFaz}
          className={`font-semibold text-grafite ${classeDoLink ?? ""}`}
        >
          Quem faz
        </button>
      )}
    </nav>
  );
}
