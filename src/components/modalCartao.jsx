import { useEffect, useState } from "react";
import Janela from "./Janela";
import Campo from "./Campo";
import ConfirmarAcao from "./ConfirmarAcao";
import Button from "./button";
import useEnvio from "../hooks/useEnvio";
import { paraCampo, paraNumero } from "../utils/numero";
import { paraDia, problemaDoCartao } from "../utils/formularios";
import {
  atualizarCartao,
  buscarCarteiras,
  criarCartao,
} from "../services/searchCards";
import { mensagemDoErro } from "../utils/erros";
import { avisar } from "../utils/avisos";

// Formulário vazio (novo) ou preenchido com o cartão (edição)
const inicial = (cartao) => ({
  nome: cartao?.nome ?? "",
  limite: cartao?.limite != null ? paraCampo(cartao.limite) : "",
  dia_fechamento: cartao?.dia_fechamento ?? "",
  dia_vencimento: cartao?.dia_vencimento ?? "",
  carteira_pagamento_id: cartao?.carteira_pagamento_id ?? "",
});

// cartao (opcional): quando vem, o modal edita esse cartão
export default function ModalCartao({ aberto, onFechar, onSalvo, cartao }) {
  return (
    <Janela
      aberto={aberto}
      titulo={cartao ? "Editar cartão" : "Novo cartão"}
      onFechar={onFechar}
    >
      <Formulario
        key={cartao?.id ?? "novo"}
        cartao={cartao}
        onFechar={onFechar}
        onSalvo={onSalvo}
      />
    </Janela>
  );
}

function Formulario({ cartao, onFechar, onSalvo }) {
  const editando = !!cartao;
  const [form, setForm] = useState(() => inicial(cartao));
  // Desativar pede uma segunda confirmação
  const [confirmarDesativar, setConfirmarDesativar] = useState(false);
  const [carteiras, setCarteiras] = useState([]);
  const { salvando, erro, setErro, enviar } = useEnvio();

  useEffect(() => {
    buscarCarteiras().then(setCarteiras).catch(console.error);
  }, []);

  const mudar = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  function salvar(e) {
    e.preventDefault();
    const limite = paraNumero(form.limite);
    const fechamento = paraDia(form.dia_fechamento);
    const vencimento = paraDia(form.dia_vencimento);
    const problema = problemaDoCartao({
      nome: form.nome,
      limite,
      fechamento,
      vencimento,
    });
    if (problema) return setErro(problema);

    enviar(
      async () => {
        const campos = {
          nome: form.nome.trim(),
          limite,
          dia_fechamento: fechamento,
          dia_vencimento: vencimento,
          carteira_pagamento_id: form.carteira_pagamento_id
            ? Number(form.carteira_pagamento_id)
            : null,
        };
        if (editando) await atualizarCartao(cartao.id, campos);
        else await criarCartao(campos);
        avisar(editando ? "Alterações salvas" : "Cartão criado");
        onSalvo?.();
        onFechar();
      },
      (err) =>
        mensagemDoErro(err, "salvar", {
          23505: "Já existe um cartão com esse nome.",
        }),
    );
  }

  // Desativar: o cartão some da carteira, mas o histórico de compras fica
  const desativar = () =>
    enviar(
      async () => {
        await atualizarCartao(cartao.id, { ativo: false });
        avisar("Cartão desativado");
        onSalvo?.();
        onFechar();
      },
      (err) => mensagemDoErro(err, "desativar"),
    );

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo label="Nome do cartão">
        <input
          name="nome"
          placeholder="Ex.: Santander Free"
          value={form.nome}
          onChange={mudar}
          required
          autoFocus
          className="campo"
        />
      </Campo>

      <Campo label="Limite (R$)">
        <input
          name="limite"
          inputMode="decimal"
          placeholder="0,00"
          value={form.limite}
          onChange={mudar}
          className="campo"
        />
      </Campo>

      <div className="grid grid-cols-2 items-start gap-3">
        <Campo label="Fecha no dia">
          <input
            type="number"
            name="dia_fechamento"
            min={1}
            max={31}
            value={form.dia_fechamento}
            onChange={mudar}
            required
            className="campo"
          />
        </Campo>
        <Campo label="Vence no dia">
          <input
            type="number"
            name="dia_vencimento"
            min={1}
            max={31}
            value={form.dia_vencimento}
            onChange={mudar}
            required
            className="campo"
          />
        </Campo>
      </div>

      <Campo label="Fatura paga com">
        <select
          name="carteira_pagamento_id"
          value={form.carteira_pagamento_id}
          onChange={mudar}
          className="campo"
        >
          <option value="">Escolher depois</option>
          {carteiras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </Campo>

      {erro && <p className="text-sm text-erro">{erro}</p>}

      {editando &&
        (confirmarDesativar ? (
          <ConfirmarAcao
            pergunta="Desativar este cartão? O histórico continua salvo."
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
            Desativar cartão
          </button>
        ))}

      <div className="mt-2 flex gap-3">
        <Button type="button" variante="secundario" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          {editando ? "Salvar alterações" : "Criar cartão"}
        </Button>
      </div>
    </form>
  );
}
