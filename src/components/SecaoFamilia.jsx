import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Check, Copy, Crown, Pencil, Users, X } from "lucide-react";
import Button from "./button";
import Input from "./input";
import Esqueleto from "./Esqueleto";
import FaixaDeErro from "./FaixaDeErro";
import DivisaoDaCasa from "./DivisaoDaCasa";
import CategoriasDivididas from "./CategoriasDivididas";
import { CasalDeJoaoDeBarro } from "./Gravuras";
import useAcao from "../hooks/useAcao";
import useCopiar from "../hooks/useCopiar";
import useLeitura from "../hooks/useLeitura";
import useMoeda from "../hooks/useMoeda";
import { fraseDoSaldo, saldoPorPar, temSaldoEmAberto } from "../utils/divisao";
import { diaMesDoMomento } from "../utils/datas";
import { LIMITE_DA_FAMILIA } from "../utils/familia";
import { mensagemDoErro } from "../utils/erros";
import {
  criarFamilia,
  mensagemFamilia,
  renomearFamilia,
  sairDaFamilia,
} from "../services/familia";
import {
  buscarConviteAtivo,
  cancelarConvite,
  criarConvite,
  linkDoConvite,
} from "../services/convite";
import { buscarDadosDoSaldo } from "../services/saldoDaCasa";

// O saldo da casa de quem vai sair (MODELO-DO-ACERTO.md). Sem divisão
// combinada não há saldo para mostrar. Se a leitura falhar, a tela diz que
// o saldo não foi lido: dá para sair do mesmo jeito, mas sem achar que
// está tudo em dia.
function SaldoDeQuemSai({ familia }) {
  const { brl } = useMoeda();
  const { dados, esperando, erro } = useLeitura(buscarDadosDoSaldo, [
    familia.id,
  ]);
  const saldo = useMemo(
    () => (dados ? saldoPorPar(dados, familia.membros) : null),
    [dados, familia.membros],
  );

  if (esperando) return <Esqueleto className="h-5 w-64" />;
  if (erro)
    return (
      <p className="text-erro">
        {mensagemDoErro(erro, "carregar o saldo da casa")}
      </p>
    );
  if (!saldo.temDivisao) return null;
  if (!temSaldoEmAberto(saldo)) return <p>{fraseDoSaldo(saldo, brl)}</p>;
  return (
    <p>
      <strong>{fraseDoSaldo(saldo, brl)}</strong> Se quiserem fazer isso
      antes, registrem o acerto no Início da Família. Depois que você sair,
      esse saldo continua na conta de quem fica, como “Quem saiu da Família”.
    </p>
  );
}

// Confirmação de "Sair da Família", com o saldo da casa de quem sai
function ConfirmarSaida({ familia, saindo, onCancelar, onSair }) {
  const sozinho = familia.membros.length === 1;

  return (
    <div
      role="alertdialog"
      aria-labelledby="sair-titulo"
      className="flex flex-col gap-3 rounded-xl border border-erro/40 bg-erro-fundo/40 p-4 text-sm text-grafite"
    >
      <p id="sair-titulo" className="font-semibold">
        Sair da {familia.nome}?
      </p>
      {sozinho ? (
        <p>
          Você é a única pessoa na {familia.nome}. Ao sair, ela é apagada, com
          as metas, o orçamento e os acertos. Os seus lançamentos continuam no
          seu espaço pessoal.
        </p>
      ) : (
        <>
          <SaldoDeQuemSai familia={familia} />
          <p>
            Os seus gastos deixam de aparecer na Família e as suas categorias
            deixam de ser divididas. Nada é apagado do seu espaço pessoal. Para
            voltar, alguém precisa convidar você de novo.
          </p>
        </>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variante="secundario"
          onClick={onCancelar}
          className="!w-auto"
        >
          Cancelar
        </Button>
        <Button
          type="button"
          variante="perigoCheio"
          onClick={onSair}
          carregando={saindo}
          className="!w-auto"
        >
          {sozinho ? "Sair e apagar a Família" : "Sair da Família"}
        </Button>
      </div>
    </div>
  );
}

// Ainda sem Família: o nome e o botão de criar. Ao criar, services/familia.js
// avisa a mudança e os espaços (useEspacos) trazem a Família nova.
function CriarFamilia() {
  const { ocupado, erro, executar } = useAcao(mensagemFamilia);
  const [nome, setNome] = useState("Família");

  const criar = (e) => {
    e.preventDefault();
    executar("criar", () => criarFamilia(nome));
  };

  return (
    <>
      <FaixaDeErro>{erro}</FaixaDeErro>
      <form onSubmit={criar} className="flex max-w-xl flex-col gap-3">
        <Input
          label="Nome da Família"
          value={nome}
          maxLength={60}
          onChange={(e) => setNome(e.target.value)}
        />
        <Button type="submit" carregando={ocupado === "criar"}>
          Criar a Família
        </Button>
        <p className="text-sm text-muda">
          Vem com as categorias do orçamento da casa. Depois, convide quem
          mora com você e escolha as categorias que vão dividir.
        </p>
      </form>
    </>
  );
}

// A Família que já existe: nome, pessoas, convite, o que cada um divide, a
// divisão dos gastos e a saída. Monta de novo quando muda de Família (key),
// então o convite lido é sempre o desta.
function PainelDaFamilia({ familia }) {
  const { ocupado, erro, setErro, executar } = useAcao(mensagemFamilia);
  const { copiado, copiar } = useCopiar();
  // O link ainda válido (null: nenhum)
  const [convite, setConvite] = useState(null);
  const [nomeNovo, setNomeNovo] = useState(familia.nome);
  const [editando, setEditando] = useState(false);
  const [saindo, setSaindo] = useState(false); // confirmação aberta

  useEffect(() => {
    let ativo = true;
    buscarConviteAtivo(familia.id)
      .then((lido) => ativo && setConvite(lido))
      .catch((err) => {
        console.error(err);
        if (ativo) setErro(mensagemFamilia(err));
      });
    return () => {
      ativo = false;
    };
  }, [familia.id, setErro]);

  const renomear = (e) => {
    e.preventDefault();
    executar("renomear", async () => {
      await renomearFamilia(familia.id, nomeNovo);
      setEditando(false);
    });
  };

  const convidar = () =>
    executar("convidar", async () =>
      setConvite(await criarConvite(familia.id)),
    );

  const cancelar = () =>
    executar("cancelar", async () => {
      await cancelarConvite(convite.codigo);
      setConvite(null);
    });

  const sair = () =>
    executar("sair", async () => {
      await sairDaFamilia(familia.id);
      setSaindo(false);
    });

  const link = convite ? linkDoConvite(convite.codigo) : "";
  const textoWhats = encodeURIComponent(
    `Vamos organizar as finanças da casa juntos no A Par? Entre por este link: ${link}`,
  );

  async function copiarLink() {
    try {
      await copiar(link);
    } catch {
      setErro("Não foi possível copiar. Selecione o link e copie.");
    }
  }

  return (
    <>
      <FaixaDeErro>{erro}</FaixaDeErro>

      {/* ---------- Nome ---------- */}
      {editando ? (
        <form onSubmit={renomear} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Input
              label="Nome da Família"
              value={nomeNovo}
              maxLength={60}
              onChange={(e) => setNomeNovo(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            className="!w-auto"
            carregando={ocupado === "renomear"}
          >
            Salvar nome
          </Button>
          <button
            type="button"
            onClick={() => setEditando(false)}
            aria-label="Cancelar"
            className="mb-1.5 rounded-full p-2 text-muda transition hover:bg-nevoa"
          >
            <X size={18} />
          </button>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold text-grafite">{familia.nome}</p>
          <button
            type="button"
            onClick={() => {
              setNomeNovo(familia.nome);
              setEditando(true);
            }}
            aria-label="Renomear a Família"
            className="rounded-full p-2 text-muda transition hover:bg-nevoa hover:text-ardosia"
          >
            <Pencil size={16} />
          </button>
        </div>
      )}

      {/* ---------- Pessoas e convite, lado a lado ---------- */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="font-sans text-sm font-semibold text-grafite">
            Quem está na Família
          </h3>
          <ul className="divide-y divide-borda/40 rounded-xl border border-borda/50">
            {familia.membros.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
              >
                <span className="truncate">
                  {m.nome}
                  {m.eu && <span className="text-muda"> (você)</span>}
                </span>
                {m.papel === "dono" && (
                  <span
                    className="flex shrink-0 items-center gap-1 text-xs text-muda"
                    title="Criou a Família"
                  >
                    <Crown size={14} aria-hidden /> criou
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* ---------- Convite ---------- */}
        <div className="flex flex-col gap-2">
          <h3 className="font-sans text-sm font-semibold text-grafite">
            Convidar mais alguém
          </h3>
          {convite ? (
            <div className="flex flex-col gap-2 rounded-xl bg-superficie p-4">
              <p className="text-sm font-medium text-grafite">
                Link de convite{" "}
                <span className="font-normal text-muda">
                  · vale até {diaMesDoMomento(convite.expira_em)}, para uma
                  pessoa
                </span>
              </p>
              <input
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
                aria-label="Link de convite"
                className="w-full rounded-lg border border-borda bg-cartao px-3 py-2 text-xs text-grafite"
              />
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variante="secundario"
                  onClick={copiarLink}
                  icon={copiado ? <Check size={16} /> : <Copy size={16} />}
                >
                  {copiado ? "Copiado" : "Copiar"}
                </Button>
                <a
                  href={`https://wa.me/?text=${textoWhats}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center rounded-lg bg-ardosia px-4 py-2.5 font-semibold text-cartao transition hover:bg-ardosia-forte focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60"
                >
                  WhatsApp
                </a>
              </div>
              <Button
                variante="fantasma"
                onClick={cancelar}
                carregando={ocupado === "cancelar"}
              >
                Cancelar este link
              </Button>
            </div>
          ) : familia.membros.length < LIMITE_DA_FAMILIA ? (
            <Button onClick={convidar} carregando={ocupado === "convidar"}>
              Convidar alguém
            </Button>
          ) : (
            <p className="text-sm text-muda">
              A Família está com o máximo de {LIMITE_DA_FAMILIA} pessoas.
            </p>
          )}
        </div>
      </div>

      {/* ---------- O que eu divido (modelo 2) ---------- */}
      <CategoriasDivididas familia={familia} />

      {/* ---------- Divisão dos gastos da casa ---------- */}
      <DivisaoDaCasa familia={familia} />

      <p className="text-sm text-muda">
        A Família mostra os gastos das categorias divididas, sem a
        descrição. Você continua lançando no seu espaço pessoal. Para ver a
        Família, escolha “Família” na barra lateral.
      </p>

      {saindo ? (
        <ConfirmarSaida
          familia={familia}
          saindo={ocupado === "sair"}
          onCancelar={() => setSaindo(false)}
          onSair={sair}
        />
      ) : (
        <button
          type="button"
          onClick={() => setSaindo(true)}
          className="self-start text-sm font-semibold text-erro underline-offset-2 hover:underline"
        >
          Sair da Família
        </button>
      )}
    </>
  );
}

// Seção "Família" de Configurações: criar, convidar, renomear e sair. A
// Família vem dos espaços (pages/home.jsx passa useEspacos pelo Outlet),
// que leem de novo quando ela muda: a barra lateral e esta seção mostram
// sempre a mesma.
export default function SecaoFamilia() {
  const espacos = useOutletContext();
  // A leitura falhou sem nunca ter dado certo: não dá para saber se a pessoa
  // tem Família (o formulário de criar seria enganoso)
  const falhou = !!espacos.erro && !espacos.individual;

  return (
    <section
      data-tour="familia"
      className="flex flex-col gap-5 rounded-xl border border-borda/60 bg-cartao p-4 md:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <div className="min-w-0 max-w-xl flex-1">
          <h2 className="flex items-center gap-2 text-xl font-medium">
            <Users size={20} className="text-ardosia" aria-hidden />
            Família
          </h2>
          <p className="mt-1 text-sm text-muda">
            Para acompanhar juntos os gastos da casa. Você escolhe quais
            categorias do seu espaço pessoal aparecem na Família, e para quem. O
            resto continua só seu.
          </p>
        </div>
        {/* Gravura do casal (dez/2026): só enfeite, some no celular */}
        <figure className="hidden shrink-0 md:block">
          <CasalDeJoaoDeBarro className="h-auto w-80 text-ardosia xl:w-96" />
          <figcaption className="mt-0.5 text-right text-sm italic text-muda">
            o joão-de-barro constrói o ninho em casal
          </figcaption>
        </figure>
      </div>

      {/* Releitura que falhou depois de criar, renomear ou sair: a tela
          continua com a Família de antes, e avisa */}
      {!espacos.carregando && espacos.erro && !falhou && (
        <FaixaDeErro>
          Não foi possível atualizar a Família. Confira a internet e recarregue
          a página.
        </FaixaDeErro>
      )}
      {espacos.carregando ? (
        <div className="flex flex-col gap-2">
          <Esqueleto className="h-5 w-40" />
          <Esqueleto className="h-10 w-full" />
        </div>
      ) : falhou ? (
        <FaixaDeErro>
          Não foi possível carregar a Família. Confira a internet e recarregue
          a página.
        </FaixaDeErro>
      ) : espacos.familia ? (
        <PainelDaFamilia key={espacos.familia.id} familia={espacos.familia} />
      ) : (
        <CriarFamilia />
      )}
    </section>
  );
}
