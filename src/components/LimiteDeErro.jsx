import { Component, useState } from "react";
import { MessageSquareWarning, RotateCw, TriangleAlert } from "lucide-react";
import Button from "./button";
import RelatarProblema from "./RelatarProblema";
import { registrarErro } from "../services/registroDeErros";

// Se uma tela quebra ao ser desenhada, mostra um aviso no lugar dela, em
// vez de deixar a página em branco, e registra o erro
// (supabase/registro-de-erros.sql). O número do erro aparece no aviso e vai
// no "Relatar o problema".
//   chave: quando muda (outra página, outro espaço), tenta desenhar de novo;
//   telaCheia: o aviso ocupa a tela toda (o limite de fora, em main.jsx).
// Em pages/home.jsx fica em volta só da página aberta: a barra lateral
// continua funcionando.
export default class LimiteDeErro extends Component {
  state = { erro: null, codigo: null };

  static getDerivedStateFromError(erro) {
    return { erro, codigo: null };
  }

  componentDidCatch(erro, info) {
    registrarErro(erro, "tela", { componentes: info?.componentStack }).then(
      (codigo) => {
        if (codigo && this.state.erro === erro) this.setState({ codigo });
      },
    );
  }

  componentDidUpdate(anterior) {
    if (this.state.erro && anterior.chave !== this.props.chave) {
      this.setState({ erro: null, codigo: null });
    }
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <TelaDeErro codigo={this.state.codigo} telaCheia={this.props.telaCheia} />
    );
  }
}

function TelaDeErro({ codigo, telaCheia }) {
  const [relatando, setRelatando] = useState(false);

  return (
    <div
      className={
        telaCheia
          ? "flex min-h-screen items-center justify-center bg-nevoa p-6"
          : "flex justify-center px-4 py-16 sm:px-6"
      }
    >
      <section role="alert" className="w-full max-w-md text-center">
        <TriangleAlert size={32} className="mx-auto text-alerta" aria-hidden />
        <h1 className="mt-3 font-titulo text-2xl font-medium text-ardosia">
          Algo deu errado nesta tela
        </h1>
        <p className="mt-2 text-sm text-grafite">
          Recarregar a página costuma resolver. Se continuar, conte para a
          gente o que você estava fazendo.
        </p>
        {codigo && (
          <p className="mt-2 text-sm text-muda">
            Erro registrado com o número <strong>#{codigo}</strong>.
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button
            onClick={() => window.location.reload()}
            icon={<RotateCw size={18} aria-hidden />}
          >
            Recarregar a página
          </Button>
          <Button
            variante="secundario"
            onClick={() => setRelatando(true)}
            icon={<MessageSquareWarning size={18} aria-hidden />}
          >
            Relatar o problema
          </Button>
        </div>
      </section>
      {relatando && <RelatarProblema onFechar={() => setRelatando(false)} />}
    </div>
  );
}
