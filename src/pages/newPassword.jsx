import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { sessaoAtual } from "../services/sessao";
import { sair, salvarSenhaNova } from "../services/perfil";
import Input from "../components/input";
import { CaixaMostrarSenha } from "../components/CampoSenha";
import { SEM_OLHO, tipoDaSenha } from "../components/senhaVisivel";
import Button from "../components/button";
import TelaDeEntrada from "../components/TelaDeEntrada";
import { useIrParaEntrada } from "../hooks/useEntrada";
import { REGRA_DA_SENHA, avaliarSenha } from "../utils/passwordStrenght";
import { mensagemErroPerfil } from "../utils/perfil";
import { ROTAS } from "../utils/rotas";

// Com o fluxo PKCE (ver connectionLogin.js), o link só abre a sessão no
// mesmo navegador em que a redefinição foi pedida, e só uma vez
const LINK_NAO_ABRIU =
  "Este link não abriu aqui. Ele pode ter expirado, já ter sido usado ou ter sido aberto em outro navegador. Peça um novo link e abra-o no mesmo navegador em que fez o pedido.";

// onSenhaAlterada: libera o app da trava de recuperação (ver App.jsx)
const NewPassword = ({ onSenhaAlterada }) => {
  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [mostrar, setMostrar] = useState(false); // "Mostrar senhas"
  // Sem sessão, o link não serviu: avisa antes de a pessoa digitar a senha
  const [semSessao, setSemSessao] = useState(false);

  useEffect(() => {
    let ativo = true;
    // getSession espera o cliente terminar de ler o link. Se nem isso
    // responder, o link também não serviu.
    sessaoAtual()
      .then((sessao) => {
        if (ativo && !sessao) setSemSessao(true);
      })
      .catch((err) => {
        console.error(err);
        if (ativo) setSemSessao(true);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const senha = avaliarSenha(formData.password);
  const irParaEntrada = useIrParaEntrada();

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }
  async function handleNewPassword(e) {
    e.preventDefault();
    if (!senha.forte || formData.password !== formData.confirmPassword) return;
    setEnviando(true);
    setErro("");
    try {
      await salvarSenhaNova(formData.password);
    } catch (error) {
      console.error(error);
      setEnviando(false);
      // Senha igual à atual, senha recusada pelo servidor etc. dizem o
      // motivo; o resto (sessão perdida, link vencido) cai no aviso do link
      setErro(mensagemErroPerfil(error, LINK_NAO_ABRIU));
      return;
    }
    setEnviando(false);
    onSenhaAlterada?.();
    // Esta rota não tem guarda de sessão: depois de sair, vai à mão
    await sair();
    irParaEntrada("Senha alterada. Entre com a senha nova.");
  }

  // A sessão aberta pelo link só serve para trocar a senha: quem desiste sai
  async function handleVoltar() {
    await sair();
    irParaEntrada();
  }

  if (semSessao) {
    return (
      <TelaDeEntrada>
        <div className="flex flex-col gap-4">
          <h1 className="mb-2 text-[1.75rem] font-medium">
            Crie uma senha nova
          </h1>
          <p role="alert" className="text-sm text-erro">
            {LINK_NAO_ABRIU}
          </p>
          <Link
            to={ROTAS.redefinirSenha}
            className="w-fit rounded text-sm font-semibold text-ardosia underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
          >
            Pedir um novo link
          </Link>
          <Link
            to={ROTAS.entrada}
            className="w-fit rounded text-sm font-semibold text-ardosia underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
          >
            Voltar para o login
          </Link>
        </div>
      </TelaDeEntrada>
    );
  }

  return (
    <TelaDeEntrada>
      <form className="flex flex-col gap-4" onSubmit={handleNewPassword}>
        <h1 className="mb-2 text-[1.75rem] font-medium">
          Crie uma senha nova
        </h1>
        <Input
          label="Senha nova"
          type={tipoDaSenha(mostrar)}
          className={SEM_OLHO}
          name="password"
          value={formData.password}
          onChange={handleChange}
          required
          erro={
            formData.password && !senha.forte
              ? `Use ${REGRA_DA_SENHA}`
              : ""
          }
        />
        <div className="flex flex-col">
          <Input
            label="Confirmar senha"
            type={tipoDaSenha(mostrar)}
            className={SEM_OLHO}
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleChange}
            required
            erro={
              formData.confirmPassword &&
              formData.confirmPassword !== formData.password
                ? "As senhas não coincidem"
                : ""
            }
          />
          <CaixaMostrarSenha
            rotulo="Mostrar senhas"
            marcado={mostrar}
            onMudar={setMostrar}
          />
        </div>
        {erro && (
          <p role="alert" className="text-sm text-erro">
            {erro}
          </p>
        )}
        <Button type="submit" carregando={enviando}>
          Salvar senha nova
        </Button>
        <button
          type="button"
          onClick={handleVoltar}
          className="mt-2 w-fit rounded text-left text-sm font-semibold text-ardosia underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
        >
          Voltar para o login
        </button>
      </form>
    </TelaDeEntrada>
  );
};

export default NewPassword;
