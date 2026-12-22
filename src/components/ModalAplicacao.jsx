import { useState } from "react";
import Janela from "./Janela";
import Campo from "./Campo";
import ConfirmarAcao from "./ConfirmarAcao";
import Button from "./button";
import Seletor from "./Seletor";
import useEnvio from "../hooks/useEnvio";
import { atualizarAplicacao, criarAplicacao } from "../services/investimentos";
import {
  CLASSES,
  LIQUIDEZ,
  ORDEM_CLASSES,
  ehCotas,
  podeSerReserva,
} from "../utils/investimentos";
import { avisar } from "../utils/avisos";

const inicial = (a) => ({
  classe: a?.classe ?? "renda_fixa",
  nome: a?.nome ?? "",
  codigo: a?.codigo ?? "",
  instituicao: a?.instituicao ?? "",
  rentabilidade: a?.rentabilidade ?? "",
  liquidez: a?.liquidez ?? "diaria",
  vencimento: a?.vencimento ?? "",
});

// Nova aplicação ou edição (aplicacao vem preenchida).
// A classe não muda depois de criada: ela define como os movimentos são lidos.
export default function ModalAplicacao({
  aberto,
  onFechar,
  onSalvo,
  aplicacao,
}) {
  return (
    <Janela
      aberto={aberto}
      titulo={aplicacao ? "Editar aplicação" : "Nova aplicação"}
      onFechar={onFechar}
    >
      <Formulario
        key={aplicacao?.id ?? "nova"}
        aplicacao={aplicacao}
        onFechar={onFechar}
        onSalvo={onSalvo}
      />
    </Janela>
  );
}

function Formulario({ aplicacao, onFechar, onSalvo }) {
  const editando = !!aplicacao;
  const [form, setForm] = useState(() => inicial(aplicacao));
  const [confirmar, setConfirmar] = useState(false);
  const { salvando, erro, setErro, enviar } = useEnvio();

  const cotas = ehCotas(form.classe);
  const mudar = (e) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  function salvar(e) {
    e.preventDefault();
    if (!form.nome.trim()) return setErro("Dê um nome para a aplicação.");
    const limpo = (v) => (v.trim() ? v.trim() : null);
    const campos = {
      nome: form.nome.trim(),
      codigo: cotas ? (limpo(form.codigo)?.toUpperCase() ?? null) : null,
      instituicao: limpo(form.instituicao),
      rentabilidade: cotas ? null : limpo(form.rentabilidade),
      liquidez: cotas ? null : form.liquidez,
      vencimento:
        form.classe === "renda_fixa" && form.vencimento
          ? form.vencimento
          : null,
    };
    enviar(async () => {
      if (editando) await atualizarAplicacao(aplicacao.id, campos);
      else await criarAplicacao({ ...campos, classe: form.classe });
      avisar(editando ? "Alterações salvas" : "Aplicação criada");
      onSalvo?.();
      onFechar();
    });
  }

  // Desativa (ativa) ou reativa (já desativada, mas ainda com dinheiro)
  const inativa = editando && aplicacao.ativa === false;
  const mudarAtiva = () =>
    enviar(async () => {
      await atualizarAplicacao(aplicacao.id, { ativa: inativa });
      avisar(inativa ? "Aplicação reativada" : "Aplicação desativada");
      onSalvo?.();
      onFechar();
    });

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo
        label="Classe"
        dica={editando ? "A classe não muda depois de criada." : null}
      >
        <div className="grid grid-cols-3 gap-1.5">
          {ORDEM_CLASSES.map((c) => (
            <button
              key={c}
              type="button"
              disabled={editando}
              onClick={() => setForm((p) => ({ ...p, classe: c }))}
              className={`rounded-lg border px-2 py-2 text-sm transition disabled:cursor-not-allowed ${
                form.classe === c
                  ? "border-ardosia bg-ardosia font-semibold text-cartao"
                  : "border-borda text-grafite hover:border-ardosia disabled:opacity-40"
              }`}
            >
              {CLASSES[c].rotulo}
            </button>
          ))}
        </div>
      </Campo>

      <div
        className={`grid gap-3 ${cotas ? "grid-cols-[8rem_1fr]" : "grid-cols-1"}`}
      >
        {cotas && (
          <Campo label="Código">
            <input
              name="codigo"
              placeholder={form.classe === "cripto" ? "BTC" : "MXRF11"}
              value={form.codigo}
              onChange={mudar}
              className="campo"
            />
          </Campo>
        )}
        <Campo label="Nome">
          <input
            name="nome"
            placeholder={cotas ? "Ex.: Maxi Renda" : "Ex.: CDB Santander"}
            value={form.nome}
            onChange={mudar}
            required
            autoFocus
            className="campo"
          />
        </Campo>
      </div>

      <Campo label={cotas ? "Corretora / exchange" : "Banco / instituição"}>
        <input
          name="instituicao"
          placeholder={cotas ? "Ex.: Nu Invest" : "Ex.: Santander"}
          value={form.instituicao}
          onChange={mudar}
          className="campo"
        />
      </Campo>

      {!cotas && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Rentabilidade">
              <input
                name="rentabilidade"
                placeholder="100% do CDI"
                value={form.rentabilidade}
                onChange={mudar}
                className="campo"
              />
            </Campo>
            <Campo label="Liquidez">
              <Seletor
                name="liquidez"
                value={form.liquidez}
                onChange={mudar}
              >
                {Object.entries(LIQUIDEZ).map(([v, r]) => (
                  <option key={v} value={v}>
                    {r}
                  </option>
                ))}
              </Seletor>
            </Campo>
          </div>
          {form.classe === "renda_fixa" && (
            <Campo label="Vencimento (opcional)">
              <input
                type="date"
                name="vencimento"
                value={form.vencimento}
                onChange={mudar}
                className="campo"
              />
            </Campo>
          )}
          <p className="rounded-lg bg-nevoa px-3 py-2 text-sm text-muda">
            {podeSerReserva(form)
              ? "🛟 Pode guardar a reserva de emergência (renda fixa com liquidez diária ou D+1)."
              : "Não entra na reserva de emergência: ela só aceita renda fixa com liquidez diária ou D+1."}
          </p>
        </>
      )}
      {cotas && (
        <p className="text-sm text-muda">
          Cotas e preço médio vêm das compras que você lançar em “Novo
          aporte”. Renda variável não entra em metas.
        </p>
      )}

      {erro && <p className="text-sm text-erro">{erro}</p>}

      {confirmar && (
        <ConfirmarAcao
          pergunta="Desativar? Ela some da página quando não tiver mais dinheiro nela."
          confirmar="Sim, desativar"
          onConfirmar={mudarAtiva}
          onCancelar={() => setConfirmar(false)}
          ocupado={salvando}
        />
      )}

      <div className="mt-2 flex gap-3">
        {editando && inativa && (
          <Button
            type="button"
            variante="fantasma"
            onClick={mudarAtiva}
            disabled={salvando}
            className="border border-ardosia"
          >
            Reativar
          </Button>
        )}
        {editando && !inativa && (
          <Button
            type="button"
            variante="perigo"
            onClick={() => setConfirmar(true)}
            disabled={confirmar || salvando}
          >
            Desativar
          </Button>
        )}
        <Button type="button" variante="secundario" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          {editando ? "Salvar alterações" : "Criar aplicação"}
        </Button>
      </div>
    </form>
  );
}
