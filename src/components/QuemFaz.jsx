// ---------------------------------------------------------------------
// "Quem faz o A Par" (plano de ação 5.6, prévia 22 aprovada em 25/12/2026)
// Janela aberta pelo link "Quem faz" no rodapé do menu (sideBar.jsx) e no
// pé da tela de entrar (TelaDeEntrada.jsx). Sem endereço próprio: o
// App.jsx não muda.
// Responde a quem não usa por não saber quem está por trás, como um app
// grátis se mantém e se dá para levar o histórico embora. Onde ficam os
// dados e o que protege a conta só repetem, em palavras simples, o que a
// Política de Privacidade já diz: ao mudar um, confira o outro.
// ---------------------------------------------------------------------
import { Link } from "react-router-dom";
import {
  DoorOpen,
  HandCoins,
  Mail,
  MapPin,
  Server,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Button from "./button";
import Janela from "./Janela";
import { CONTROLADOR, DIAS_DE_AVISO_DO_FIM, QUEM_FAZ } from "../utils/legal";
import { ROTAS } from "../utils/rotas";
import { SUPORTE } from "../utils/suporte";

// O nome vem do mesmo lugar da Política de Privacidade (CONTROLADOR); a
// cidade e a frase, de QUEM_FAZ (utils/legal.js); o contato é o e-mail do
// A Par, o mesmo do Relatar um problema (utils/suporte.js).
const TOPICOS = [
  {
    icone: HandCoins,
    titulo: "Como o A Par se mantém de graça",
    texto:
      "Hoje o A Par não cobra nada e não tem anúncio. Ele roda nos planos gratuitos dos serviços que usa (Supabase, Vercel, GitHub e Gmail). Os seus dados não são vendidos, não são alugados e não são usados para publicidade. Se um dia o A Par passar a cobrar, você fica sabendo antes e pode levar tudo.",
  },
  {
    icone: Server,
    titulo: "Onde ficam os seus dados",
    texto:
      "No banco de dados do Supabase, em servidores nos Estados Unidos. Cada espaço fica isolado: só quem participa dele tem acesso. Toda semana uma cópia de segurança criptografada é guardada por até 90 dias.",
  },
  {
    icone: ShieldCheck,
    titulo: "O que protege a sua conta",
    itens: [
      "Verificação em duas etapas, em Meu perfil: além da senha, um código do app autenticador do celular.",
      "Conexão sempre cifrada e senha forte, pedida de novo para trocar a senha ou apagar a conta.",
      "Os seus lançamentos não ficam guardados no navegador. O arquivo do extrato é lido aqui e não é enviado: só o que você confirma é gravado.",
    ],
  },
  {
    icone: DoorOpen,
    titulo: "Para levar tudo ou ir embora",
    // O prazo é o mesmo dos Termos, seção 7 (prévia 25)
    texto: `O Exportar, em Transações, baixa todos os lançamentos em planilha e a cópia da conta em JSON, para levar a outro app. Se o A Par um dia fechar, você fica sabendo com pelo menos ${DIAS_DE_AVISO_DO_FIM} dias de antecedência, e o Exportar funciona até o fim. Apagar a conta, em Meu perfil, tira os dados do banco na hora. As cópias de segurança antigas somem sozinhas em até 90 dias.`,
  },
];

export default function QuemFaz({ aberto, onFechar }) {
  return (
    <Janela
      aberto={aberto}
      titulo="Quem faz o A Par"
      subtitulo={
        <p className="mt-0.5 text-sm text-muda">
          Quem está por trás, onde ficam os seus dados e como levar tudo
          quando quiser.
        </p>
      }
      onFechar={onFechar}
      largura="max-w-2xl"
    >
      <div className="grid grid-cols-[auto_1fr] gap-4 rounded-xl border border-borda/60 bg-superficie p-5">
        <span className="grid h-12 w-12 place-items-center rounded-full border border-borda bg-cartao text-ardosia">
          <UserRound size={24} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-titulo text-lg font-medium leading-tight text-ardosia">
            {CONTROLADOR.nome}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[0.8125rem] text-muda">
            <MapPin size={15} className="shrink-0" aria-hidden />
            {QUEM_FAZ.cidade} · responsável pelos dados, como diz a Política
            de Privacidade
          </p>
          <p className="mt-2.5 text-[0.9375rem] text-grafite">{QUEM_FAZ.porQue}</p>
          {/* Texto corrido: o e-mail é comprido e a frase quebra onde couber */}
          <p className="mt-2.5 text-sm text-muda">
            <Mail size={15} className="mr-2 inline-block align-[-2px]" aria-hidden />
            Fale comigo:{" "}
            <a
              href={`mailto:${SUPORTE.email}`}
              className="font-semibold text-ardosia underline underline-offset-[3px]"
            >
              {SUPORTE.email}
            </a>{" "}
            ou pelo Relatar um problema, no menu.
          </p>
        </div>
      </div>

      <div className="mt-1.5 divide-y divide-borda/40">
        {TOPICOS.map(({ icone: Icone, titulo, texto, itens }) => (
          <section key={titulo} className="grid grid-cols-[22px_1fr] gap-3.5 px-0.5 py-4">
            <Icone size={20} className="mt-0.5 text-ardosia" aria-hidden />
            <div>
              <h3 className="font-titulo text-base font-medium text-ardosia">{titulo}</h3>
              {texto && <p className="mt-1 text-sm text-grafite">{texto}</p>}
              {itens && (
                <ul className="mt-1 list-disc space-y-1 pl-[18px] text-sm text-grafite">
                  {itens.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-1 flex flex-col gap-3 border-t border-borda/45 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex gap-5 text-sm text-muda">
          <Link
            to={ROTAS.privacidade}
            onClick={onFechar}
            className="underline underline-offset-[3px] hover:text-ardosia"
          >
            Política de Privacidade
          </Link>
          <Link
            to={ROTAS.termos}
            onClick={onFechar}
            className="underline underline-offset-[3px] hover:text-ardosia"
          >
            Termos de Uso
          </Link>
        </nav>
        <Button
          type="button"
          variante="fantasma"
          onClick={onFechar}
          className="!w-auto ring-1 ring-borda"
        >
          Fechar
        </Button>
      </div>
    </Janela>
  );
}
