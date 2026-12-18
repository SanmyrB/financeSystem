import { useEffect, useRef, useState } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import Button from "./button";
import CampoCodigo from "./CampoCodigo";
import Input from "./input";
import {
  ativadaDesde,
  cancelarAtivacao,
  confirmarAtivacao,
  desativar,
  iniciarAtivacao,
} from "../services/doisFatores";
import { formatarChave, mensagemErroDoisFatores } from "../utils/doisFatores";

const dataBR = (iso) => new Date(iso).toLocaleDateString("pt-BR");

// Seção "Verificação em duas etapas" de Meu perfil.
// abertaNoInicio: já vem aberta (quando a pessoa clica no lembrete)
// onMudou(ativa): avisa Meu perfil, que passa a pedir o código para trocar a
// senha e apagar a conta
// email: o da conta, para conferir a senha antes de ativar e de desativar
export default function SecaoDoisFatores({ abertaNoInicio = false, email, onMudou }) {
  const [aberta, setAberta] = useState(abertaNoInicio);
  const [desde, setDesde] = useState(undefined); // undefined = carregando | null = desativada
  const [ativacao, setAtivacao] = useState(null); // { id, qrCode, chave, link }
  const [verDesativar, setVerDesativar] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [senha, setSenha] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null); // { tipo, texto }
  const caixa = useRef(null);

  // Veio do lembrete: rola a janela até aqui
  useEffect(() => {
    if (abertaNoInicio) caixa.current?.scrollIntoView({ block: "center" });
  }, [abertaNoInicio]);

  useEffect(() => {
    ativadaDesde()
      .then(setDesde)
      .catch((err) => {
        setDesde(null);
        setAviso({ tipo: "erro", texto: mensagemErroDoisFatores(err) });
      });
  }, []);

  async function executar(acao) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
    } catch (err) {
      setAviso({ tipo: "erro", texto: mensagemErroDoisFatores(err) });
    } finally {
      setOcupado(false);
    }
  }

  const comecar = (e) => {
    e.preventDefault();
    return executar(async () => {
      setAtivacao(await iniciarAtivacao(email, senha));
      setSenha("");
      setCodigo("");
    });
  };

  const confirmar = (e) => {
    e.preventDefault();
    return executar(async () => {
      await confirmarAtivacao(ativacao.id, codigo);
      setAtivacao(null);
      setCodigo("");
      setDesde(new Date().toISOString());
      onMudou?.(true);
      setAviso({
        tipo: "ok",
        texto:
          "Verificação ativada. Os outros aparelhos em que você estava conectado foram desconectados e vão pedir o código no próximo login.",
      });
    });
  };

  const desistir = () =>
    executar(async () => {
      const id = ativacao.id;
      setAtivacao(null);
      setCodigo("");
      await cancelarAtivacao(id);
    });

  const confirmarDesativar = (e) => {
    e.preventDefault();
    return executar(async () => {
      await desativar(email, senha, codigo);
      setVerDesativar(false);
      setSenha("");
      setCodigo("");
      setDesde(null);
      onMudou?.(false);
      setAviso({ tipo: "ok", texto: "Verificação em duas etapas desativada." });
    });
  };

  const ativa = !!desde;

  return (
    <div ref={caixa} className="border-t border-borda/50 pt-3">
      <button
        type="button"
        onClick={() => setAberta((a) => !a)}
        aria-expanded={aberta}
        className="flex w-full items-center justify-between gap-2 rounded-lg py-1 text-left font-semibold text-grafite hover:text-ardosia"
      >
        <span className="flex items-center gap-2">
          Verificação em duas etapas
          {desde !== undefined && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                ativa ? "bg-salvia/60 text-grafite" : "bg-latte text-grafite"
              }`}
            >
              {ativa ? "Ativada" : "Recomendado"}
            </span>
          )}
        </span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-muda transition ${aberta ? "rotate-180" : ""}`}
        />
      </button>

      {aberta && (
        <div className="mt-2 flex flex-col gap-3 text-sm">
          {aviso && (
            <p
              role={aviso.tipo === "erro" ? "alert" : "status"}
              className={`rounded-xl px-4 py-3 ${
                aviso.tipo === "erro" ? "bg-erro-fundo text-erro" : "bg-salvia/60 text-grafite"
              }`}
            >
              {aviso.texto}
            </p>
          )}

          {desde === undefined && <p className="text-muda">Carregando…</p>}

          {/* Desativada, antes de começar */}
          {desde === null && !ativacao && (
            <form onSubmit={comecar} className="flex flex-col gap-2">
              <p className="text-muda">
                Além da senha, o A Par passa a pedir um código de 6 números que
                muda a cada 30 segundos, gerado por um app no seu celular
                (Google Authenticator, Microsoft Authenticator ou o seu
                gerenciador de senhas). Assim, mesmo quem descobrir a sua senha
                não entra na sua conta.
              </p>
              <Input
                label="Sua senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="current-password"
                ajuda="Para ativar, confirme que é você."
              />
              <Button
                type="submit"
                disabled={!senha}
                carregando={ocupado}
                icon={<ShieldCheck size={18} />}
              >
                Ativar
              </Button>
            </form>
          )}

          {/* Ativando: QR code e primeiro código */}
          {ativacao && (
            <form onSubmit={confirmar} className="flex flex-col gap-3">
              <ol className="flex list-decimal flex-col gap-1 pl-5 text-muda">
                <li>Instale um app autenticador no celular, se ainda não tiver.</li>
                <li>No app, escolha adicionar uma conta e leia o QR code abaixo.</li>
                <li>Digite o código de 6 números que aparecer.</li>
              </ol>
              {/* Fundo branco: o QR code é preto e não seria lido no tema escuro */}
              <div className="mx-auto rounded-xl bg-white p-3">
                <img src={ativacao.qrCode} alt="QR code para o app autenticador" className="size-44" />
              </div>
              <p className="text-center text-xs text-muda">
                Está no celular?{" "}
                <a href={ativacao.link} className="font-semibold text-ardosia underline">
                  Abrir no app autenticador
                </a>
                <br />
                Ou digite esta chave no app:{" "}
                <code className="select-all break-all font-mono text-grafite">
                  {formatarChave(ativacao.chave)}
                </code>
              </p>
              <p className="rounded-xl bg-nevoa px-3 py-2 text-xs text-muda">
                Dica: leia o QR code também num segundo aparelho, ou guarde a
                chave no seu gerenciador de senhas. Assim, se perder ou trocar
                de celular, você não perde o acesso.
              </p>
              <CampoCodigo value={codigo} onChange={(e) => setCodigo(e.target.value)} autoFocus />
              <div className="flex gap-2">
                <Button type="button" variante="secundario" onClick={desistir} disabled={ocupado}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={!codigo.trim()} carregando={ocupado}>
                  Confirmar
                </Button>
              </div>
            </form>
          )}

          {/* Ativada */}
          {ativa && !verDesativar && (
            <>
              <p className="text-muda">
                Ativada desde {dataBR(desde)}. Ao entrar, o A Par pede o código
                do app autenticador depois da senha.
              </p>
              <Button
                type="button"
                variante="secundario"
                onClick={() => {
                  setVerDesativar(true);
                  setSenha("");
                  setCodigo("");
                  setAviso(null);
                }}
              >
                Desativar
              </Button>
            </>
          )}

          {ativa && verDesativar && (
            <form onSubmit={confirmarDesativar} className="flex flex-col gap-2">
              <p className="text-muda">
                Sem a verificação, a senha volta a ser a única proteção da
                conta. Para confirmar, digite a sua senha e o código do app
                autenticador.
              </p>
              <Input
                label="Sua senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="current-password"
                autoFocus
              />
              <CampoCodigo value={codigo} onChange={(e) => setCodigo(e.target.value)} />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variante="secundario"
                  onClick={() => {
                    setVerDesativar(false);
                    setSenha("");
                  }}
                  disabled={ocupado}
                >
                  Voltar
                </Button>
                <Button
                  type="submit"
                  disabled={!senha || !codigo.trim()}
                  carregando={ocupado}
                  className="!bg-erro !text-cartao hover:!bg-erro/90"
                >
                  Desativar
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
