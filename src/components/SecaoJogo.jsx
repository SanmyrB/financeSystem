import { useState } from "react";
import { Bird } from "lucide-react";
import { ligarJogo } from "../services/ninho";
import { jogoLigado } from "../utils/ninho";
import { mensagemDoErro } from "../utils/erros";

// Seção de Configurações que liga e desliga o ninho do Renato (a
// gamificação do Início). Desligado, o card some do Início e as olhadas
// param de contar; o barro já juntado fica guardado para quando voltar.
export default function SecaoJogo({ session }) {
  const [ligado, setLigado] = useState(() => jogoLigado(session));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function alternar() {
    const novo = !ligado;
    setLigado(novo);
    setSalvando(true);
    setErro("");
    try {
      await ligarJogo(novo);
    } catch (err) {
      console.error(err);
      setLigado(!novo);
      setErro(mensagemDoErro(err));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section
      data-tour="jogo"
      aria-labelledby="titulo-jogo"
      className="flex flex-col gap-4 rounded-xl border border-borda/60 bg-cartao p-4 md:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2
            id="titulo-jogo"
            className="flex items-center gap-2 text-xl font-medium"
          >
            <Bird size={20} className="text-ardosia" aria-hidden />
            Ninho do Renato
          </h2>
          <p className="text-sm text-muda">
            Cada dia em que você abre o Início vira uma bolinha de barro no
            ninho do joão-de-barro. Desligado, o ninho sai do Início e as
            olhadas param de contar. O barro que você já juntou fica guardado.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={ligado}
          aria-labelledby="titulo-jogo"
          disabled={salvando}
          onClick={alternar}
          className={`relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-60 ${
            ligado ? "bg-ardosia" : "bg-borda"
          }`}
        >
          <span
            aria-hidden
            className={`inline-block size-5 rounded-full bg-cartao shadow transition ${
              ligado ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>
      <p className="text-sm text-grafite" aria-live="polite">
        {ligado ? "O ninho aparece no Início." : "O ninho está desligado."}
      </p>
      {erro && (
        <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">
          {erro}
        </p>
      )}
    </section>
  );
}
