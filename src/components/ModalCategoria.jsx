import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import Janela from "./Janela";
import Campo from "./Campo";
import ConfirmarAcao from "./ConfirmarAcao";
import Button from "./button";
import useEnvio from "../hooks/useEnvio";
import { atualizarCategoria, criarCategoria } from "../services/searchCategory";
import {
  CLASSIFICACOES,
  CLASSES_DE_SAIDA,
  classificacaoDe,
} from "../utils/categorias";
import { camposDaCategoria, problemaDaCategoria } from "../utils/formularios";
import { mensagemDaCategoria } from "../utils/orcamento";
import { avisar } from "../utils/avisos";

const inicial = (categoria) => ({
  nome: categoria?.nome ?? "",
  classificacao: categoria ? classificacaoDe(categoria) : "essencial",
  privada: categoria?.privada ?? false,
});

// categoria (opcional): quando vem, o modal edita essa categoria
export default function ModalCategoria({
  aberto,
  onFechar,
  onSalvo,
  categoria,
}) {
  return (
    <Janela
      aberto={aberto}
      titulo={categoria ? "Editar categoria" : "Nova categoria"}
      onFechar={onFechar}
    >
      <Formulario
        key={categoria?.id ?? "nova"}
        categoria={categoria}
        onFechar={onFechar}
        onSalvo={onSalvo}
      />
    </Janela>
  );
}

function Formulario({ categoria, onFechar, onSalvo }) {
  const editando = !!categoria;
  // Os espaços vêm de pages/home.jsx. Na Família só há categorias de saída,
  // e nenhuma é privada (os gastos vêm das categorias pessoais divididas,
  // supabase/familia-janela-migracao.sql)
  const naFamilia = !!useOutletContext()?.naFamilia;
  const [form, setForm] = useState(() => inicial(categoria));
  const [confirmarDesativar, setConfirmarDesativar] = useState(false);
  const { salvando, erro, setErro, enviar } = useEnvio();

  const mudar = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((p) => ({ ...p, [name]: type === "checkbox" ? checked : value }));
  };

  const gravar = (campos, aviso) =>
    enviar(async () => {
      if (editando) await atualizarCategoria(categoria.id, campos);
      else await criarCategoria(campos);
      avisar(aviso ?? (editando ? "Alterações salvas" : "Categoria criada"));
      onSalvo?.();
      onFechar();
    }, mensagemDaCategoria);

  function salvar(e) {
    e.preventDefault();
    const problema = problemaDaCategoria(form.nome);
    if (problema) return setErro(problema);
    gravar(camposDaCategoria(form));
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo label="Nome">
        <input
          name="nome"
          placeholder="Ex.: Academia"
          value={form.nome}
          onChange={mudar}
          required
          autoFocus
          className="campo"
        />
      </Campo>

      <Campo
        label="Classificação"
        dica="Fixo: não muda de mês para mês. Essencial: precisa, mas o valor varia. Supérfluo: dá para cortar."
      >
        <select
          name="classificacao"
          value={form.classificacao}
          onChange={mudar}
          className="campo"
        >
          {(naFamilia ? CLASSES_DE_SAIDA : CLASSIFICACOES).map((c) => (
            <option key={c.valor} value={c.valor}>
              {c.rotulo}
            </option>
          ))}
        </select>
      </Campo>

      {!naFamilia && (
        <label className="flex cursor-pointer items-start gap-2 text-sm text-grafite">
          <input
            type="checkbox"
            name="privada"
            checked={form.privada}
            onChange={mudar}
            className="mt-0.5 size-4 accent-ardosia"
          />
          <span>
            Categoria privada
            <span className="block text-xs text-muda">
              Os lançamentos dela ficam só com você, e ela não pode ser
              dividida com a Família.
            </span>
          </span>
        </label>
      )}

      {erro && <p className="text-sm text-erro">{erro}</p>}

      {editando &&
        (!categoria.ativa ? (
          <button
            type="button"
            onClick={() => gravar({ ativa: true }, "Categoria reativada")}
            disabled={salvando}
            className="self-start text-sm font-medium text-secundaria hover:underline"
          >
            Reativar categoria
          </button>
        ) : confirmarDesativar ? (
          <ConfirmarAcao
            pergunta="Desativar? Os lançamentos antigos continuam com ela."
            confirmar="Sim, desativar"
            onConfirmar={() => gravar({ ativa: false }, "Categoria desativada")}
            onCancelar={() => setConfirmarDesativar(false)}
            ocupado={salvando}
          />
        ) : (
          <button
            type="button"
            onClick={() => setConfirmarDesativar(true)}
            className="self-start text-sm font-medium text-erro hover:underline"
          >
            Desativar categoria
          </button>
        ))}

      <div className="mt-2 flex gap-3">
        <Button type="button" variante="secundario" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          {editando ? "Salvar alterações" : "Criar categoria"}
        </Button>
      </div>
    </form>
  );
}
