// Botão redondo com borda do cabeçalho (olho e sino), ao lado do círculo
// da conta (MenuUsuario.jsx, que é cheio)
export default function BotaoRedondo({ className = "", children, ...props }) {
  return (
    <button
      type="button"
      className={`flex size-10 shrink-0 items-center justify-center rounded-full border border-borda/70 text-grafite transition hover:bg-cartao hover:text-ardosia focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
