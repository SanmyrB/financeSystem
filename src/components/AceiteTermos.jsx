import { useState } from "react";
import { supabase } from "../services/connectionLogin";
import { dadosDoAceite } from "../utils/legal";
import Button from "./button";
import CaixaAceite from "./CaixaAceite";
import { mensagemDoErro } from "../utils/erros";

// Tela para quem já tinha conta (ou quando os textos mudam de versão): o
// app só abre depois do aceite. Ao aceitar, o Supabase devolve a sessão
// atualizada (evento USER_UPDATED) e o App sai desta tela sozinho.
export default function AceiteTermos() {
  const [aceito, setAceito] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  async function continuar(e) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    const { error } = await supabase.auth.updateUser({ data: dadosDoAceite() });
    setEnviando(false);
    if (error) {
      console.error(error);
      setErro(mensagemDoErro(error));
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={continuar}
        className="flex w-full max-w-lg flex-col gap-4 rounded-2xl bg-cartao p-8 text-grafite shadow-lg"
      >
        <h1 className="text-2xl">Termos de Uso e Privacidade</h1>
        <p className="text-sm leading-relaxed text-muda">
          Publicamos os Termos de Uso e a Política de Privacidade do A Par. Eles
          explicam, conforme a LGPD, quais dados guardamos, para quê, com quem
          compartilhamos e como você pode baixar, corrigir ou apagar os seus
          dados. Para continuar, leia e aceite.
        </p>
        <CaixaAceite marcado={aceito} onMudar={setAceito} />
        {erro && <p className="text-sm text-erro">{erro}</p>}
        <Button type="submit" disabled={!aceito} carregando={enviando}>
          Continuar
        </Button>
        <button
          type="button"
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-muda hover:text-ardosia"
        >
          Agora não (sair)
        </button>
      </form>
    </div>
  );
}
