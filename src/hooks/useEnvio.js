import { useRef, useState } from "react";
import { mensagemDoErro } from "../utils/erros";

// Gravação das janelas de formulário: salvando (o botão mostra "Aguarde…"),
// o erro que fica na tela até a próxima tentativa e a trava contra envio
// duplo (um segundo Enter ou clique enquanto o primeiro ainda está no
// banco não grava de novo).
// enviar(acao, mensagem?): acao faz a gravação e o que vem depois dela
// (avisar, fechar); mensagem(err) dá o texto do erro. Devolve true se deu
// certo, false se falhou ou se já havia um envio em andamento.
export default function useEnvio() {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const enviando = useRef(false);

  async function enviar(acao, mensagem = (err) => mensagemDoErro(err)) {
    if (enviando.current) return false;
    enviando.current = true;
    setSalvando(true);
    setErro("");
    try {
      await acao();
      return true;
    } catch (err) {
      console.error(err);
      setErro(mensagem(err));
      return false;
    } finally {
      enviando.current = false;
      setSalvando(false);
    }
  }

  return { salvando, erro, setErro, enviar };
}
