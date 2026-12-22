import { useState } from "react";
import { avisar } from "../utils/avisos";

// Botões que gravam, um de cada vez: qual está em andamento (para o botão
// mostrar "Aguarde…" e os outros ficarem parados), o erro da última
// tentativa e o aviso curto quando dá certo.
// mensagem(err): o texto do erro (ex.: mensagemFamilia); o erro em si vai
// para o console
// executar(qual, acao, aviso?) devolve true se deu certo.
export default function useAcao(mensagem) {
  const [ocupado, setOcupado] = useState("");
  const [erro, setErro] = useState("");

  async function executar(qual, acao, aviso) {
    setOcupado(qual);
    setErro("");
    try {
      await acao();
      if (aviso) avisar(aviso);
      return true;
    } catch (err) {
      console.error(err);
      setErro(mensagem(err));
      return false;
    } finally {
      setOcupado("");
    }
  }

  return { ocupado, erro, setErro, executar };
}
