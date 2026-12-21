import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Button from "./button";
import Seletor from "./Seletor";
import {
  registrarAtualizacao,
  registrarMovimento,
} from "../services/investimentos";
import {
  CLASSES,
  abasDaClasse,
  aceitaMeta,
  brl,
  ehCotas,
  hojeISO,
  mensagemDeErro,
  paraNumero,
  podeSerReserva,
  qtd,
  quantoDaMetaNaAplicacao,
} from "../utils/investimentos";
import useMoeda from "../hooks/useMoeda";
import { avisar } from "../utils/avisos";

// Mesmo visual do ModalCarteira
const CAMPO =
  "h-11 w-full appearance-auto rounded-lg border border-borda bg-superficie px-3.5 text-grafite focus:outline-none focus:ring-4 focus:ring-celeste/60 disabled:opacity-50";

function Campo({ label, dica, children, className = "" }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className="text-sm font-medium text-grafite">{label}</span>
      {children}
      {dica && <span className="text-xs text-muda">{dica}</span>}
    </div>
  );
}

const vazio = (inicial, aplicacoes) => ({
  aplicacao_id: String(inicial?.aplicacaoId ?? aplicacoes[0]?.id ?? ""),
  aba: inicial?.aba ?? "aporte",
  data: hojeISO(),
  valor: "",
  quantidade: "",
  preco: "",
  carteira_id: "",
  meta_id: "",
});

// "Novo aporte": aporte, resgate, provento e atualização de saldo/cotação.
// Os campos mudam conforme a classe da aplicação escolhida.
// aplicacoes: ativas, já com a posição (valor, cotas...) | metas: calculadas
// metasDaFamilia: as metas da casa; o aporte para uma delas fica aqui, no
// espaço pessoal, e aponta para ela (meta_familia_id)
// inicial (opcional): { aplicacaoId, aba } para abrir já no lugar certo
// Botão e confirmação de cada aba (rótulos de abasDaClasse)
const ACOES = {
  Aporte: ["Registrar aporte", "Aporte registrado"],
  Resgate: ["Registrar resgate", "Resgate registrado"],
  "Atualizar saldo": ["Atualizar saldo", "Saldo atualizado"],
  Compra: ["Registrar compra", "Compra registrada"],
  Venda: ["Registrar venda", "Venda registrada"],
  Provento: ["Registrar provento", "Provento registrado"],
  Cotação: ["Atualizar cotação", "Cotação atualizada"],
};

export default function ModalMovimento({
  aberto,
  onFechar,
  onSalvo,
  aplicacoes,
  metas,
  metasDaFamilia = [],
  carteiras,
  inicial,
}) {
  // O que vem do banco some com o olho fechado (hooks/useMoeda.js); o total
  // calculado do que a pessoa digita continua com brl
  const moeda = useMoeda();
  const [form, setForm] = useState(() => vazio(inicial, aplicacoes));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Ao abrir: começa do zero (ou na aplicação/aba pedida)
  const [abertoAntes, setAbertoAntes] = useState(aberto);
  if (aberto !== abertoAntes) {
    setAbertoAntes(aberto);
    if (aberto) {
      setForm(vazio(inicial, aplicacoes));
      setErro("");
    }
  }

  useEffect(() => {
    if (!aberto) return;
    const esc = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  const apl = aplicacoes.find((a) => String(a.id) === form.aplicacao_id);
  const cotas = apl && ehCotas(apl.classe);
  const abas = apl ? abasDaClasse(apl.classe) : [];
  const aba = abas.some((a) => a.valor === form.aba) ? form.aba : "aporte";
  const [acao, feito] = ACOES[abas.find((a) => a.valor === aba)?.rotulo] ?? [
    "Registrar",
    "Registrado",
  ];
  const carteiraId = form.carteira_id || String(carteiras[0]?.id ?? "");

  const q = paraNumero(form.quantidade);
  const pr = paraNumero(form.preco);
  const totalCotas = q > 0 && pr > 0 ? Math.round(q * pr * 100) / 100 : null;

  // Metas que aceitam esta aplicação (reserva só em renda fixa diária/D+1)
  const servePara = (m) =>
    m.ativa !== false && (m.tipo !== "reserva" || podeSerReserva(apl));
  const metasOk = (metas ?? []).filter(servePara);
  const metasDaCasa = metasDaFamilia.filter(servePara);
  const mostraMeta =
    aceitaMeta(apl) &&
    (aba === "aporte" || aba === "resgate") &&
    metasOk.length + metasDaCasa.length > 0;
  // "12" = meta pessoal; "f:12" = meta da Família
  const escolhida = mostraMeta ? form.meta_id : "";
  const daCasa = escolhida.startsWith("f:");
  // No resgate, quanto da meta está nesta aplicação (o limite do resgate)
  const daMetaAqui = (escolha) => quantoDaMetaNaAplicacao(apl, escolha, metasOk);

  // Qualquer mudança (aba, aplicação, campo) apaga o erro antigo
  const set = (campos) => {
    setForm((p) => ({ ...p, ...campos }));
    setErro("");
  };
  const mudar = (e) => set({ [e.target.name]: e.target.value });

  async function salvar(e) {
    e.preventDefault();
    if (!apl) return setErro("Cadastre uma aplicação antes.");
    if (!form.data) return setErro("Informe a data.");
    setErro("");

    try {
      // Atualizar saldo / cotação: não mexe em conta
      if (aba === "atualizar") {
        const v = paraNumero(cotas ? form.preco : form.valor);
        if (!(v > 0) && !(v === 0 && !cotas))
          return setErro(
            cotas ? "Informe o preço da cota." : "Informe quanto vale hoje.",
          );
        setSalvando(true);
        await registrarAtualizacao({
          aplicacao_id: apl.id,
          data: form.data,
          ...(cotas ? { preco: v } : { saldo: v }),
        });
      } else {
        if (!carteiraId)
          return setErro("Cadastre uma conta na página Carteira antes.");
        let valor;
        let quantidade = null;
        if (cotas && aba !== "provento") {
          if (!(q > 0)) return setErro("Informe a quantidade.");
          if (!(pr > 0)) return setErro("Informe o preço.");
          if (aba === "resgate" && q > (apl.cotas ?? 0) + 1e-9)
            return setErro(`Você tem ${qtd(apl.cotas)} para vender.`);
          quantidade = q;
          valor = totalCotas;
        } else {
          valor = paraNumero(form.valor);
          if (!(valor > 0)) return setErro("Informe um valor maior que zero.");
        }
        // Resgate ligado a uma meta: até o que a meta tem nesta aplicação
        if (aba === "resgate" && escolhida) {
          const limite = daMetaAqui(escolhida);
          if (valor > limite + 0.005)
            return setErro(
              limite > 0
                ? `Esta meta tem ${moeda.brl(limite)} em ${apl.nome}${daCasa ? " vindos dos seus aportes" : ""}. Resgate até esse valor.`
                : `Esta meta não tem dinheiro em ${apl.nome}${daCasa ? " vindo dos seus aportes" : ""}.`,
            );
        }
        const rotulo = {
          aporte: cotas ? "Compra" : "Aporte",
          resgate: cotas ? "Venda" : "Resgate",
          provento: CLASSES[apl.classe].provento ?? "Provento",
        }[aba];
        setSalvando(true);
        await registrarMovimento({
          data: form.data,
          tipo: aba,
          valor,
          quantidade,
          aplicacao_id: apl.id,
          carteira_id: Number(carteiraId),
          meta_id: escolhida && !daCasa ? Number(escolhida) : null,
          meta_familia_id: daCasa ? Number(escolhida.slice(2)) : null,
          descricao: `${rotulo} · ${apl.nome}`,
        });
      }
      avisar(feito);
      onSalvo?.();
      onFechar();
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setSalvando(false);
    }
  }

  const opcaoDaMeta = (m) => (
    <option key={m.id} value={m.id}>
      {m.icone ? `${m.icone} ` : ""}
      {m.nome}
      {aba === "resgate"
        ? ` · aqui: ${moeda.brl(daMetaAqui(String(m.id)))}`
        : m.falta > 0
          ? ` · faltam ${moeda.brl(m.falta)}`
          : ""}
    </option>
  );

  const rotuloConta =
    aba === "aporte" ? "Sai de" : aba === "resgate" ? "Volta para" : "Caiu em";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[95vh] w-full max-w-lg overflow-y-auto overflow-x-hidden rounded-t-2xl bg-cartao p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-medium text-ardosia">Novo aporte</h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="rounded-full p-1 text-muda hover:bg-nevoa"
          >
            <X size={20} />
          </button>
        </div>

        {aplicacoes.length === 0 ? (
          <p className="text-sm text-muda">
            Cadastre uma aplicação primeiro, em “Nova aplicação”.
          </p>
        ) : (
          <form onSubmit={salvar} className="flex flex-col gap-4">
            <Campo label="Aplicação">
              <Seletor
                name="aplicacao_id"
                value={form.aplicacao_id}
                onChange={mudar}
              >
                {aplicacoes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome} · {CLASSES[a.classe].rotulo}
                  </option>
                ))}
              </Seletor>
            </Campo>

            <div className="flex gap-1 rounded-xl bg-superficie p-1">
              {abas.map((a) => (
                <button
                  key={a.valor}
                  type="button"
                  onClick={() => set({ aba: a.valor })}
                  className={`flex-1 rounded-lg px-2 py-2 text-sm font-medium transition ${
                    aba === a.valor
                      ? "bg-ardosia text-cartao"
                      : "text-muda hover:text-ardosia"
                  }`}
                >
                  {a.rotulo}
                </button>
              ))}
            </div>

            {aba === "atualizar" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Campo label="Data">
                  <input
                    type="date"
                    name="data"
                    value={form.data}
                    onChange={mudar}
                    required
                    className={CAMPO}
                  />
                </Campo>
                {cotas ? (
                  <Campo
                    label="Preço da cota (R$)"
                    dica={
                      apl.precoAtual ? `Último: ${moeda.preco(apl.precoAtual)}` : null
                    }
                  >
                    <input
                      name="preco"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={form.preco}
                      onChange={mudar}
                      className={CAMPO}
                    />
                  </Campo>
                ) : (
                  <Campo
                    label="Quanto vale hoje (R$)"
                    dica={`Hoje o app calcula ${moeda.brl(apl.valor)}`}
                  >
                    <input
                      name="valor"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={form.valor}
                      onChange={mudar}
                      className={CAMPO}
                    />
                  </Campo>
                )}
                <p className="text-sm text-muda sm:col-span-2">
                  {cotas
                    ? "Só muda o valor das suas cotas. Não mexe em conta nenhuma."
                    : "Use o saldo que o banco mostra. A diferença para o que você aportou vira rendimento. Não mexe em conta nenhuma."}
                </p>
              </div>
            ) : (
              <>
                {cotas && aba !== "provento" ? (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      <Campo label="Data">
                        <input
                          type="date"
                          name="data"
                          value={form.data}
                          onChange={mudar}
                          required
                          className={CAMPO}
                        />
                      </Campo>
                      <Campo
                        label={apl.classe === "cripto" ? "Quantidade" : "Cotas"}
                      >
                        <input
                          name="quantidade"
                          inputMode="decimal"
                          placeholder="0"
                          value={form.quantidade}
                          onChange={mudar}
                          className={CAMPO}
                        />
                      </Campo>
                      <Campo label="Preço (R$)">
                        <input
                          name="preco"
                          inputMode="decimal"
                          placeholder="0,00"
                          value={form.preco}
                          onChange={mudar}
                          className={CAMPO}
                        />
                      </Campo>
                    </div>
                    <div className="flex justify-between rounded-lg bg-nevoa px-3 py-2 text-sm">
                      <span className="text-muda">
                        Total da {aba === "aporte" ? "compra" : "venda"}
                        {aba === "resgate" && ` (você tem ${qtd(apl.cotas)})`}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {totalCotas != null ? brl(totalCotas) : "—"}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Campo label="Data">
                      <input
                        type="date"
                        name="data"
                        value={form.data}
                        onChange={mudar}
                        required
                        className={CAMPO}
                      />
                    </Campo>
                    <Campo label="Valor (R$)">
                      <input
                        name="valor"
                        inputMode="decimal"
                        placeholder="0,00"
                        value={form.valor}
                        onChange={mudar}
                        className={CAMPO}
                      />
                    </Campo>
                  </div>
                )}

                <Campo label={rotuloConta}>
                  <Seletor
                    name="carteira_id"
                    value={carteiraId}
                    onChange={mudar}
                  >
                    {carteiras.length === 0 && (
                      <option value="">Nenhuma conta cadastrada</option>
                    )}
                    {carteiras.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </Seletor>
                </Campo>

                {mostraMeta && (
                  <Campo
                    label={
                      aba === "aporte"
                        ? "Meta (opcional)"
                        : "Tirar de qual meta (opcional)"
                    }
                  >
                    <Seletor
                      name="meta_id"
                      value={form.meta_id}
                      onChange={mudar}
                    >
                      <option value="">Sem meta</option>
                      {metasDaCasa.length > 0 ? (
                        <>
                          {metasOk.length > 0 && (
                            <optgroup label="Suas metas">
                              {metasOk.map(opcaoDaMeta)}
                            </optgroup>
                          )}
                          <optgroup label="Metas da Família">
                            {metasDaCasa.map((m) => (
                              <option key={`f:${m.id}`} value={`f:${m.id}`}>
                                {m.icone ? `${m.icone} ` : ""}
                                {m.nome}
                                {aba === "resgate"
                                  ? ` · seus aportes aqui: ${moeda.brl(daMetaAqui(`f:${m.id}`))}`
                                  : ""}
                              </option>
                            ))}
                          </optgroup>
                        </>
                      ) : (
                        metasOk.map(opcaoDaMeta)
                      )}
                    </Seletor>
                  </Campo>
                )}

                {daCasa && (
                  <p className="text-sm text-muda">
                    O dinheiro continua na sua aplicação. A Família vê só quem
                    {aba === "aporte" ? " aportou" : " resgatou"}, a data e o
                    valor.
                  </p>
                )}

                {cotas && aba !== "provento" && (
                  <p className="text-sm text-muda">
                    Renda variável não entra em metas.
                  </p>
                )}
                {aba === "provento" && (
                  <p className="rounded-lg bg-nevoa px-3 py-2 text-sm text-muda">
                    O valor cai na conta escolhida e soma no rendimento do{" "}
                    {CLASSES[apl.classe].rotulo}. Ele não aparece nas entradas
                    do mês, em Transações e no Início.
                  </p>
                )}
              </>
            )}

            {erro && <p className="text-sm text-erro">{erro}</p>}

            <div className="mt-2 flex gap-3">
              <Button type="button" variante="secundario" onClick={onFechar}>
                Cancelar
              </Button>
              <Button type="submit" carregando={salvando}>
                {acao}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
