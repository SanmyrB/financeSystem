const variantes = {
  primario: "bg-ardosia text-cartao hover:bg-ardosia-forte",
  secundario: "bg-latte text-grafite hover:bg-latte-forte",
  fantasma: "bg-transparent text-ardosia hover:bg-celeste/25",
  // Desativar, apagar: só a borda, para não competir com o botão principal
  perigo: "border border-erro bg-transparent text-erro hover:bg-erro-fundo",
  // Confirmação final de algo que não volta (apagar a conta, sair da Família)
  perigoCheio: "bg-erro text-cartao hover:bg-erro/90",
};

export default function Button({
  variante = "primario",
  carregando = false,
  disabled,
  icon,
  children,
  className = "",
  ...props
}) {
  return (
    <button
      disabled={disabled || carregando}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5
        font-semibold transition
        focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60
        disabled:cursor-not-allowed disabled:opacity-50 w-full
        ${variantes[variante]} ${className}`}
      {...props}
    >
      {carregando ? (
        "Aguarde…"
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </button>
  );
}
