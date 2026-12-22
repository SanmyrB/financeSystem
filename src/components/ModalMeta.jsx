import { useState } from "react";
import Janela from "./Janela";
import Campo from "./Campo";
import ConfirmarAcao from "./ConfirmarAcao";
import Button from "./button";
import Seletor from "./Seletor";
import useEnvio from "../hooks/useEnvio";
import useMoeda from "../hooks/useMoeda";
import { atualizarMeta, criarMeta } from "../services/investimentos";
import { paraCampo, paraNumero } from "../utils/numero";
import { nomeDoMes } from "../utils/datas";
import { maiuscula } from "../utils/texto";
import { MESES_DA_RESERVA } from "../utils/investimentos";
import {
  MESES_GUARDADOS_NA_RESERVA,
  problemaDaMeta,
} from "../utils/formularios";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

// Meses do prazo: { valor: "01".."12", nome: "Janeiro".."Dezembro" }
const MESES = Array.from({ length: 12 }, (_, i) => {
  const valor = String(i + 1).padStart(2, "0");
  return { valor, nome: maiuscula(nomeDoMes(`2000-${valor}`)) };
});

const ICONES = ["🛟", "✈️", "🚗", "🏠", "🎓", "💍", "🎁", "💻", "🩺", "🌴"];

// Anos do prazo: deste ano até +15
const ANOS_DO_PRAZO = 16;

const inicial = (m, podeReserva) => ({
  tipo: m?.tipo ?? (podeReserva ? "reserva" : "valor"),
  nome: m?.nome ?? (podeReserva ? "Reserva de emergência" : ""),
  icone: m?.icone ?? (podeReserva ? "🛟" : "✈️"),
  valor_alvo: m?.valor_alvo != null ? paraCampo(m.valor_alvo) : "",
  meses_reserva: String(m?.meses_reserva ?? 6),
  prazo_mes: m?.prazo ? m.prazo.slice(5, 7) : "", // "01".."12"
  prazo_ano: m?.prazo ? m.prazo.slice(0, 4) : "",
});

// Nova meta ou edição. Reserva de emergência: alvo = meses × gasto médio
// (gasto vem calculado da página). Só uma reserva ativa por vez.
// semReserva: a Família (components/MetasDaFamilia.jsx), onde toda meta é
// de valor fixo
export default function ModalMeta({
  aberto,
  onFechar,
  onSalvo,
  meta,
  temReserva,
  gasto,
  semReserva = false,
}) {
  return (
    <Janela
      aberto={aberto}
      titulo={meta ? "Editar meta" : "Nova meta"}
      onFechar={onFechar}
    >
      <Formulario
        key={meta?.id ?? "nova"}
        meta={meta}
        temReserva={temReserva}
        gasto={gasto}
        semReserva={semReserva}
        onFechar={onFechar}
        onSalvo={onSalvo}
      />
    </Janela>
  );
}

function Formulario({ meta, temReserva, gasto, semReserva, onFechar, onSalvo }) {
  // O gasto médio vem do banco: some com o olho fechado (hooks/useMoeda.js)
  const { brl } = useMoeda();
  const editando = !!meta;
  // O tipo se escolhe só ao criar, e só onde existe reserva
  const escolheTipo = !editando && !semReserva;
  const podeReserva =
    !semReserva && (editando ? meta.tipo === "reserva" : !temReserva);
  const [form, setForm] = useState(() => inicial(meta, podeReserva));
  const [confirmar, setConfirmar] = useState(false);
  const { salvando, erro, setErro, enviar } = useEnvio();

  const reserva = form.tipo === "reserva";
  const meses = Number(form.meses_reserva);
  const mudar = (e) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  // Mantém o ano salvo, se for anterior a este
  const anoAtual = new Date().getFullYear();
  const anos = Array.from({ length: ANOS_DO_PRAZO }, (_, i) =>
    String(anoAtual + i),
  );
  if (form.prazo_ano && !anos.includes(form.prazo_ano))
    anos.unshift(form.prazo_ano);
  const temPrazo = !!(form.prazo_mes || form.prazo_ano);

  function salvar(e) {
    e.preventDefault();
    const alvo = paraNumero(form.valor_alvo);
    const problema = problemaDaMeta({
      nome: form.nome,
      reserva,
      alvo,
      meses,
      prazoMes: form.prazo_mes,
      prazoAno: form.prazo_ano,
    });
    if (problema) return setErro(problema);

    const campos = {
      nome: form.nome.trim(),
      icone: form.icone || null,
      tipo: form.tipo,
      valor_alvo: reserva ? null : alvo,
      meses_reserva: reserva ? meses : null,
      prazo: form.prazo_mes ? `${form.prazo_ano}-${form.prazo_mes}-01` : null,
    };
    enviar(
      async () => {
        if (editando) await atualizarMeta(meta.id, campos);
        else await criarMeta(campos);
        avisar(editando ? "Alterações salvas" : "Meta criada");
        onSalvo?.();
        onFechar();
      },
      (err) =>
        mensagemDoErro(err, "salvar", {
          23505:
            'Já existe uma meta com esse nome, talvez encerrada. As encerradas ficam em "Metas encerradas", no fim da página, e podem ser reativadas. Ou use outro nome.',
        }),
    );
  }

  const encerrar = () =>
    enviar(async () => {
      await atualizarMeta(meta.id, { ativa: false });
      avisar("Meta encerrada");
      onSalvo?.();
      onFechar();
    });

  const alternador = (ativo) =>
    `rounded-lg px-2 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
      ativo ? "bg-ardosia text-cartao" : "text-muda hover:text-ardosia"
    }`;

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      {editando ? (
        <p className="text-sm text-muda">
          Tipo:{" "}
          <span className="font-medium text-grafite">
            {reserva ? "Reserva de emergência" : "Valor fixo"}
          </span>{" "}
          (não muda depois de criada)
        </p>
      ) : (
        escolheTipo && (
          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-superficie p-1">
              <button
                type="button"
                className={alternador(!reserva)}
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    tipo: "valor",
                    nome: p.nome === "Reserva de emergência" ? "" : p.nome,
                    icone: p.icone === "🛟" ? "✈️" : p.icone,
                  }))
                }
              >
                Valor fixo
              </button>
              <button
                type="button"
                disabled={!podeReserva}
                className={alternador(reserva)}
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    tipo: "reserva",
                    nome: p.nome || "Reserva de emergência",
                    icone: "🛟",
                  }))
                }
              >
                Reserva de emergência
              </button>
            </div>
            {!podeReserva && (
              <span className="text-sm text-muda">
                Você já tem uma reserva de emergência ativa. Para criar outra,
                encerre a atual.
              </span>
            )}
          </div>
        )
      )}

      <Campo label="Ícone">
        <div
          className="flex flex-wrap gap-1.5"
          role="radiogroup"
          aria-label="Ícone"
        >
          {ICONES.map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={form.icone === i}
              onClick={() => setForm((p) => ({ ...p, icone: i }))}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border text-lg transition ${
                form.icone === i
                  ? "border-ardosia bg-celeste/40"
                  : "border-borda hover:border-ardosia"
              }`}
            >
              {i}
            </button>
          ))}
        </div>
      </Campo>

      <Campo label="Nome">
        <input
          name="nome"
          value={form.nome}
          onChange={mudar}
          required
          autoFocus
          className="campo"
        />
      </Campo>

      {reserva ? (
        <>
          <Campo label="Quantos meses de gasto guardar">
            <input
              type="number"
              name="meses_reserva"
              min={MESES_GUARDADOS_NA_RESERVA.min}
              max={MESES_GUARDADOS_NA_RESERVA.max}
              value={form.meses_reserva}
              onChange={mudar}
              className="campo"
            />
          </Campo>
          <div className="flex flex-col gap-1 rounded-xl bg-nevoa p-3 text-sm">
            {gasto?.media ? (
              <>
                <div className="flex justify-between">
                  <span className="text-muda">
                    Gasto médio ({gasto.qtdMeses}{" "}
                    {gasto.qtdMeses === 1 ? "mês fechado" : "meses fechados"}
                    )
                  </span>
                  <span className="tabular-nums">{brl(gasto.media)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muda">
                    Alvo hoje ({meses || 0} × {brl(gasto.media)})
                  </span>
                  <span className="font-semibold tabular-nums">
                    {brl((meses || 0) * gasto.media)}
                  </span>
                </div>
              </>
            ) : (
              <span className="text-muda">
                Ainda não há mês fechado com gastos para calcular o alvo.
              </span>
            )}
            <p className="mt-1 text-sm text-muda">
              Inclui o que foi pago com VA/VR/VT. O alvo se recalcula todo
              mês, com a média dos últimos {MESES_DA_RESERVA} meses fechados.
            </p>
          </div>
        </>
      ) : (
        <Campo label="Valor da meta (R$)">
          <input
            name="valor_alvo"
            inputMode="decimal"
            placeholder="0,00"
            value={form.valor_alvo}
            onChange={mudar}
            className="campo"
          />
        </Campo>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-grafite">
            Prazo (opcional)
          </span>
          {temPrazo && (
            <button
              type="button"
              onClick={() =>
                setForm((p) => ({ ...p, prazo_mes: "", prazo_ano: "" }))
              }
              className="text-xs font-medium text-secundaria hover:underline"
            >
              Tirar prazo
            </button>
          )}
        </div>
        <div className="grid grid-cols-[1fr_8rem] gap-2">
          <Seletor
            name="prazo_mes"
            value={form.prazo_mes}
            onChange={mudar}
            aria-label="Mês do prazo"
          >
            <option value="">Sem prazo</option>
            {MESES.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.nome}
              </option>
            ))}
          </Seletor>
          <Seletor
            name="prazo_ano"
            value={form.prazo_ano}
            onChange={mudar}
            aria-label="Ano do prazo"
          >
            <option value="">Ano</option>
            {anos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Seletor>
        </div>
        <span className="text-sm text-muda">
          Com prazo, a meta sugere quanto aportar por mês e entra no orçado
          de Investimentos.
        </span>
      </div>

      {erro && <p className="text-sm text-erro">{erro}</p>}

      {confirmar && (
        <ConfirmarAcao
          pergunta="Encerrar a meta? O dinheiro continua nas aplicações."
          confirmar="Sim, encerrar"
          onConfirmar={encerrar}
          onCancelar={() => setConfirmar(false)}
          ocupado={salvando}
        />
      )}

      <div className="mt-2 flex gap-3">
        {editando && (
          <Button
            type="button"
            variante="perigo"
            onClick={() => setConfirmar(true)}
            disabled={confirmar || salvando}
          >
            Encerrar meta
          </Button>
        )}
        <Button type="button" variante="secundario" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          {editando ? "Salvar alterações" : "Criar meta"}
        </Button>
      </div>
    </form>
  );
}
