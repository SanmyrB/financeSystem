import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import Janela from "./Janela";
import { useIrParaEntrada } from "../hooks/useEntrada";
import Aviso from "./Aviso";
import Input from "./input";
import CampoSenha, { CaixaMostrarSenha } from "./CampoSenha";
import { SEM_OLHO, tipoDaSenha } from "./senhaVisivel";
import Button from "./button";
import Esqueleto from "./Esqueleto";
import CampoCodigo from "./CampoCodigo";
import SecaoDoisFatores from "./SecaoDoisFatores";
import {
  apagarConta,
  buscarPerfil,
  salvarNome,
  trocarEmail,
  trocarSenha,
} from "../services/perfil";
import {
  emailValido,
  mensagemErroPerfil,
  validarTrocaSenha,
} from "../utils/perfil";
import { REGRA_DA_SENHA } from "../utils/passwordStrenght";

const SENHA_VAZIA = { atual: "", nova: "", confirmar: "", codigo: "" };

// Conteúdo da janela: só existe enquanto ela está aberta, então cada
// abertura começa limpa e busca o perfil de novo
// secaoInicial: "doisFatores" abre já na verificação em duas etapas
function Formulario({ secaoInicial }) {
  const [perfil, setPerfil] = useState(null);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState(SENHA_VAZIA);
  const [verSenha, setVerSenha] = useState(false);
  const [mostrarSenhas, setMostrarSenhas] = useState(false);
  const [salvando, setSalvando] = useState(null); // "nome" | "email" | "senha" | "apagar"
  const [aviso, setAviso] = useState(null);
  // Apagar a conta: recolhido; pede a senha e uma segunda confirmação
  const [verApagar, setVerApagar] = useState(false);
  const [senhaApagar, setSenhaApagar] = useState("");
  const [codigoApagar, setCodigoApagar] = useState("");
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const irParaEntrada = useIrParaEntrada();

  useEffect(() => {
    buscarPerfil()
      .then((p) => {
        setPerfil(p);
        setNome(p.nome);
        setEmail(p.email);
      })
      .catch((err) => {
        console.error(err);
        setAviso({
          tipo: "erro",
          texto: mensagemErroPerfil(
            err,
            "Não foi possível carregar o seu perfil. Feche e abra de novo.",
          ),
        });
      });
  }, []);

  async function executar(qual, acao, ok) {
    setSalvando(qual);
    setAviso(null);
    try {
      await acao();
      setAviso({ tipo: "ok", texto: ok });
      return true;
    } catch (err) {
      console.error(err);
      setAviso({ tipo: "erro", texto: mensagemErroPerfil(err) });
      return false;
    } finally {
      setSalvando(null);
    }
  }

  async function gravarNome(e) {
    e.preventDefault();
    const n = nome.trim();
    if (!n) return setAviso({ tipo: "erro", texto: "Informe o seu nome." });
    const ok = await executar("nome", () => salvarNome(perfil.id, n), "Nome atualizado.");
    if (ok) setPerfil((p) => ({ ...p, nome: n }));
  }

  async function gravarEmail(e) {
    e.preventDefault();
    const novo = email.trim().toLowerCase();
    if (!emailValido(novo))
      return setAviso({ tipo: "erro", texto: "Esse e-mail não é válido." });
    const ok = await executar(
      "email",
      () => trocarEmail(novo),
      `Enviamos um link de confirmação para ${perfil.email} e outro para ${novo}. A troca vale depois que você clicar nos dois.`,
    );
    if (ok) setPerfil((p) => ({ ...p, emailNovo: novo }));
  }

  async function gravarSenha(e) {
    e.preventDefault();
    const erro = validarTrocaSenha(senha);
    if (erro) return setAviso({ tipo: "erro", texto: erro });
    // Com verificação em duas etapas, vai o código junto (undefined = sem)
    const codigo = perfil.doisFatores ? senha.codigo : undefined;
    const ok = await executar(
      "senha",
      () => trocarSenha(perfil.email, senha.atual, senha.nova, codigo),
      "Senha alterada.",
    );
    if (ok) {
      setSenha(SENHA_VAZIA);
      setVerSenha(false);
    }
  }

  async function apagar(e) {
    e.preventDefault();
    if (!confirmarApagar) return setConfirmarApagar(true);
    setSalvando("apagar");
    setAviso(null);
    try {
      await apagarConta(
        perfil.email,
        senhaApagar,
        perfil.doisFatores ? codigoApagar : undefined,
      );
      irParaEntrada("Sua conta e os seus dados foram apagados.", {
        replace: true,
      });
    } catch (err) {
      console.error(err);
      setAviso({ tipo: "erro", texto: mensagemErroPerfil(err) });
      setConfirmarApagar(false);
      setSalvando(null);
    }
  }

  if (!perfil)
    return (
      <div className="flex flex-col gap-4">
        <Aviso aviso={aviso} onFechar={() => setAviso(null)} />
        <Esqueleto className="block h-11 w-full" />
        <Esqueleto className="block h-11 w-full" />
      </div>
    );

  const mudouNome = nome.trim() !== perfil.nome;
  const mudouEmail = email.trim().toLowerCase() !== perfil.email.toLowerCase();

  return (
    <div className="flex flex-col gap-4">
      <Aviso aviso={aviso} onFechar={() => setAviso(null)} />

      <form onSubmit={gravarNome} className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Input
            label="Nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            autoComplete="name"
          />
        </div>
        <Button
          type="submit"
          disabled={!mudouNome}
          carregando={salvando === "nome"}
          className="mb-1.5 !w-auto"
        >
          Salvar nome
        </Button>
      </form>

      <form onSubmit={gravarEmail} className="flex flex-col">
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <Input
              label="E-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          <Button
            type="submit"
            disabled={!mudouEmail}
            carregando={salvando === "email"}
            className="mb-1.5 !w-auto"
          >
            Trocar
          </Button>
        </div>
        {perfil.emailNovo && (
          <p className="text-sm text-muda">
            Aguardando confirmação de{" "}
            <strong className="text-grafite">{perfil.emailNovo}</strong>: clique
            nos links enviados para os dois e-mails. Até lá o login continua
            com {perfil.email}.
          </p>
        )}
      </form>

      {/* Trocar senha: recolhido até ser clicado */}
      <div className="border-t border-borda/50 pt-3">
        <button
          type="button"
          onClick={() => setVerSenha((v) => !v)}
          aria-expanded={verSenha}
          className="flex w-full items-center justify-between rounded-lg py-1 text-left font-semibold text-grafite hover:text-ardosia"
        >
          Trocar senha
          <ChevronDown
            size={18}
            className={`text-muda transition ${verSenha ? "rotate-180" : ""}`}
          />
        </button>

        {verSenha && (
          <form onSubmit={gravarSenha} className="mt-2 flex flex-col gap-1">
            <Input
              label="Senha atual"
              type={tipoDaSenha(mostrarSenhas)}
              className={SEM_OLHO}
              value={senha.atual}
              onChange={(e) => setSenha((s) => ({ ...s, atual: e.target.value }))}
              autoComplete="current-password"
            />
            <Input
              label="Nova senha"
              type={tipoDaSenha(mostrarSenhas)}
              className={SEM_OLHO}
              value={senha.nova}
              onChange={(e) => setSenha((s) => ({ ...s, nova: e.target.value }))}
              autoComplete="new-password"
              ajuda={`${REGRA_DA_SENHA}.`}
            />
            <Input
              label="Confirmar nova senha"
              type={tipoDaSenha(mostrarSenhas)}
              className={SEM_OLHO}
              value={senha.confirmar}
              onChange={(e) =>
                setSenha((s) => ({ ...s, confirmar: e.target.value }))
              }
              autoComplete="new-password"
              erro={
                senha.confirmar && senha.confirmar !== senha.nova
                  ? "As senhas não coincidem"
                  : ""
              }
            />
            <CaixaMostrarSenha
              rotulo="Mostrar senhas"
              marcado={mostrarSenhas}
              onMudar={setMostrarSenhas}
            />
            {perfil.doisFatores && (
              <CampoCodigo
                value={senha.codigo}
                onChange={(e) => setSenha((s) => ({ ...s, codigo: e.target.value }))}
              />
            )}
            <Button
              type="submit"
              disabled={
                !senha.atual || !senha.nova || (perfil.doisFatores && !senha.codigo.trim())
              }
              carregando={salvando === "senha"}
              className="mt-2"
            >
              Trocar senha
            </Button>
          </form>
        )}
      </div>

      <SecaoDoisFatores
        abertaNoInicio={secaoInicial === "doisFatores"}
        email={perfil.email}
        onMudou={(ativa) => {
          setPerfil((p) => ({ ...p, doisFatores: ativa }));
          setSenha(SENHA_VAZIA);
          setCodigoApagar("");
        }}
      />

      {/* Apagar a conta (LGPD): recolhido até ser clicado */}
      <div className="border-t border-borda/50 pt-3">
        <button
          type="button"
          onClick={() => {
            setVerApagar((v) => !v);
            setConfirmarApagar(false);
          }}
          aria-expanded={verApagar}
          className="flex w-full items-center justify-between rounded-lg py-1 text-left font-semibold text-erro"
        >
          Apagar minha conta
          <ChevronDown
            size={18}
            className={`text-muda transition ${verApagar ? "rotate-180" : ""}`}
          />
        </button>

        {verApagar && (
          <form onSubmit={apagar} className="mt-2 flex flex-col gap-2 text-sm">
            <p className="text-grafite">Isto não pode ser desfeito:</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-muda">
              <li>o seu espaço pessoal e tudo o que está nele são apagados;</li>
              <li>
                na Família, os seus lançamentos privados são apagados e os
                outros continuam com ela, sem o seu nome;
              </li>
              <li>
                se você for o dono da Família, ela passa para quem entrou
                primeiro; se for a única pessoa, ela é apagada.
              </li>
            </ul>
            <p className="text-muda">
              Quer guardar uma cópia? Antes de apagar, baixe os seus dados no
              botão Exportar da página Transações.
            </p>
            <CampoSenha
              label="Sua senha"
              value={senhaApagar}
              onChange={(e) => {
                setSenhaApagar(e.target.value);
                setConfirmarApagar(false);
              }}
              autoComplete="current-password"
            />
            {perfil.doisFatores && (
              <CampoCodigo
                value={codigoApagar}
                onChange={(e) => {
                  setCodigoApagar(e.target.value);
                  setConfirmarApagar(false);
                }}
              />
            )}
            {confirmarApagar && (
              <p role="alert" className="font-semibold text-erro">
                Tem certeza? Clique de novo para apagar para sempre.
              </p>
            )}
            <div className="flex gap-2">
              {confirmarApagar && (
                <Button
                  type="button"
                  variante="secundario"
                  onClick={() => setConfirmarApagar(false)}
                >
                  Cancelar
                </Button>
              )}
              <Button
                type="submit"
                disabled={!senhaApagar || (perfil.doisFatores && !codigoApagar.trim())}
                carregando={salvando === "apagar"}
                variante="perigoCheio"
              >
                {confirmarApagar ? "Apagar para sempre" : "Apagar minha conta"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ModalPerfil({ aberto, onFechar, secaoInicial }) {
  return (
    <Janela aberto={aberto} titulo="Meu perfil" onFechar={onFechar}>
      <Formulario secaoInicial={secaoInicial} />
    </Janela>
  );
}
