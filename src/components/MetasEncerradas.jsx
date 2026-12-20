// As metas encerradas, no fim da aba Metas (pessoal e Família), com o botão
// de reativar. Encerrar só esconde: a meta continua no banco com o nome e
// os aportes, e o nome não pode ser usado de novo enquanto ela existir.
// metas: todas as metas do espaço (só as encerradas aparecem)
// motivoDeBloqueio(meta): texto quando não dá para reativar, ou null
export default function MetasEncerradas({
  metas,
  onReativar,
  motivoDeBloqueio = () => null,
}) {
  const encerradas = (metas ?? [])
    .filter((m) => !m.ativa)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  if (encerradas.length === 0) return null;
  return (
    <details className="border-t border-borda/40 pt-4 text-sm">
      <summary className="cursor-pointer text-muda">
        Metas encerradas ({encerradas.length})
      </summary>
      <ul className="mt-3 divide-y divide-borda/40">
        {encerradas.map((m) => {
          const bloqueio = motivoDeBloqueio(m);
          return (
            <li
              key={m.id}
              className="flex items-center justify-between gap-3 py-2"
            >
              <span className="min-w-0">
                <span className="block truncate text-grafite">
                  {m.icone && `${m.icone} `}
                  {m.nome}
                </span>
                {bloqueio && (
                  <span className="block text-xs text-muda">{bloqueio}</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => onReativar(m)}
                disabled={!!bloqueio}
                className="shrink-0 rounded-lg bg-celeste/25 px-3 py-1.5 text-xs font-semibold text-ardosia transition hover:bg-celeste/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Reativar
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
