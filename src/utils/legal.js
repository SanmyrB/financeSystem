// ---------------------------------------------------------------------
// Termos de Uso e Política de Privacidade (LGPD)
// Os textos ficam em pages/privacidade.jsx e pages/termos.jsx.
//
// O aceite fica no cadastro do login (user_metadata.termos_versao e
// termos_aceitos_em): no cadastro, junto com o signUp; para quem já tinha
// conta, na tela de aceite (components/AceiteTermos.jsx).
// Ao mudar algo importante nos textos, troque VERSAO_TERMOS: todo mundo vê
// a tela de aceite de novo no próximo acesso.
// ---------------------------------------------------------------------
import { dataBR } from "./datas";

// 2026-12-16: registros de erro (supabase/registro-de-erros.sql)
// 2026-12-17: e-mails do login enviados pelo Gmail do A Par (Google)
// 2026-12-19: Família como janela das contas pessoais (categorias divididas)
// 2026-12-22: Política cita a aba aberta em Metas e investimentos
// 2026-12-26: Termos prometem pelo menos 60 dias de aviso se o A Par fechar
export const VERSAO_TERMOS = "2026-12-26";

// Se o A Par for encerrado, quantos dias antes todo mundo fica sabendo (pelo
// sino) e o Exportar continua funcionando. Os Termos (seção 7) e a janela
// "Quem faz" usam este número: mudá-lo pede uma VERSAO_TERMOS nova.
export const DIAS_DE_AVISO_DO_FIM = 60;

// "2026-12-11" -> "11/12/2026"
export const dataDaVersao = (versao = VERSAO_TERMOS) => dataBR(versao);

// Quem responde pelos dados (controlador, na LGPD) e o canal para pedidos
export const CONTROLADOR = {
  nome: "Sanmyr Bezerra de Moura Albuquerque",
  email: "sanmyrb@gmail.com",
};

// O resto do que a janela "Quem faz" (components/QuemFaz.jsx) diz dele
export const QUEM_FAZ = {
  cidade: "São Carlos (SP)",
  porQue:
    "Fiz o A Par para organizar as contas da casa a dois: quem pagou o quê, quanto cada um deve e quanto sobra no mês, sem planilha.",
};

// O usuário logado já aceitou a versão atual?
export const precisaAceitarTermos = (usuario) =>
  !!usuario && usuario.user_metadata?.termos_versao !== VERSAO_TERMOS;

// O que vai para user_metadata ao aceitar
export const dadosDoAceite = (agora = new Date()) => ({
  termos_versao: VERSAO_TERMOS,
  termos_aceitos_em: agora.toISOString(),
});
