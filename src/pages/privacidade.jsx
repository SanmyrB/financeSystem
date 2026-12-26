import DocumentoLegal, { Lista, Secao } from "../components/DocumentoLegal";
import { CONTROLADOR } from "../utils/legal";
import { DIAS_NA_LIXEIRA } from "../utils/lixeira";

// Política de Privacidade (LGPD, Lei 13.709/2018). Ao mudar algo importante,
// troque VERSAO_TERMOS em utils/legal.js para pedir um novo aceite.
export default function Privacidade() {
  const email = (
    <a href={`mailto:${CONTROLADOR.email}`} className="text-ardosia hover:underline">
      {CONTROLADOR.email}
    </a>
  );

  return (
    <DocumentoLegal titulo="Política de Privacidade">
      <p>
        O A Par guarda dados sobre o seu dinheiro, então explicamos aqui, sem
        juridiquês, o que coletamos, para quê, com quem compartilhamos e como
        você controla tudo isso, conforme a Lei Geral de Proteção de Dados
        (LGPD).
      </p>

      <Secao titulo="1. Quem cuida dos seus dados">
        <p>
          O A Par é mantido por {CONTROLADOR.nome}, pessoa física, que é o
          responsável (o “controlador”, na LGPD) pelos dados tratados no
          serviço. Para qualquer assunto sobre os seus dados, escreva para{" "}
          {email}.
        </p>
      </Secao>

      <Secao titulo="2. Quais dados coletamos">
        <Lista>
          <li>
            <strong>Cadastro:</strong> nome, e-mail e senha. A senha é guardada
            de forma cifrada (hash) pelo nosso fornecedor de login, e nem nós
            conseguimos lê-la.
          </li>
          <li>
            <strong>O que você registra:</strong> lançamentos (valor, data,
            descrição, categoria e forma de pagamento), contas e carteiras,
            cartões (nome, limite e dias de fechamento e vencimento, nunca o
            número do cartão), orçamento, metas e investimentos.
          </li>
          <li>
            <strong>Extrato bancário (opcional):</strong> em Transações, o
            arquivo OFX ou CSV do extrato é lido no seu próprio navegador e não
            é enviado para nós. Só os movimentos que você confirmar são
            gravados.
          </li>
          <li>
            <strong>Família:</strong> de quais espaços você participa, o seu
            papel (dono ou membro), os convites que você cria e quais
            categorias do seu espaço pessoal você divide, e com quem.
          </li>
          <li>
            <strong>Avisos:</strong> quando alguém da Família passa a dividir
            (ou para de dividir) uma categoria com você, o aviso guarda quem foi
            e o nome da categoria, para avisar você no sino do app. Quando
            alguém propõe uma divisão dos gastos da casa, o aviso guarda quem
            propôs, a sua parte e o mês em que ela começa. As mensagens que o A
            Par envia ficam no mesmo lugar, com a data em que você as leu.
          </li>
          <li>
            <strong>Preferências:</strong> tema, tutoriais já vistos e a data
            em que você aceitou estes termos.
          </li>
          <li>
            <strong>Dados técnicos:</strong> registros de acesso (endereço IP,
            navegador, data e hora) guardados pelos nossos fornecedores para
            segurança.
          </li>
          <li>
            <strong>Registros de erro:</strong> quando algo quebra no app
            enquanto você está logado, guardamos a mensagem técnica do erro,
            a tela em que ele aconteceu, o navegador (por exemplo, “Chrome no
            Windows”), a versão do app e a data, ligados à sua conta. Antes
            de enviar, o app tira e-mails, códigos e valores da mensagem.
            Nenhum valor, descrição de lançamento ou outro dado financeiro
            vai junto.
          </li>
        </Lista>
        <p>
          Não pedimos senha de banco, número de cartão, CPF nem localização.
          Não usamos cookies de publicidade nem ferramentas de análise ou
          rastreamento.
        </p>
      </Secao>

      <Secao titulo="3. Para que usamos e com qual base legal">
        <Lista>
          <li>
            <strong>Fazer o A Par funcionar</strong> (saldos, orçamento,
            metas, investimentos e o espaço da Família): é necessário para o
            serviço que você pediu ao criar a conta (execução de contrato, art.
            7º, V, da LGPD).
          </li>
          <li>
            <strong>Falar com você sobre a conta</strong> (confirmação de
            cadastro, redefinição de senha e avisos de troca de senha ou de
            e-mail): também execução de contrato.
          </li>
          <li>
            <strong>Segurança</strong> (registros de acesso, confirmação de
            e-mail, limite de tentativas de login): legítimo interesse e
            proteção da sua conta (art. 7º, IX).
          </li>
          <li>
            <strong>Encontrar e corrigir falhas</strong> (registros de erro):
            legítimo interesse em manter o serviço funcionando (art. 7º, IX).
          </li>
        </Lista>
        <p>
          Não vendemos, não alugamos e não usamos os seus dados para
          publicidade.
        </p>
      </Secao>

      <Secao titulo="4. Com quem compartilhamos">
        <Lista>
          <li>
            <strong>Fornecedores que fazem o serviço funcionar:</strong>{" "}
            Supabase (banco de dados e login), Google (envio dos e-mails do
            login, como a confirmação do cadastro e a troca de senha, pelo
            Gmail do A Par), Vercel (hospedagem do site) e GitHub (onde ficam
            as cópias de segurança, criptografadas). Eles tratam os dados só para prestar esse
            serviço (são “operadores”, na LGPD).
          </li>
          <li>
            <strong>Pessoas da sua Família no A Par:</strong> quem participa
            da Família vê o orçamento e as metas da casa. Dos gastos das
            categorias que você divide, as pessoas que você escolheu veem a
            categoria, o valor, a data e o nome do cartão, sem a descrição.
            Dos aportes nas metas da casa, veem quem aportou, a data e o valor.
            O resto do seu espaço pessoal só você vê.
          </li>
          <li>
            <strong>Autoridades:</strong> quando a lei ou uma ordem judicial
            exigir.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="5. Dados guardados fora do Brasil">
        <p>
          Os servidores do Supabase, da Vercel e do GitHub que usamos ficam
          nos Estados Unidos, e o Google pode guardar os e-mails enviados
          fora do Brasil. Essa transferência internacional é necessária para prestar o
          serviço que você contratou e segue o art. 33 da LGPD, com as
          garantias contratuais e de segurança desses fornecedores.
        </p>
      </Secao>

      <Secao titulo="6. Por quanto tempo guardamos">
        <p>
          Enquanto a sua conta existir. Quando você apaga a conta (em Meu
          perfil), os dados saem do banco na hora: o espaço pessoal e tudo
          dele. Na Família fica só um resumo, por mês, dos seus gastos
          divididos (o total e a quantidade, sem categoria nem descrição),
          porque ele faz parte do saldo de quem continua. O mesmo resumo fica
          quando você sai da Família.
        </p>
        <p>
          Um lançamento que você exclui fica {DIAS_NA_LIXEIRA} dias na Lixeira, onde pode ser
          restaurado, e depois é apagado de vez. Só você vê a sua Lixeira.
          Apagar a conta não passa pela Lixeira. Os avisos do sino ficam 30 dias e
          depois são apagados.
        </p>
        <p>
          Toda semana fazemos uma cópia de segurança criptografada do banco,
          guardada por até 90 dias para recuperar os dados em caso de falha.
          Por isso, os dados de uma conta apagada ainda podem existir nessas
          cópias por até 90 dias, sem nenhum uso, até serem descartados
          automaticamente. Registros técnicos dos fornecedores são
          descartados no ciclo deles. Os registros de erro são apagados 90
          dias depois da última vez que o erro aconteceu, ou na hora, se você
          apagar a conta.
        </p>
      </Secao>

      <Secao titulo="7. Os seus direitos">
        <p>Pela LGPD (art. 18), você pode pedir a qualquer momento:</p>
        <Lista>
          <li>confirmação de que tratamos os seus dados e acesso a eles;</li>
          <li>correção de dados incompletos, errados ou desatualizados;</li>
          <li>
            anonimização, bloqueio ou eliminação de dados desnecessários ou
            tratados em desacordo com a lei;
          </li>
          <li>portabilidade dos dados;</li>
          <li>eliminação dos dados e informação sobre com quem os compartilhamos;</li>
          <li>revogação do consentimento, quando ele for a base do tratamento;</li>
          <li>oposição a um tratamento, quando cabível.</li>
        </Lista>
        <p>
          Boa parte disso você faz sozinho no app: corrigir nome e e-mail e
          apagar a conta em Meu perfil, e baixar uma cópia de todos os seus
          dados (em planilha ou no formato JSON, para levar a outro sistema)
          no botão Exportar da página Transações. Para o resto, escreva para{" "}
          {email}: respondemos em
          até 15 dias. Você também pode reclamar à Autoridade Nacional de
          Proteção de Dados (ANPD).
        </p>
      </Secao>

      <Secao titulo="8. Segurança">
        <p>
          Você pode ativar em Meu perfil a verificação em duas etapas: além da
          senha, o A Par passa a pedir um código gerado por um app autenticador
          no seu celular. A conexão é sempre cifrada (HTTPS), cada espaço fica isolado no banco
          de dados (só quem participa dele tem acesso), a senha precisa ser
          forte e é pedida de novo para trocar a senha ou apagar a conta, as
          cópias de segurança são criptografadas e o sistema passa por
          revisões de segurança. Nenhum sistema é 100%
          seguro: se acontecer um incidente que possa causar risco ou dano
          relevante a você, avisamos você e a ANPD.
        </p>
      </Secao>

      <Secao titulo="9. O que fica no seu navegador">
        <p>
          O A Par guarda no armazenamento local do navegador: a sessão de
          login, o tema, o espaço aberto, a aba aberta em Metas e
          investimentos, os tutoriais já vistos, um convite
          pendente e, até você concluir, as respostas do primeiro acesso. Nada
          disso é usado para rastrear você. Ao sair da conta, a sessão e as
          respostas do primeiro acesso são apagadas.
        </p>
      </Secao>

      <Secao titulo="10. Idade">
        <p>O A Par é para maiores de 18 anos.</p>
      </Secao>

      <Secao titulo="11. Mudanças nesta política">
        <p>
          A data da versão fica no topo. Se mudarmos algo importante, avisamos
          no app e pedimos um novo aceite.
        </p>
      </Secao>

      <Secao titulo="12. Contato">
        <p>Dúvidas e pedidos sobre os seus dados: {email}.</p>
      </Secao>
    </DocumentoLegal>
  );
}
