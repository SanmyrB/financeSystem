// Erro que fica na tela até a próxima tentativa (o aviso curto que some
// sozinho é o de utils/avisos.js). Sem texto, não aparece.
export default function FaixaDeErro({ children, className = "" }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className={`rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro ${className}`}
    >
      {children}
    </p>
  );
}
