// Pergunta antes de uma ação que não dá para desfazer pelo botão ao lado
// ("Desativar? ... Não / Sim, desativar"), dentro do próprio formulário.
export default function ConfirmarAcao({
  pergunta,
  confirmar,
  onConfirmar,
  onCancelar,
  ocupado = false,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
      <span>{pergunta}</span>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancelar}
          className="font-medium text-grafite"
        >
          Não
        </button>
        <button
          type="button"
          onClick={onConfirmar}
          disabled={ocupado}
          className="font-semibold"
        >
          {confirmar}
        </button>
      </div>
    </div>
  );
}
