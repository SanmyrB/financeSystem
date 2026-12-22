// Por que uma meta encerrada não pode voltar (MetasEncerradas mostra o
// texto no lugar do botão Reativar), ou null.
// - Só uma reserva de emergência ativa por espaço (temReserva: já há uma).
// - A Família não tem reserva: semReserva é o mesmo aviso que ModalMeta
//   recebe para não oferecer o tipo reserva.
export function motivoParaNaoReativar(
  meta,
  { temReserva = false, semReserva = false } = {},
) {
  if (meta.tipo !== "reserva") return null;
  if (semReserva) return "A Família não tem reserva de emergência.";
  if (temReserva)
    return "Encerre a reserva de emergência atual para reativar esta.";
  return null;
}
