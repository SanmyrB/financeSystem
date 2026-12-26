import { Link } from "react-router-dom";
import DocumentoLegal, { Lista, Secao } from "../components/DocumentoLegal";
import { CONTROLADOR, DIAS_DE_AVISO_DO_FIM } from "../utils/legal";
import { ROTAS } from "../utils/rotas";

// Termos de Uso. Ao mudar algo importante, troque VERSAO_TERMOS em
// utils/legal.js para pedir um novo aceite.
export default function Termos() {
  return (
    <DocumentoLegal titulo="Termos de Uso">
      <Secao titulo="1. O que é o A Par">
        <p>
          O A Par é uma ferramenta gratuita para organizar as finanças pessoais
          e da família: registrar entradas e saídas, planejar o orçamento,
          acompanhar metas e investimentos. Ele não é um banco, não movimenta
          dinheiro e não acessa a sua conta bancária: tudo o que aparece nele
          foi registrado por você ou pela sua Família.
        </p>
      </Secao>

      <Secao titulo="2. Aceite">
        <p>
          Ao criar uma conta ou usar o A Par, você concorda com estes Termos e
          com a{" "}
          <Link to={ROTAS.privacidade} className="text-ardosia hover:underline">
            Política de Privacidade
          </Link>
          . O A Par é para maiores de 18 anos.
        </p>
      </Secao>

      <Secao titulo="3. A sua conta">
        <Lista>
          <li>Use dados verdadeiros e um e-mail que só você acessa.</li>
          <li>
            Guarde a sua senha em segredo. O que for feito com a sua conta é
            responsabilidade sua.
          </li>
          <li>
            Se suspeitar de acesso indevido, troque a senha e avise pelo
            contato abaixo.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="4. Uso permitido">
        <p>Use o A Par só para organizar finanças de forma lícita. Não é permitido:</p>
        <Lista>
          <li>tentar acessar dados de outras pessoas ou contornar a segurança;</li>
          <li>sobrecarregar o serviço ou automatizar acessos em massa;</li>
          <li>usar o A Par para fraude, lavagem de dinheiro ou qualquer ilícito;</li>
          <li>registrar conteúdo ilegal ou ofensivo, inclusive em nomes e descrições.</li>
        </Lista>
      </Secao>

      <Secao titulo="5. Família">
        <Lista>
          <li>
            Quem cria a Família é o dono dela. A Família tem até 6 pessoas,
            contando o dono, e cada convite vale 7 dias e uma única entrada.
          </li>
          <li>
            Cada pessoa lança no próprio espaço pessoal e escolhe quais
            categorias divide com a Família, e com quem. Quem divide com você
            vê a categoria, o valor, a data e o cartão dos gastos dessas
            categorias, sem a descrição. Só quem lançou muda um lançamento.
          </li>
          <li>
            Quem sai da Família ou apaga a conta deixa de dividir os gastos. Na
            Família fica só um resumo por mês desses gastos, para o saldo de
            quem continua. Se o dono sair, a Família passa para quem entrou
            primeiro.
          </li>
          <li>Convide só pessoas em quem você confia.</li>
        </Lista>
      </Secao>

      <Secao titulo="6. Não é aconselhamento">
        <p>
          Os cálculos do A Par (saldos, sobras, metas e rendimentos) são
          estimativas feitas a partir do que você registra. Eles não são
          recomendação de investimento nem orientação contábil, fiscal ou
          jurídica. Para decisões importantes, confira com o seu banco ou com
          um profissional.
        </p>
      </Secao>

      <Secao titulo="7. Disponibilidade">
        <p>
          O A Par é gratuito e oferecido como está. Ele pode ficar fora do ar,
          mudar ou ser encerrado. Se for encerrado, avisaremos com pelo menos{" "}
          {DIAS_DE_AVISO_DO_FIM} dias de antecedência, por uma mensagem no sino
          do app, e o Exportar continua funcionando até o último dia, para
          você baixar todos os seus lançamentos e a cópia da conta inteira.
          Guarde uma cópia do que for importante (o botão Exportar da página
          Transações baixa todos os seus dados).
        </p>
      </Secao>

      <Secao titulo="8. Responsabilidade">
        <p>
          Dentro do que a lei permite, inclusive o Código de Defesa do
          Consumidor, o A Par não responde por decisões tomadas com base nas
          informações do app, por dados registrados de forma errada ou por
          falhas de terceiros, como a sua internet ou os fornecedores do
          serviço. Nada aqui afasta direitos que a lei garante a você.
        </p>
      </Secao>

      <Secao titulo="9. Encerramento">
        <p>
          Você pode apagar a sua conta quando quiser, em Meu perfil. Contas que
          descumprirem estes Termos podem ser suspensas.
        </p>
      </Secao>

      <Secao titulo="10. Propriedade">
        <p>
          O A Par (código, nome e marca) pertence ao seu mantenedor. Os dados
          que você registra são seus.
        </p>
      </Secao>

      <Secao titulo="11. Mudanças nestes Termos">
        <p>
          A data da versão fica no topo. Se mudarmos algo importante, avisamos
          no app e pedimos um novo aceite.
        </p>
      </Secao>

      <Secao titulo="12. Lei aplicável">
        <p>
          Estes Termos seguem as leis do Brasil. Eventuais disputas são
          resolvidas no foro do seu domicílio.
        </p>
      </Secao>

      <Secao titulo="13. Contato">
        <p>
          {CONTROLADOR.nome}:{" "}
          <a href={`mailto:${CONTROLADOR.email}`} className="text-ardosia hover:underline">
            {CONTROLADOR.email}
          </a>
          .
        </p>
      </Secao>
    </DocumentoLegal>
  );
}
