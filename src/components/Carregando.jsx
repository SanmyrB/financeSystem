// Aviso enquanto uma página é baixada ou os dados iniciais chegam
export default function Carregando({ telaCheia = false }) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-3 p-10 text-muda ${
        telaCheia ? "min-h-screen bg-nevoa" : "min-h-[50vh]"
      }`}
    >
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-borda border-t-ardosia"
      />
      <span className="text-sm">Carregando...</span>
    </div>
  );
}
