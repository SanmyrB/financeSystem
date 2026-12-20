import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import Esqueleto from "./Esqueleto";
import {
  buscarCategoriasDaFamilia,
  buscarCategoriasPessoais,
  buscarCompartilhamentos,
  criarCategoriaPessoal,
  desfazerDivisao,
  dividirCategoria,
  mensagemFamilia,
  mudarComQuem,
  pararDeDividir,
  voltarADividir,
} from "../services/familia";
import {
  comQuemAoLigar,
  comQuemAoMudar,
  jeitoDeDesligar,
  juntarNomes,
  linhasDaLista,
  nomesQueFaltam,
  outrasPessoas,
} from "../utils/compartilhamentos";
import { mesDeHoje } from "../utils/divisao";
import { nomeDoMes } from "../utils/competencia";
import { nomesDosMembros } from "../utils/transacoes";
import { avisar } from "../utils/avisos";

// "2026-11-01" -> "novembro de 2026"
const mesPorExtenso = (data) => `${nomeDoMes(data.slice(0, 7))} de ${data.slice(0, 4)}`;

// Botão de ligar e desligar, igual ao do Ninho do Renato
function Chave({ ligada, rotulo, desabilitada, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligada}
      aria-label={rotulo}
      disabled={desabilitada}
      onClick={onClick}
      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition disabled:opacity-60 ${
        ligada ? "bg-ardosia" : "bg-borda"
      }`}
    >
      <span
        aria-hidden
        className={`inline-block size-4 rounded-full bg-cartao shadow transition ${
          ligada ? "translate-x-5" : "translate-x-1"
        }`}
      />
    </button>
  );
}

// "O que eu divido com a Família", em Configurações › Família (modelo 2,
// MODELO-DO-ACERTO.md). Cada pessoa liga as categorias do espaço pessoal
// que são da casa; a Família vê os gastos delas sem a descrição.
// familia: { id, membros } (buscarFamilia).
export default function CategoriasDivididas({ familia }) {
  const membros = familia.membros;
  const outras = outrasPessoas(membros);
  const nomes = nomesDosMembros(membros);
  // undefined: carregando
  const [dados, setDados] = useState(undefined);
  const [versao, setVersao] = useState(0);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(null);
  const pessoas = membros.map((m) => m.id).join(",");

  useEffect(() => {
    let ativo = true;
    Promise.all([
      buscarCategoriasPessoais(),
      buscarCompartilhamentos(familia.id),
      buscarCategoriasDaFamilia(familia.id),
    ])
      .then(([pessoais, compartilhamentos, daFamilia]) => {
        if (ativo) setDados({ pessoais, compartilhamentos, daFamilia });
      })
      .catch((err) => {
        if (!ativo) return;
        setErro(mensagemFamilia(err));
        setDados({ pessoais: [], compartilhamentos: [], daFamilia: [] });
      });
    return () => {
      ativo = false;
    };
  }, [familia.id, pessoas, versao]);

  async function executar(qual, acao, aviso) {
    setOcupado(qual);
    setErro("");
    try {
      await acao();
      avisar(aviso);
    } catch (err) {
      setErro(mensagemFamilia(err));
    } finally {
      setOcupado(null);
      setVersao((v) => v + 1);
    }
  }

  const titulo = (
    <h3 className="font-semibold text-grafite">O que eu divido com a Família</h3>
  );

  if (outras.length === 0)
    return (
      <div className="flex flex-col gap-1">
        {titulo}
        <p className="text-sm text-muda">
          Quando alguém entrar na Família, você escolhe aqui quais categorias
          do seu espaço pessoal são da casa.
        </p>
      </div>
    );

  if (dados === undefined)
    return (
      <div className="flex flex-col gap-2">
        {titulo}
        <Esqueleto className="h-10 w-full" />
        <Esqueleto className="h-10 w-full" />
      </div>
    );

  if (dados.compartilhamentos === null)
    return (
      <div className="flex flex-col gap-1">
        {titulo}
        <p className="text-sm text-muda">
          Ainda não disponível: falta rodar o SQL supabase/familia-janela.sql.
        </p>
      </div>
    );

  const linhas = linhasDaLista(
    dados.pessoais,
    dados.compartilhamentos,
    dados.daFamilia.filter((c) => c.tipo === "saida").map((c) => c.nome),
  );
  const faltam = nomesQueFaltam(dados.daFamilia, dados.pessoais);
  const ligadas = linhas.filter((l) => l.ligada).length;
  const nomeDe = (id) => nomes.get(id)?.nome ?? "Alguém";
  const comQuemTexto = juntarNomes(outras.map((m) => nomeDe(m.id)));

  function alternar({ categoria, compartilhamento, ligada }) {
    const nome = categoria.nome;
    if (!compartilhamento)
      return executar(
        categoria.id,
        () => dividirCategoria(familia.id, categoria.id, comQuemAoLigar(membros)),
        `${nome} agora aparece na Família.`,
      );
    if (!ligada)
      return executar(
        categoria.id,
        () => voltarADividir(compartilhamento.id),
        `${nome} voltou a aparecer na Família.`,
      );
    if (jeitoDeDesligar(compartilhamento, mesDeHoje()) === "desfazer")
      return executar(
        categoria.id,
        () => desfazerDivisao(compartilhamento.id),
        `${nome} não aparece mais na Família.`,
      );
    return executar(
      categoria.id,
      () => pararDeDividir(compartilhamento.id),
      `${nome} parou de ser dividida. Os gastos até o mês passado continuam na Família.`,
    );
  }

  function trocarPessoa(compartilhamento, nome, id) {
    const atuais = compartilhamento.com_quem.filter((x) => outras.some((m) => m.id === x));
    const escolhidos = atuais.includes(id)
      ? atuais.filter((x) => x !== id)
      : [...atuais, id];
    executar(
      compartilhamento.categoria_id,
      () => mudarComQuem(compartilhamento.id, comQuemAoMudar(compartilhamento.com_quem, membros, escolhidos)),
      `${nome}: ${juntarNomes(escolhidos.map(nomeDe))} ${escolhidos.length > 1 ? "veem" : "vê"} os gastos.`,
    );
  }

  const criarEDividir = (sugestao) =>
    executar(
      `nova:${sugestao.nome}`,
      async () => {
        const nova = await criarCategoriaPessoal(sugestao);
        await dividirCategoria(familia.id, nova.id, comQuemAoLigar(membros));
      },
      `${sugestao.nome} foi criada no seu espaço pessoal e já aparece na Família.`,
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        {titulo}
        <p className="text-sm text-muda">
          Ligue as categorias do seu espaço pessoal que são da casa.{" "}
          {comQuemTexto} {outras.length > 1 ? "veem" : "vê"} os gastos delas,
          inclusive os antigos, com o valor, a data e a categoria, sem a
          descrição.
        </p>
      </div>

      {erro && (
        <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}

      {linhas.length === 0 ? (
        <p className="text-sm text-muda">
          Você ainda não tem categorias de saída no espaço pessoal.
        </p>
      ) : (
        <ul className="max-h-96 divide-y divide-borda/40 overflow-y-auto rounded-xl border border-borda/50">
          {linhas.map((linha) => {
            const { categoria, compartilhamento, ligada, nomeDaCasa } = linha;
            return (
              <li key={categoria.id} className="flex flex-col gap-2 px-4 py-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-grafite">
                    {categoria.nome}
                    {nomeDaCasa && (
                      <span
                        className="ml-2 rounded-full bg-nevoa px-2 py-0.5 text-xs text-muda"
                        title="Tem o mesmo nome de uma categoria da Família: no Orçamento da Família, os gastos entram juntos"
                      >
                        nome da casa
                      </span>
                    )}
                  </span>
                  <Chave
                    ligada={ligada}
                    rotulo={`Dividir ${categoria.nome} com a Família`}
                    desabilitada={ocupado !== null}
                    onClick={() => alternar(linha)}
                  />
                </div>
                {compartilhamento && !ligada && compartilhamento.ate && (
                  <p className="text-xs text-muda">
                    Dividida até {mesPorExtenso(compartilhamento.ate)}.
                  </p>
                )}
                {ligada && outras.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muda">Com</span>
                    {outras.map((m) => {
                      const marcado = compartilhamento.com_quem.includes(m.id);
                      const unico =
                        marcado &&
                        compartilhamento.com_quem.filter((x) => outras.some((o) => o.id === x)).length === 1;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={marcado}
                          disabled={ocupado !== null || unico}
                          title={unico ? "Para não dividir com ninguém, desligue a categoria" : undefined}
                          onClick={() => trocarPessoa(compartilhamento, categoria.nome, m.id)}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition disabled:cursor-default ${
                            marcado
                              ? "bg-ardosia text-cartao"
                              : "border border-borda text-muda hover:bg-nevoa"
                          }`}
                        >
                          {nomeDe(m.id)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-sm text-grafite" aria-live="polite">
        {ligadas === 0
          ? "Nenhuma categoria dividida ainda."
          : `${ligadas} ${ligadas === 1 ? "categoria dividida" : "categorias divididas"}.`}
      </p>

      {faltam.length > 0 && (
        <details className="rounded-xl bg-superficie px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium text-grafite">
            Nomes da casa que você ainda não tem ({faltam.length})
          </summary>
          <p className="mt-2 text-muda">
            Com o mesmo nome, os gastos de todos entram juntos no Orçamento da
            Família. Criar aqui já liga a categoria.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {faltam.map((s) => (
              <button
                key={s.nome}
                type="button"
                disabled={ocupado !== null}
                onClick={() => criarEDividir(s)}
                className="inline-flex items-center gap-1 rounded-full border border-borda bg-cartao px-3 py-1 text-xs font-medium text-grafite transition hover:bg-nevoa disabled:opacity-60"
              >
                <Plus size={14} aria-hidden />
                {s.nome}
              </button>
            ))}
          </div>
        </details>
      )}

      <p className="text-xs text-muda">
        Categorias privadas não aparecem aqui. Desligar no mesmo mês em que
        ligou desfaz tudo; depois disso, os gastos até o mês anterior continuam
        na Família.
      </p>
    </div>
  );
}
