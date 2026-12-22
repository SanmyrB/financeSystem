import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Users } from "lucide-react";
import Button from "../components/button";
import Carregando from "../components/Carregando";
import FaixaDeErro from "../components/FaixaDeErro";
import { mensagemFamilia } from "../services/familia";
import {
  aceitarConvite,
  guardarConvitePendente,
  limparConvitePendente,
  verConvite,
} from "../services/convite";
import { DIAS_DO_CONVITE } from "../utils/familia";
import { ROTAS } from "../utils/rotas";

// Explicação de cada situação que ver_convite (SQL) devolve. As que não
// estão aqui são "ok" e "ja_membro", que têm tela própria.
const MENSAGENS = {
  invalido: "Este link de convite não existe. Peça um link novo.",
  expirado: `Este convite venceu (vale ${DIAS_DO_CONVITE} dias). Peça um link novo.`,
  usado: "Este convite já foi usado. Peça um link novo.",
  outra_familia:
    "Você já participa de outra Família. Para entrar nesta, saia da atual em Configurações.",
  cheio: "Esta Família já está com o número máximo de pessoas.",
};

function Moldura({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-nevoa p-4">
      <div className="w-full max-w-md rounded-2xl bg-cartao p-6 shadow-lg md:p-8">
        <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-celeste/25 text-ardosia">
          <Users size={24} aria-hidden />
        </span>
        {children}
      </div>
    </div>
  );
}

// Ainda sem conta (ou não entrou): guarda o convite e manda para o login
function ConviteDeslogado() {
  const navigate = useNavigate();
  return (
    <Moldura>
      <h1 className="text-2xl font-medium text-ardosia">
        Você recebeu um convite
      </h1>
      <p className="mt-2 text-sm text-muda">
        Alguém quer organizar as finanças da casa com você no A{" "}Par. Entre na
        sua conta ou crie uma para aceitar. Depois de entrar, você volta para
        este convite.
      </p>
      <Button className="mt-6" onClick={() => navigate(ROTAS.entrada)}>
        Entrar ou criar conta
      </Button>
    </Moldura>
  );
}

function ConviteAceitar({ codigo }) {
  const navigate = useNavigate();
  const [convite, setConvite] = useState(null);
  const [erro, setErro] = useState("");
  const [aceitando, setAceitando] = useState(false);

  useEffect(() => {
    let ativo = true;
    verConvite(codigo)
      .then((c) => {
        if (!ativo) return;
        // Situações sem volta: o convite deixa de ser lembrado
        if (c.situacao !== "ok") limparConvitePendente();
        setConvite(c);
      })
      .catch((err) => {
        console.error(err);
        if (ativo) setErro(mensagemFamilia(err));
      });
    return () => {
      ativo = false;
    };
  }, [codigo]);

  function irParaOApp() {
    limparConvitePendente();
    navigate(ROTAS.inicio, { replace: true });
  }

  async function aceitar() {
    setAceitando(true);
    setErro("");
    try {
      await aceitarConvite(codigo);
      navigate(ROTAS.inicio, { replace: true });
    } catch (err) {
      console.error(err);
      setErro(mensagemFamilia(err));
      setAceitando(false);
    }
  }

  if (!convite && !erro) return <Carregando telaCheia />;

  if (convite?.situacao === "ja_membro")
    return (
      <Moldura>
        <h1 className="text-2xl font-medium text-ardosia">
          Você já está na {convite.familia}
        </h1>
        <Button className="mt-6" onClick={irParaOApp}>
          Ir para o app
        </Button>
      </Moldura>
    );

  if (convite && convite.situacao !== "ok")
    return (
      <Moldura>
        <h1 className="text-2xl font-medium text-ardosia">
          Não deu para usar este convite
        </h1>
        <p className="mt-2 text-sm text-muda">{MENSAGENS[convite.situacao]}</p>
        <Button className="mt-6" onClick={irParaOApp}>
          Ir para o app
        </Button>
      </Moldura>
    );

  return (
    <Moldura>
      {convite && (
        <>
          <h1 className="text-2xl font-medium text-ardosia">
            Entrar na {convite.familia}?
          </h1>
          <p className="mt-2 text-sm text-muda">
            <strong className="text-grafite">{convite.convidado_por}</strong>{" "}
            convidou você para organizar as finanças da casa juntos.
          </p>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muda">
            <li>
              Você continua lançando no seu espaço pessoal. Só aparecem na
              Família os gastos das categorias que você escolher dividir.
            </li>
            <li>
              Na Família, os outros veem a categoria, o valor e a data desses
              gastos. A descrição continua só sua.
            </li>
            <li>Dá para sair quando quiser, em Configurações.</li>
          </ul>
        </>
      )}
      <FaixaDeErro className="mt-4">{erro}</FaixaDeErro>
      <div className="mt-6 flex flex-col gap-2">
        {convite && (
          <Button onClick={aceitar} carregando={aceitando}>
            Entrar na Família
          </Button>
        )}
        <Button variante="fantasma" onClick={irParaOApp}>
          Agora não
        </Button>
      </div>
    </Moldura>
  );
}

// Rota do convite (ROTAS.convite). Funciona com ou sem login: o código fica
// guardado e, depois do login (e do primeiro acesso, se for conta nova), o
// app volta para cá (pages/home.jsx).
// telaAntes: o que o App mostra no lugar do convite enquanto a configuração
// inicial está sendo verificada ou ainda falta (App.jsx). O convite é guardado
// mesmo assim.
export default function Convite({ session, telaAntes }) {
  const { codigo } = useParams();

  useEffect(() => {
    if (codigo) guardarConvitePendente(codigo);
  }, [codigo]);

  if (!session) return <ConviteDeslogado />;
  return telaAntes ?? <ConviteAceitar codigo={codigo} />;
}
