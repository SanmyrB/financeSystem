import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Crown, Pencil, Users, X } from "lucide-react";
import Button from "./button";
import Input from "./input";
import Esqueleto from "./Esqueleto";
import DivisaoDaCasa from "./DivisaoDaCasa";
import {
  buscarConviteAtivo,
  buscarFamilia,
  cancelarConvite,
  criarConvite,
  criarFamilia,
  linkDoConvite,
  mensagemFamilia,
  renomearFamilia,
  sairDaFamilia,
} from "../services/familia";

const LIMITE = 6; // igual a limite_familia() no banco

const dataCurta = (iso) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

// Seção "Família" de Configurações: criar, convidar, renomear e sair
// embutida: dentro de uma janela, que já tem o título
export default function SecaoFamilia({ embutida = false }) {
  const [familia, setFamilia] = useState(undefined); // undefined = carregando
  const [convite, setConvite] = useState(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState("");
  const [nomeNovo, setNomeNovo] = useState("Família");
  const [editando, setEditando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const f = await buscarFamilia();
      setFamilia(f);
      setConvite(f ? await buscarConviteAtivo(f.id) : null);
    } catch (err) {
      setErro(mensagemFamilia(err));
      setFamilia(null);
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    const recarregar = () => ativo && carregar();
    recarregar();
    window.addEventListener("familia-mudou", recarregar);
    return () => {
      ativo = false;
      window.removeEventListener("familia-mudou", recarregar);
    };
  }, [carregar]);

  // Roda uma ação mostrando "Aguarde" no botão certo e o erro, se houver
  async function executar(qual, acao) {
    setOcupado(qual);
    setErro("");
    try {
      await acao();
    } catch (err) {
      setErro(mensagemFamilia(err));
    } finally {
      setOcupado("");
    }
  }

  const criar = (e) => {
    e.preventDefault();
    executar("criar", () => criarFamilia(nomeNovo));
  };

  const renomear = (e) => {
    e.preventDefault();
    executar("renomear", async () => {
      await renomearFamilia(familia.id, nomeNovo);
      setEditando(false);
    });
  };

  const convidar = () =>
    executar("convidar", async () => setConvite(await criarConvite(familia.id)));

  const cancelar = () =>
    executar("cancelar", async () => {
      await cancelarConvite(convite.codigo);
      setConvite(null);
    });

  const sair = () => {
    const sozinho = familia.membros.length === 1;
    const ok = window.confirm(
      sozinho
        ? `Você é a única pessoa na ${familia.nome}. Ao sair, ela é apagada com todos os lançamentos. Continuar?`
        : `Sair da ${familia.nome}? Os lançamentos continuam com quem fica, menos os seus de categorias privadas, que são apagados. Para voltar, alguém precisa convidar você de novo.`,
    );
    if (ok) executar("sair", () => sairDaFamilia(familia.id));
  };

  async function copiar() {
    try {
      await navigator.clipboard.writeText(linkDoConvite(convite.codigo));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErro("Não foi possível copiar. Selecione o link e copie.");
    }
  }

  const link = convite ? linkDoConvite(convite.codigo) : "";
  const textoWhats = encodeURIComponent(
    `Vamos organizar as finanças da casa juntos no A Par? Entre por este link: ${link}`,
  );

  return (
    <section
      data-tour="familia"
      className={
        embutida
          ? "flex flex-col gap-4"
          : "flex flex-col gap-4 rounded-2xl bg-cartao p-4 md:p-6"
      }
    >
      <div>
        {!embutida && (
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Users size={20} className="text-ardosia" aria-hidden />
            Família
          </h2>
        )}
        <p className="text-sm text-muda">
          Um espaço a mais, para dividir as finanças da casa. As suas finanças
          pessoais continuam só suas.
        </p>
      </div>

      {erro && (
        <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}

      {familia === undefined && (
        <div className="flex flex-col gap-2">
          <Esqueleto className="h-5 w-40" />
          <Esqueleto className="h-10 w-full" />
        </div>
      )}

      {/* ---------- Ainda sem Família ---------- */}
      {familia === null && (
        <form onSubmit={criar} className="flex flex-col gap-3">
          <Input
            label="Nome da Família"
            value={nomeNovo}
            maxLength={60}
            onChange={(e) => setNomeNovo(e.target.value)}
          />
          <Button type="submit" carregando={ocupado === "criar"}>
            Criar a Família
          </Button>
          <p className="text-sm text-muda">
            Vem com as categorias da casa e uma conta. Depois é só convidar
            quem mora com você.
          </p>
        </form>
      )}

      {familia && (
        <>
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
              <Button type="submit" className="!w-auto" carregando={ocupado === "renomear"}>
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

          {/* ---------- Pessoas ---------- */}
          <ul className="divide-y divide-borda/40 rounded-xl border border-borda/50">
            {familia.membros.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <span className="truncate">
                  {m.nome}
                  {m.eu && <span className="text-muda"> (você)</span>}
                </span>
                {m.papel === "dono" && (
                  <span className="flex shrink-0 items-center gap-1 text-xs text-muda" title="Criou a Família">
                    <Crown size={14} aria-hidden /> criou
                  </span>
                )}
              </li>
            ))}
          </ul>

          {/* ---------- Divisão dos gastos da casa ---------- */}
          <DivisaoDaCasa familia={familia} />

          {/* ---------- Convite ---------- */}
          {convite ? (
            <div className="flex flex-col gap-2 rounded-xl bg-superficie p-4">
              <p className="text-sm font-medium text-grafite">
                Link de convite{" "}
                <span className="font-normal text-muda">
                  · vale até {dataCurta(convite.expira_em)}, para uma pessoa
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
                  onClick={copiar}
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
              <Button variante="fantasma" onClick={cancelar} carregando={ocupado === "cancelar"}>
                Cancelar este link
              </Button>
            </div>
          ) : familia.membros.length < LIMITE ? (
            <Button onClick={convidar} carregando={ocupado === "convidar"}>
              Convidar alguém
            </Button>
          ) : (
            <p className="text-sm text-muda">
              A Família está com o máximo de {LIMITE} pessoas.
            </p>
          )}

          <p className="text-sm text-muda">
            Na Família, todos veem os lançamentos, menos os de categorias
            privadas. Para ver ou lançar nela, escolha “Família” na barra
            lateral.
          </p>

          <button
            type="button"
            onClick={sair}
            disabled={ocupado === "sair"}
            className="self-start text-sm font-semibold text-erro underline-offset-2 hover:underline disabled:opacity-50"
          >
            {ocupado === "sair" ? "Saindo…" : "Sair da Família"}
          </button>
        </>
      )}
    </section>
  );
}
