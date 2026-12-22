import { useState } from "react";
import Janela from "./Janela";
import Campo from "./Campo";
import Button from "./button";
import Seletor from "./Seletor";
import useEnvio from "../hooks/useEnvio";
import useMoeda from "../hooks/useMoeda";
import {
  registrarAtualizacao,
  registrarMovimento,
} from "../services/investimentos";
import {
  CLASSES,
  PREFIXO_META_DA_FAMILIA,
  abasDaClasse,
  aceitaMeta,
  ehCotas,
  podeSerReserva,
  qtd,
  quantoDaMetaNaAplicacao,
} from "../utils/investimentos";
import { problemaDoMovimento } from "../utils/formularios";
import { paraNumero } from "../utils/numero";
import { hojeISO } from "../utils/datas";
import { brl } from "../utils/moeda";
import { avisar } from "../utils/avisos";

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

// Botão e confirmação de cada aba (as abas de cada classe vêm de
// abasDaClasse), pelo modo da classe: "saldo" ou "cotas" (CLASSES)
const ACOES = {
  aporte: {
    saldo: ["Registrar aporte", "Aporte registrado"],
    cotas: ["Registrar compra", "Compra registrada"],
  },
  resgate: {
    saldo: ["Registrar resgate", "Resgate registrado"],
    cotas: ["Registrar venda", "Venda registrada"],
  },
  provento: {
    cotas: ["Registrar provento", "Provento registrado"],
  },
  atualizar: {
    saldo: ["Atualizar saldo", "Saldo atualizado"],
    cotas: ["Atualizar cotação", "Cotação atualizada"],
  },
};

// "Novo aporte": aporte, resgate, provento e atualização de saldo/cotação.
// Os campos mudam conforme a classe da aplicação escolhida.
// aplicacoes: ativas, já com a posição (valor, cotas...) | metas: calculadas
// metasDaFamilia: as metas da casa; o aporte para uma delas fica aqui, no
// espaço pessoal, e aponta para ela (meta_familia_id)
// inicial (opcional): { aplicacaoId, aba } para abrir já no lugar certo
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
  return (
    <Janela aberto={aberto} titulo="Novo aporte" onFechar={onFechar}>
      {aplicacoes.length === 0 ? (
        <p className="text-sm text-muda">
          Cadastre uma aplicação primeiro, em “Nova aplicação”.
        </p>
      ) : (
        <Formulario
          aplicacoes={aplicacoes}
          metas={metas}
          metasDaFamilia={metasDaFamilia}
          carteiras={carteiras}
          inicial={inicial}
          onFechar={onFechar}
          onSalvo={onSalvo}
        />
      )}
    </Janela>
  );
}

function Formulario({
  aplicacoes,
  metas,
  metasDaFamilia,
  carteiras,
  inicial,
  onFechar,
  onSalvo,
}) {
  // O que vem do banco some com o olho fechado (hooks/useMoeda.js); o total
  // calculado do que a pessoa digita continua com brl
  const moeda = useMoeda();
  const [form, setForm] = useState(() => vazio(inicial, aplicacoes));
  const { salvando, erro, setErro, enviar } = useEnvio();

  const apl = aplicacoes.find((a) => String(a.id) === form.aplicacao_id);
  const cotas = apl && ehCotas(apl.classe);
  const abas = apl ? abasDaClasse(apl.classe) : [];
  const aba = abas.some((a) => a.valor === form.aba) ? form.aba : "aporte";
  const [acao, feito] = (apl && ACOES[aba][CLASSES[apl.classe].modo]) ?? [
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
  const daCasa = escolhida.startsWith(PREFIXO_META_DA_FAMILIA);
  // No resgate, quanto da meta está nesta aplicação (o limite do resgate)
  const daMetaAqui = (escolha) => quantoDaMetaNaAplicacao(apl, escolha, metasOk);

  // Qualquer mudança (aba, aplicação, campo) apaga o erro antigo
  const set = (campos) => {
    setForm((p) => ({ ...p, ...campos }));
    setErro("");
  };
  const mudar = (e) => set({ [e.target.name]: e.target.value });

  function salvar(e) {
    e.preventDefault();
    // Com cotas (menos o provento), o valor é quantidade × preço
    const comCotas = cotas && aba !== "provento";
    const valor = comCotas ? totalCotas : paraNumero(form.valor);
    const problema = problemaDoMovimento(
      {
        aplicacao: apl,
        data: form.data,
        aba,
        cotas,
        novoValor: paraNumero(cotas ? form.preco : form.valor),
        valor,
        quantidade: q,
        preco: pr,
        carteiraId,
        limiteDaMeta:
          aba === "resgate" && escolhida ? daMetaAqui(escolhida) : null,
        daCasa,
      },
      moeda.brl,
    );
    if (problema) return setErro(problema);

    enviar(async () => {
      // Atualizar saldo / cotação: não mexe em conta
      if (aba === "atualizar") {
        const v = paraNumero(cotas ? form.preco : form.valor);
        await registrarAtualizacao({
          aplicacao_id: apl.id,
          data: form.data,
          ...(cotas ? { preco: v } : { saldo: v }),
        });
      } else {
        const rotulo = {
          aporte: cotas ? "Compra" : "Aporte",
          resgate: cotas ? "Venda" : "Resgate",
          provento: CLASSES[apl.classe].provento ?? "Provento",
        }[aba];
        await registrarMovimento({
          data: form.data,
          tipo: aba,
          valor,
          quantidade: comCotas ? q : null,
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
    });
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
              className="campo"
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
                className="campo"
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
                className="campo"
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
                    className="campo"
                  />
                </Campo>
                <Campo label={apl.classe === "cripto" ? "Quantidade" : "Cotas"}>
                  <input
                    name="quantidade"
                    inputMode="decimal"
                    placeholder="0"
                    value={form.quantidade}
                    onChange={mudar}
                    className="campo"
                  />
                </Campo>
                <Campo label="Preço (R$)">
                  <input
                    name="preco"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={form.preco}
                    onChange={mudar}
                    className="campo"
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
                  className="campo"
                />
              </Campo>
              <Campo label="Valor (R$)">
                <input
                  name="valor"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={form.valor}
                  onChange={mudar}
                  className="campo"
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
                        <option
                          key={m.id}
                          value={`${PREFIXO_META_DA_FAMILIA}${m.id}`}
                        >
                          {m.icone ? `${m.icone} ` : ""}
                          {m.nome}
                          {aba === "resgate"
                            ? ` · seus aportes aqui: ${moeda.brl(daMetaAqui(`${PREFIXO_META_DA_FAMILIA}${m.id}`))}`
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
  );
}
