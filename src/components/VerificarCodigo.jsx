import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { supabase } from "../services/connectionLogin";
import { verificarCodigo } from "../services/doisFatores";
import { mensagemErroDoisFatores } from "../utils/doisFatores";
import { CONTROLADOR } from "../utils/legal";
import Button from "./button";
import CampoCodigo from "./CampoCodigo";

// Segunda etapa do login, para quem ativou a verificação em duas etapas.
// Aparece no lugar de qualquer página interna enquanto a sessão estiver só
// com a senha (utils/doisFatores.js). Ao acertar o código, o Supabase
// devolve a sessão nova (evento MFA_CHALLENGE_VERIFIED) e o App sai desta
// tela sozinho.
export default function VerificarCodigo() {
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  async function confirmar(e) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      await verificarCodigo(codigo);
    } catch (err) {
      setErro(mensagemErroDoisFatores(err));
      setCodigo("");
      setEnviando(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={confirmar}
        className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-cartao p-8 text-grafite shadow-lg"
      >
        <ShieldCheck size={32} className="text-ardosia" aria-hidden />
        <h1 className="text-2xl">Verificação em duas etapas</h1>
        <p className="text-sm leading-relaxed text-muda">
          Abra o app autenticador no celular e digite o código de 6 números do
          A Par.
        </p>
        <CampoCodigo
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          autoFocus
          erro={erro}
        />
        <Button type="submit" disabled={!codigo.trim()} carregando={enviando}>
          Confirmar
        </Button>
        <button
          type="button"
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-muda hover:text-ardosia"
        >
          Sair
        </button>
        <p className="border-t border-borda/50 pt-3 text-xs leading-relaxed text-muda">
          Perdeu o acesso ao app autenticador? Escreva para{" "}
          <a href={`mailto:${CONTROLADOR.email}`} className="underline">
            {CONTROLADOR.email}
          </a>{" "}
          usando o e-mail da sua conta, para confirmarmos que é você e
          desligarmos a verificação.
        </p>
      </form>
    </div>
  );
}
