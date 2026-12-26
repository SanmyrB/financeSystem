import { useEffect, useState } from "react";
import {
  Building2,
  LogOut,
  MailOpen,
  Plus,
  Store,
  User,
  Users,
  X,
} from "lucide-react";
import Button from "../components/button";
import Input from "../components/input";
import {
  abrirDepoisDeConcluir,
  concluirConfiguracao,
} from "../services/primeiroAcesso";
import { lerConvitePendente } from "../services/convite";
import { sair } from "../services/perfil";
import {
  CHAVES,
  apagarLocal,
  gravarLocal,
  lerLocal,
} from "../utils/armazenamento";
import { mensagemDoErro } from "../utils/erros";
import { brl } from "../utils/moeda";
import { paraNumero } from "../utils/numero";
import { ROTAS } from "../utils/rotas";
import { nomeDaSessao, primeiroNome } from "../utils/texto";
import {
  BENEFICIOS,
  CATEGORIA_BENEFICIOS,
  GRUPOS,
  PERFIS,
  beneficiosAtivos,
  campoDasCategorias,
  categoriasFinais,
  ehCasa,
  gruposDe,
  montarPayload,
  nomeRepetido,
  novaCategoria,
  pagoCom,
  passosDe,
  payloadPadrao,
  NOME_DA_CONTA,
  restaurar,
  validarPasso,
} from "../utils/primeiroAcesso";

const ICONE = "mt-0.5 shrink-0 text-ardosia";
const ICONES = {
  individual: <User size={22} className={ICONE} />,
  casa: <Users size={22} className={ICONE} />,
  negocio: <Store size={22} className={ICONE} />,
  condominio: <Building2 size={22} className={ICONE} />,
};

// A classe campo (theme/tailwind.css) com a borda e o anel deste formulário
const CAMPO =
  "campo campo-pequeno bg-cartao font-normal focus:border-ardosia focus:ring-celeste/40";

// As respostas ficam no navegador até concluir: fechar a aba não perde nada.
// Sair da conta apaga (ver apagarRespostasLocais em services/primeiroAcesso.js)
function carregar(chave) {
  try {
    return restaurar(JSON.parse(lerLocal(chave)));
  } catch {
    // Guardado por outra versão do app ou estragado: começa do zero
    return restaurar(null);
  }
}

// concluir_configuracao (supabase/primeiro-acesso.sql) recusa com esta frase
// quem já concluiu, por exemplo em outra aba
const jaConfigurada = (err) =>
  String(err?.message).includes("já foi configurada");

// Uma tela por passo de cada caminho (passosDe, utils/primeiroAcesso.js), na
// mesma ordem. As funções são declaradas mais abaixo (hoisting).
const TELAS = [
  PassoPerfil,
  PassoRenda,
  PassoCategorias,
  PassoConta,
  PassoRevisao,
];
const TELAS_DA_CASA = [PassoPerfil, PassoCategorias, PassoRevisaoDaCasa];
const telasDe = (dados) => (ehCasa(dados) ? TELAS_DA_CASA : TELAS);

// ---------------------------------------------------------------------
// Página
// ---------------------------------------------------------------------
export default function PrimeiroAcesso({ session, onConcluido }) {
  const chave = CHAVES.respostasDaConfiguracao(session.user.id);
  // Convite aberto antes de criar a conta: depois de concluir, o app volta
  // para ele (pages/home.jsx)
  const [convite] = useState(lerConvitePendente);
  const [dados, setDados] = useState(() => {
    const salvo = carregar(chave);
    // Veio de um convite e ainda não respondeu nada: o caminho da casa já
    // vem marcado (dá para trocar)
    return convite && lerLocal(chave) == null
      ? { ...salvo, perfil: "casa" }
      : salvo;
  });
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [confirmarPular, setConfirmarPular] = useState(false);
  const { passo } = dados;
  const passos = passosDe(dados.perfil);
  const ultimo = passo === passos.length - 1;
  const nome = primeiroNome(nomeDaSessao(session));
  const Tela = telasDe(dados)[passo];

  useEffect(() => {
    gravarLocal(chave, JSON.stringify(dados));
  }, [chave, dados]);

  const mudar = (campos) => {
    setDados((d) => ({ ...d, ...campos }));
    setErro("");
  };

  function irPara(novo) {
    mudar({ passo: novo });
    window.scrollTo({ top: 0 });
  }

  function avancar() {
    const msg = validarPasso(passo, dados);
    if (msg) return setErro(msg);
    irPara(passo + 1);
  }

  // depois: a página que abre no lugar do Início (null = o Início)
  async function gravar(payload, depois = null) {
    setSalvando(true);
    setErro("");
    try {
      await concluirConfiguracao(payload);
      apagarLocal(chave);
      if (depois) abrirDepoisDeConcluir(depois);
      onConcluido();
    } catch (err) {
      // Concluída em outra aba: só segue para o app
      if (jaConfigurada(err)) {
        apagarLocal(chave);
        return onConcluido();
      }
      console.error(err);
      // Nome repetido: diz qual e onde trocar
      setErro(
        err?.code === "23505"
          ? nomeRepetido(err)
          : mensagemDoErro(err, "concluir"),
      );
      setSalvando(false);
    }
  }

  return (
    <div className="min-h-screen bg-nevoa">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:py-10">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muda">
              {nome ? `Olá, ${nome}!` : "Olá!"}
            </p>
            <h1 className="text-2xl font-medium text-ardosia">
              Vamos configurar a sua conta
            </h1>
          </div>
          {/* A guarda das rotas (App.jsx) leva para a entrada */}
          <button
            type="button"
            onClick={() => sair()}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muda transition hover:bg-cartao hover:text-grafite"
          >
            <LogOut size={16} /> Sair
          </button>
        </header>

        <Progresso passo={passo} passos={passos} />

        <section className="flex flex-col gap-5 rounded-2xl bg-cartao p-5 sm:p-8">
          <Tela
            dados={dados}
            mudar={mudar}
            irPara={irPara}
            convite={convite}
          />

          {erro && (
            <p
              role="alert"
              className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro"
            >
              {erro}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            {passo > 0 ? (
              <Button
                type="button"
                variante="secundario"
                onClick={() => irPara(passo - 1)}
                disabled={salvando}
                className="sm:!w-auto"
              >
                Voltar
              </Button>
            ) : (
              <span />
            )}
            {ultimo ? (
              <Button
                type="button"
                onClick={() =>
                  gravar(
                    montarPayload(dados),
                    // Caminho da casa: abre Configurações, onde se cria a
                    // Família. Com convite, o app volta para ele
                    ehCasa(dados) && !convite ? ROTAS.configuracoes : null,
                  )
                }
                carregando={salvando}
                className="sm:!w-auto"
              >
                Concluir
              </Button>
            ) : (
              <Button type="button" onClick={avancar} className="sm:!w-auto">
                Continuar
              </Button>
            )}
          </div>
        </section>

        {!ultimo && (
          <div className="text-center text-sm text-muda">
            {confirmarPular ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl bg-cartao p-4">
                <p>
                  Vamos criar as categorias padrão e uma conta corrente com
                  saldo zero. Depois você ajusta tudo em Configurações,
                  Carteira e Orçamento.
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variante="secundario"
                    onClick={() => setConfirmarPular(false)}
                    disabled={salvando}
                    className="!w-auto"
                  >
                    Voltar
                  </Button>
                  <Button
                    type="button"
                    onClick={() => gravar(payloadPadrao())}
                    carregando={salvando}
                    className="!w-auto"
                  >
                    Começar assim
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmarPular(true)}
                className="underline underline-offset-2 hover:text-grafite"
              >
                Configurar depois
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Partes comuns
// ---------------------------------------------------------------------
function Progresso({ passo, passos }) {
  return (
    <div>
      <p className="mb-2 text-sm text-muda">
        Passo {passo + 1} de {passos.length} ·{" "}
        <span className="font-medium text-grafite">{passos[passo]}</span>
      </p>
      <ol
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${passos.length}, minmax(0, 1fr))`,
        }}
        aria-hidden="true"
      >
        {passos.map((p, i) => (
          <li
            key={p}
            className={`h-1.5 rounded-full ${i <= passo ? "bg-ardosia" : "bg-borda"}`}
          />
        ))}
      </ol>
    </div>
  );
}

function Titulo({ titulo, texto }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-xl font-medium text-grafite">{titulo}</h2>
      {texto && <p className="text-sm text-muda">{texto}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------
// Passo 1: perfil
// ---------------------------------------------------------------------
function PassoPerfil({ dados, mudar, convite }) {
  return (
    <>
      <Titulo
        titulo="Como você vai usar o sistema?"
        texto="Dá para mudar depois: quem começa só pela casa pode usar o resto do app quando quiser."
      />
      {convite && (
        <div className="flex items-start gap-3 rounded-xl bg-celeste/25 px-4 py-3.5 text-sm text-grafite">
          <MailOpen size={20} className="mt-0.5 shrink-0 text-ardosia" />
          <p>
            <span className="block font-semibold">
              Você abriu um convite para uma Família.
            </span>
            Se for só para dividir as contas da casa, o caminho curto já vem
            marcado. Ao concluir, você volta para o convite.
          </p>
        </div>
      )}
      <div
        role="radiogroup"
        aria-label="Perfil"
        className="grid gap-3 sm:grid-cols-2"
      >
        {PERFIS.map((p) => {
          const escolhido = dados.perfil === p.valor;
          return (
            <button
              key={p.valor}
              type="button"
              role="radio"
              aria-checked={escolhido}
              disabled={!p.disponivel}
              onClick={() => mudar({ perfil: p.valor, passo: 0 })}
              className={`flex items-start gap-3 rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-60 ${
                escolhido
                  ? "border-ardosia bg-celeste/20"
                  : "border-borda hover:border-ardosia"
              }`}
            >
              {ICONES[p.valor]}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2 font-semibold text-grafite">
                  {p.rotulo}
                  {!p.disponivel && (
                    <span className="rounded-full bg-latte px-2 py-0.5 text-xs font-medium">
                      {p.selo}
                    </span>
                  )}
                </span>
                <span className="text-sm text-muda">{p.descricao}</span>
                {p.disponivel && (
                  <span className="mt-1.5 text-[13px] italic text-muda">
                    {passosDe(p.valor).length} passos
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------
// Passo 2: renda e benefícios
// ---------------------------------------------------------------------
function PassoRenda({ dados, mudar }) {
  const mudarBeneficio = (chave, campos) =>
    mudar({
      beneficios: {
        ...dados.beneficios,
        [chave]: { ...dados.beneficios[chave], ...campos },
      },
    });

  return (
    <>
      <Titulo
        titulo="Quanto entra por mês?"
        texto="O seu salário, ou a renda que cai todo mês. Ela vira o valor planejado da categoria Salário no Orçamento."
      />
      <Input
        label="Salário ou renda do mês (R$)"
        inputMode="decimal"
        placeholder="0,00"
        value={dados.renda}
        onChange={(e) => mudar({ renda: e.target.value })}
        ajuda="Se ela varia, use um valor médio. Pode deixar em branco."
      />

      <div className="flex flex-col gap-3">
        <div>
          <h3 className="font-semibold text-grafite">
            Você recebe algum benefício?
          </h3>
          <p className="text-sm text-muda">
            Cada benefício vira uma carteira própria, com o crédito que cai
            por mês.
          </p>
        </div>
        {BENEFICIOS.map((b) => {
          const estado = dados.beneficios[b.chave];
          return (
            <div
              key={b.chave}
              className={`rounded-xl border p-3 transition ${estado.ativo ? "border-ardosia" : "border-borda"}`}
            >
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={estado.ativo}
                  onChange={(e) =>
                    mudarBeneficio(b.chave, { ativo: e.target.checked })
                  }
                  className="size-4 accent-ardosia"
                />
                <span className="font-medium text-grafite">
                  {b.nome} ({b.sigla})
                </span>
              </label>
              {estado.ativo && (
                <Input
                  label="Crédito por mês (R$)"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={estado.credito}
                  onChange={(e) =>
                    mudarBeneficio(b.chave, { credito: e.target.value })
                  }
                />
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------
// Passo 3: categorias
// ---------------------------------------------------------------------
// Serve aos dois caminhos: no da casa, a lista é a das categorias da casa,
// sem o grupo Entradas (campoDasCategorias e gruposDe, utils/primeiroAcesso.js)
function PassoCategorias({ dados, mudar }) {
  const [nome, setNome] = useState("");
  const [classificacao, setClassificacao] = useState("essencial");
  const casa = ehCasa(dados);
  const campo = campoDasCategorias(dados);
  const categorias = dados[campo];
  const grupos = gruposDe(dados);
  const renda = paraNumero(dados.renda);
  const temBeneficio = !casa && beneficiosAtivos(dados).length > 0;

  const atualizar = (chave, campos) =>
    mudar({
      [campo]: categorias.map((c) =>
        c.chave === chave ? { ...c, ...campos } : c,
      ),
    });
  const remover = (chave) =>
    mudar({ [campo]: categorias.filter((c) => c.chave !== chave) });

  function adicionar() {
    if (!nome.trim()) return;
    mudar({
      [campo]: [...categorias, novaCategoria(nome, classificacao)],
    });
    setNome("");
  }

  // O que a categoria recebe ou quem paga por ela (o caminho da casa não tem
  // renda nem benefício)
  function dica(c) {
    if (casa) return "";
    if (c.fixa) return "recebe o crédito dos benefícios";
    if (c.chave === "salario" && renda > 0)
      return `recebe a entrada fixa: ${brl(renda)} por mês`;
    const siglas = pagoCom(dados, c.chave);
    return siglas.length ? `paga com ${siglas.join(" e ")}` : "";
  }

  return (
    <>
      {casa ? (
        <Titulo
          titulo="As categorias da casa"
          texto="Marcamos as que costumam ser divididas. Desmarque o que não vale para vocês, mude os nomes e acrescente o que faltar."
        />
      ) : (
        <Titulo
          titulo="Suas categorias"
          texto="Começamos com uma lista pronta. Desmarque o que você não usa, mude os nomes e acrescente o que faltar."
        />
      )}

      {grupos.map((g) => {
        const lista = categorias.filter(
          (c) => c.classificacao === g.classificacao,
        );
        const extra =
          g.classificacao === "entrada" && temBeneficio
            ? [CATEGORIA_BENEFICIOS]
            : [];
        return (
          <fieldset key={g.classificacao} className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-semibold text-grafite">
              {g.titulo}
            </legend>
            {[...lista, ...extra].map((c) => {
              const usada = c.fixa || c.marcada;
              const texto = dica(c);
              return (
                <div key={c.chave} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={usada}
                    disabled={c.fixa}
                    onChange={(e) =>
                      atualizar(c.chave, { marcada: e.target.checked })
                    }
                    aria-label={`Usar a categoria ${c.nome}`}
                    className="size-4 shrink-0 accent-ardosia disabled:opacity-60"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <input
                      type="text"
                      value={c.nome}
                      disabled={c.fixa}
                      onChange={(e) =>
                        atualizar(c.chave, { nome: e.target.value })
                      }
                      aria-label="Nome da categoria"
                      className={`h-9 rounded-lg border border-transparent bg-transparent px-2 text-sm transition hover:border-borda focus:border-ardosia focus:outline-none focus:ring-4 focus:ring-celeste/40 disabled:hover:border-transparent ${
                        usada ? "text-grafite" : "text-muda line-through"
                      }`}
                    />
                    {texto && usada && (
                      <span className="px-2 text-xs text-ardosia">
                        {texto}
                      </span>
                    )}
                  </div>
                  {c.criada && (
                    <button
                      type="button"
                      onClick={() => remover(c.chave)}
                      aria-label={`Remover ${c.nome}`}
                      title="Remover"
                      className="rounded p-1 text-muda transition hover:bg-nevoa hover:text-erro"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </fieldset>
        );
      })}

      <div className="flex flex-col gap-2 rounded-xl bg-nevoa p-3 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium text-grafite">
          Nova categoria
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && adicionar()}
            placeholder="Ex.: Pets"
            className={CAMPO}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-grafite">
          Classificação
          <select
            value={classificacao}
            onChange={(e) => setClassificacao(e.target.value)}
            className={CAMPO}
          >
            {grupos.map((g) => (
              <option key={g.classificacao} value={g.classificacao}>
                {g.rotulo}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          variante="secundario"
          icon={<Plus size={16} />}
          onClick={adicionar}
          disabled={!nome.trim()}
          className="sm:!w-auto"
        >
          Adicionar
        </Button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------
// Passo 4: conta principal
// ---------------------------------------------------------------------
function PassoConta({ dados, mudar }) {
  const mudarConta = (campos) => mudar({ conta: { ...dados.conta, ...campos } });
  return (
    <>
      <Titulo
        titulo="Sua conta principal"
        texto="É a conta onde cai a sua renda e de onde saem os gastos no débito e no Pix."
      />
      <Input
        label="Nome da conta"
        value={dados.conta.nome}
        onChange={(e) => mudarConta({ nome: e.target.value })}
        placeholder="Ex.: Santander, Nubank"
        ajuda="Pode ser o nome do banco."
      />
      <Input
        label="Saldo de hoje (R$)"
        inputMode="decimal"
        placeholder="0,00"
        value={dados.conta.saldo}
        onChange={(e) => mudarConta({ saldo: e.target.value })}
        ajuda="O saldo que o app do banco mostra agora. Os próximos lançamentos partem dele."
      />
    </>
  );
}

// ---------------------------------------------------------------------
// Passo 5: revisão
// ---------------------------------------------------------------------
function PassoRevisao({ dados, irPara }) {
  const editar = (tela) => () => irPara(TELAS.indexOf(tela));
  const renda = paraNumero(dados.renda);
  const ativos = beneficiosAtivos(dados);
  const finais = categoriasFinais(dados);
  const perfil = PERFIS.find((p) => p.valor === dados.perfil);

  const beneficios = ativos.length
    ? ativos
        .map((b) => {
          const credito = paraNumero(dados.beneficios[b.chave].credito);
          return credito != null ? `${b.sigla} (${brl(credito)})` : b.sigla;
        })
        .join(", ")
    : "Nenhum";

  return (
    <>
      <Titulo
        titulo="Tudo certo?"
        texto="Confira antes de concluir. Você pode mudar tudo isso depois em Configurações, Carteira e Orçamento."
      />
      <dl className="flex flex-col divide-y divide-borda/40">
        <Item rotulo="Perfil" onEditar={editar(PassoPerfil)}>
          {perfil?.rotulo}
        </Item>
        <Item rotulo="Salário ou renda" onEditar={editar(PassoRenda)}>
          {renda != null ? `${brl(renda)} por mês` : "Não informada"}
        </Item>
        <Item rotulo="Benefícios" onEditar={editar(PassoRenda)}>
          {beneficios}
        </Item>
        <Item rotulo="Conta" onEditar={editar(PassoConta)}>
          {dados.conta.nome.trim()} · saldo de{" "}
          {brl(paraNumero(dados.conta.saldo) ?? 0)}
        </Item>
        <Item rotulo="Categorias" onEditar={editar(PassoCategorias)}>
          <ListaDeCategorias grupos={GRUPOS} finais={finais} />
        </Item>
      </dl>
    </>
  );
}

// Revisão do caminho "Só as contas da casa": sem renda e conta (ela
// nasce com o nome padrão e saldo zero) e com o que vem depois de concluir
function PassoRevisaoDaCasa({ dados, irPara, convite }) {
  const finais = categoriasFinais(dados);
  const perfil = PERFIS.find((p) => p.valor === dados.perfil);
  return (
    <>
      <Titulo
        titulo="Tudo certo?"
        texto="Confira antes de concluir. Você pode mudar tudo isso depois, em Configurações, Carteira e Orçamento."
      />
      <dl className="flex flex-col divide-y divide-borda/40">
        <Item rotulo="Perfil" onEditar={() => irPara(0)}>
          {perfil?.rotulo}
        </Item>
        <Item rotulo="Categorias" onEditar={() => irPara(1)}>
          <ListaDeCategorias grupos={gruposDe(dados)} finais={finais} />
        </Item>
        <Item rotulo="Conta">
          {NOME_DA_CONTA}{" "}
          <span className="text-muda">
            · criada com saldo zero, para lançar os gastos da casa. O nome
            muda em Carteira.
          </span>
        </Item>
      </dl>
      <div className="flex items-start gap-3 rounded-xl border border-borda/60 px-4 py-3.5 text-sm">
        {convite ? (
          <MailOpen size={20} className="mt-0.5 shrink-0 text-ardosia" />
        ) : (
          <Users size={20} className="mt-0.5 shrink-0 text-ardosia" />
        )}
        <p>
          <span className="block font-semibold text-grafite">
            {convite
              ? "Depois de concluir: o convite"
              : "Depois de concluir: a Família"}
          </span>
          <span className="text-muda">
            {convite
              ? "Você volta para o convite e entra na Família. Lá, liga as categorias que divide."
              : "Você vai para Configurações, onde cria a Família, manda o convite e liga as categorias que vocês dividem."}
          </span>
        </p>
      </div>
    </>
  );
}

// As categorias finais por grupo: "Fixos (4): Aluguel, ..."
function ListaDeCategorias({ grupos, finais }) {
  return (
    <ul className="flex flex-col gap-1">
      {grupos.map((g) => {
        const nomes = finais
          .filter((c) => c.classificacao === g.classificacao)
          .map((c) => c.nome.trim());
        return nomes.length ? (
          <li key={g.classificacao}>
            <span className="font-medium">
              {g.titulo} ({nomes.length}):
            </span>{" "}
            {nomes.join(", ")}
          </li>
        ) : null;
      })}
    </ul>
  );
}

function Item({ rotulo, onEditar, children }) {
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-sm font-semibold text-grafite">
          {rotulo}
        </dt>
        <dd className="text-sm text-grafite">{children}</dd>
      </div>
      {onEditar && (
        <button
          type="button"
          onClick={onEditar}
          className="shrink-0 text-sm font-medium text-ardosia underline underline-offset-2"
        >
          Editar
        </button>
      )}
    </div>
  );
}
