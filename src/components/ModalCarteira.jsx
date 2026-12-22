import { useState } from "react";
import Janela from "./Janela";
import Campo from "./Campo";
import ConfirmarAcao from "./ConfirmarAcao";
import Button from "./button";
import useEnvio from "../hooks/useEnvio";
import { paraCampo, paraNumero } from "../utils/numero";
import { TIPOS_CARTEIRA } from "../utils/carteira";
import { problemaDaCarteira } from "../utils/formularios";
import {
  atualizarCarteira,
  cartoesPagosPelaCarteira,
  criarCarteira,
} from "../services/searchCards";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

// Formulário vazio (nova) ou preenchido com a carteira (edição)
const inicial = (carteira) => ({
  nome: carteira?.nome ?? "",
  tipo: carteira?.tipo ?? "conta_corrente",
  saldo_inicial:
    carteira?.saldo_inicial != null ? paraCampo(carteira.saldo_inicial) : "",
});

// carteira (opcional): quando vem, o modal edita essa carteira
export default function ModalCarteira({ aberto, onFechar, onSalvo, carteira }) {
  return (
    <Janela
      aberto={aberto}
      titulo={carteira ? "Editar carteira" : "Nova carteira"}
      onFechar={onFechar}
    >
      <Formulario
        key={carteira?.id ?? "nova"}
        carteira={carteira}
        onFechar={onFechar}
        onSalvo={onSalvo}
      />
    </Janela>
  );
}

function Formulario({ carteira, onFechar, onSalvo }) {
  const editando = !!carteira;
  const [form, setForm] = useState(() => inicial(carteira));
  // Desativar pede uma segunda confirmação
  const [confirmarDesativar, setConfirmarDesativar] = useState(false);
  const { salvando, erro, setErro, enviar } = useEnvio();

  const mudar = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  function salvar(e) {
    e.preventDefault();
    const saldo = paraNumero(form.saldo_inicial) ?? 0; // vazio = 0
    const problema = problemaDaCarteira({ nome: form.nome, saldo });
    if (problema) return setErro(problema);

    enviar(
      async () => {
        const campos = {
          nome: form.nome.trim(),
          tipo: form.tipo,
          saldo_inicial: saldo,
        };
        if (editando) await atualizarCarteira(carteira.id, campos);
        else await criarCarteira(campos);
        avisar(editando ? "Alterações salvas" : "Carteira criada");
        onSalvo?.();
        onFechar();
      },
      (err) =>
        mensagemDoErro(err, "salvar", {
          23505: "Já existe uma carteira com esse nome.",
        }),
    );
  }

  // Desativar: a carteira some da página, mas os lançamentos ficam.
  // Não deixa desativar se ela paga a fatura de algum cartão ativo.
  const desativar = () =>
    enviar(
      async () => {
        const cartoes = await cartoesPagosPelaCarteira(carteira.id);
        if (cartoes.length > 0) {
          setConfirmarDesativar(false);
          setErro(
            `Esta carteira paga a fatura de ${cartoes
              .map((c) => c.nome)
              .join(", ")}. Troque a carteira no cartão antes de desativar.`,
          );
          return;
        }
        await atualizarCarteira(carteira.id, { ativa: false });
        avisar("Carteira desativada");
        onSalvo?.();
        onFechar();
      },
      (err) => mensagemDoErro(err, "desativar"),
    );

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo label="Nome da carteira">
        <input
          name="nome"
          placeholder="Ex.: Santander"
          value={form.nome}
          onChange={mudar}
          required
          autoFocus
          className="campo"
        />
      </Campo>

      <Campo label="Tipo">
        <select
          name="tipo"
          value={form.tipo}
          onChange={mudar}
          className="campo"
        >
          {TIPOS_CARTEIRA.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.rotulo}
            </option>
          ))}
        </select>
      </Campo>

      <Campo
        label="Saldo inicial (R$)"
        dica="Quanto tinha nela antes do primeiro lançamento no app. O saldo atual é calculado a partir daqui."
      >
        <input
          name="saldo_inicial"
          inputMode="decimal"
          placeholder="0,00"
          value={form.saldo_inicial}
          onChange={mudar}
          className="campo"
        />
      </Campo>

      {erro && <p className="text-sm text-erro">{erro}</p>}

      {editando &&
        (confirmarDesativar ? (
          <ConfirmarAcao
            pergunta="Desativar esta carteira? Os lançamentos continuam."
            confirmar="Sim, desativar"
            onConfirmar={desativar}
            onCancelar={() => setConfirmarDesativar(false)}
            ocupado={salvando}
          />
        ) : (
          <button
            type="button"
            onClick={() => setConfirmarDesativar(true)}
            className="self-start text-sm font-medium text-erro hover:underline"
          >
            Desativar carteira
          </button>
        ))}

      <div className="mt-2 flex gap-3">
        <Button type="button" variante="secundario" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          {editando ? "Salvar alterações" : "Criar carteira"}
        </Button>
      </div>
    </form>
  );
}
