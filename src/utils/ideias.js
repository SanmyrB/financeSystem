/*
Regra 50/30/20

useEffect(() => {
    buscarMetasRegra().then(setMetas).catch(console.error);
  }, []);

const [metas, setMetas] = useState(METAS_PADRAO);

const regra = useMemo(
    () => regra503020(secoes, realizado, resumo, metas),
    [secoes, realizado, resumo, metas],
);

async function mudarMetas(novas) {
    await salvarMetasRegra(novas);
    setMetas(novas);
  }


const COR_PARTE = {
  necessidades: "bg-ardosia",
  superfluos: "bg-amber-400",
  investimentos: "bg-green-600",
};

function FaixaRegra({ regra, metas, onSalvarMetas }) {
  const [foco, setFoco] = useState(null); // parte com o aviso aberto
  const [ajustando, setAjustando] = useState(false);
  const [form, setForm] = useState(metas);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const { renda, baseOrcada, partes } = regra;

  function abrirAjuste() {
    setForm(metas);
    setErro("");
    setAjustando(true);
  }

  async function salvar(e) {
    e.preventDefault();
    const valores = {
      necessidades: Number(form.necessidades),
      superfluos: Number(form.superfluos),
      investimentos: Number(form.investimentos),
    };
    const msg = validarMetas(valores);
    if (msg) return setErro(msg);
    setSalvando(true);
    try {
      await onSalvarMetas(valores);
      setAjustando(false);
    } catch {
      setErro("Não foi possível salvar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  const parteFoco = partes.find((p) => p.chave === foco);
  const corPct = (p) =>
    p.situacao === "estourou"
      ? "text-erro font-semibold"
      : p.situacao === "meta_ok"
        ? "text-green-600 dark:text-green-400 font-semibold"
        : "text-muda";

  return (
    <section className="rounded-2xl bg-cartao px-4 py-4 shadow-sm md:px-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>
          <span className="font-semibold text-grafite">
            Regra {metas.necessidades}/{metas.superfluos}/{metas.investimentos}
          </span>{" "}
          <span className="text-muda">
            · base: {baseOrcada ? "renda prevista" : "renda"} de {brl(renda)}
          </span>
        </p>
        <button
          type="button"
          onClick={() => (ajustando ? setAjustando(false) : abrirAjuste())}
          className="flex items-center gap-1 text-xs font-medium text-ardosia hover:underline"
        >
          <Settings2 size={14} /> Ajustar
        </button>
      </div>

      {ajustando && (
        <form
          onSubmit={salvar}
          className="mb-4 flex flex-wrap items-end gap-3 rounded-xl bg-nevoa p-3"
        >
          {partes.map((p) => (
            <label
              key={p.chave}
              className="flex flex-col gap-1 text-xs text-muda"
            >
              {p.rotulo} (%)
              <input
                type="number"
                min={0}
                max={100}
                value={form[p.chave]}
                onChange={(e) =>
                  setForm((f) => ({ ...f, [p.chave]: e.target.value }))
                }
                className={`${CAMPO} w-24 text-right`}
              />
            </label>
          ))}
          <button
            type="button"
            onClick={() => setForm(METAS_PADRAO)}
            className="h-10 text-xs font-medium text-ardosia hover:underline"
          >
            Voltar para 50/30/20
          </button>
          <div className="ml-auto flex gap-2">
            <Button
              type="button"
              variante="secundario"
              className="!w-auto"
              onClick={() => setAjustando(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" carregando={salvando} className="!w-auto">
              Salvar
            </Button>
          </div>
          {erro && <p className="w-full text-xs text-erro">{erro}</p>}
        </form>
      )}

      {!renda ? (
        <p className="text-sm text-muda">
          Cadastre o valor das entradas para ver a divisão da renda.
        </p>
      ) : (
        <>
          <div className="relative" onMouseLeave={() => setFoco(null)}>
            {parteFoco && (
              <div
                role="tooltip"
                className="pointer-events-none absolute bottom-6 z-10 w-max max-w-[18rem] -translate-x-1/2 rounded-lg bg-grafite px-3 py-2 text-xs text-cartao shadow-md"
                style={{
                  left: `${Math.min(
                    Math.max(parteFoco.inicioMeta + parteFoco.meta / 2, 15),
                    85,
                  )}%`,
                }}
              >
                <p className="font-semibold">{parteFoco.rotulo}</p>
                <p>
                  Realizado: {brl(parteFoco.valor)} (
                  {parteFoco.pct.toFixed(1).replace(".", ",")}% da renda)
                </p>
                <p>
                  Orçado: {brl(parteFoco.orcado)} (
                  {parteFoco.pctOrcado.toFixed(1).replace(".", ",")}%)
                </p>
                <p>
                  Meta {parteFoco.meta}% = {brl(parteFoco.limite)} ·{" "}
                  {parteFoco.restante >= 0
                    ? `${parteFoco.chave === "investimentos" ? "falta" : "resta"} ${brl(parteFoco.restante)}`
                    : `${parteFoco.chave === "investimentos" ? "passou da meta em" : "passou"} ${brl(-parteFoco.restante)}`}
                </p>
              </div>
            )}
            <div className="flex h-3 overflow-hidden rounded-full bg-nevoa">
              {partes.map((p) => (
                <div
                  key={p.chave}
                  onMouseEnter={() => setFoco(p.chave)}
                  className={`h-full ${COR_PARTE[p.chave]} ${
                    foco && foco !== p.chave ? "opacity-40" : ""
                  }`}
                  style={{ width: `${Math.min(p.pct, 100)}%` }}
                />
              ))}
            </div>

            {partes.map((p) => (
              <div
                key={p.chave}
                className="pointer-events-none absolute -top-1 h-5 border-l-2 border-dashed border-grafite/70"
                style={{ left: `calc(${p.inicioMeta + p.meta}% - 1px)` }}
              />
            ))}
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-3 sm:gap-2">
            {partes.map((p, i) => (
              <button
                key={p.chave}
                type="button"
                onMouseEnter={() => setFoco(p.chave)}
                onMouseLeave={() => setFoco(null)}
                onFocus={() => setFoco(p.chave)}
                onBlur={() => setFoco(null)}
                className={`flex items-center gap-1.5 whitespace-nowrap ${
                  i === 1
                    ? "sm:justify-center"
                    : i === 2
                      ? "sm:justify-end"
                      : ""
                }`}
              >
                <span
                  className={`size-2 shrink-0 rounded-full ${COR_PARTE[p.chave]}`}
                />
                <span className="font-semibold text-grafite">{p.rotulo}</span>
                <span className={corPct(p)}>
                  {Math.round(p.pct)}% / {p.meta}%
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

<FaixaRegra regra={regra} metas={metas} onSalvarMetas={mudarMetas} />

*/
