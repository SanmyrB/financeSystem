# A Par: modelo do acerto

Escrito e decidido em 16/12/2026 (veja "Decisões"). Nada aqui foi implementado ainda. O objetivo é responder, antes de escrever código, a pergunta que trava a parte de casal: **como um gasto da casa pago com dinheiro de uma pessoa entra na divisão sem ser lançado duas vezes, e o que cada um vê do outro.**

O que já está decidido (06/12): o espaço compartilhado é a Família; cada pessoa mantém o próprio espaço; a divisão é **proporcional à renda**; quem sai deixa os dados com quem fica.

## O problema

Hoje, um gasto da casa pago com o seu cartão pessoal tem duas saídas ruins:
- **lançar só na Família:** a fatura do seu cartão pessoal deixa de bater com a do banco;
- **lançar nos dois espaços:** o gasto aparece duas vezes, e editar um não corrige o outro.

## A proposta em 4 ideias

1. **O gasto da casa é lançado na Família.** No formulário, a pessoa diz com o que pagou: com a Conta da Família ou com dinheiro próprio ("Meu cartão Nubank", "Minha conta"). No segundo caso, o app grava junto, no espaço pessoal de quem pagou, um **reflexo** ligado ao lançamento da Família. A fatura pessoal continua batendo, e o gasto existe uma vez só: o reflexo segue o original. Quem lança é sempre quem pagou, que é membro dos dois espaços. Por isso ninguém grava no espaço do outro, e as regras de leitura do banco não mudam.
2. **Cada pessoa tem um percentual combinado** (por exemplo, 60/40), que vale a partir de um mês. Mudar o percentual não reescreve os meses passados.
3. **O saldo compara quanto cada um deveria pagar com quanto pagou.** "Deveria" é o total dos gastos da casa vezes o percentual de cada um. "Pagou" é a soma do que saiu do dinheiro próprio da pessoa.
4. **O acerto tem dois passos.** Quem pagou registra ("Paguei R$ 800 à Ana"), e quem recebeu confirma. Cada um escolhe a própria conta, e cada lado grava o seu lançamento no próprio espaço. Um acerto ainda sem confirmação aparece como "a confirmar".

## Exemplo

Percentual combinado: você 60%, Ana 40%. Gastos da casa em dezembro:

| Gasto | Valor | Quem pagou |
|---|---|---|
| Mercado | R$ 800 | você (seu cartão) |
| Aluguel | R$ 2.000 | Ana (conta dela) |
| Luz | R$ 200 | você (Pix) |
| **Total** | **R$ 3.000** | |

| | Deveria pagar | Pagou | Saldo |
|---|---|---|---|
| Você (60%) | R$ 1.800 | R$ 1.000 | deve R$ 800 |
| Ana (40%) | R$ 1.200 | R$ 2.000 | recebe R$ 800 |

No Início da Família aparece uma frase só: **"Você deve R$ 800 à Ana"**, com o botão "Registrar acerto" e um link "Como chegamos nesse número", que abre as duas tabelas acima.

**Nas finanças pessoais**, o que você pagou pela casa e os acertos aparecem numa linha "Casa", separada dos gastos pessoais, como já acontece com os aportes. Antes do acerto, a linha mostra R$ 1.000 (com "R$ 800 a pagar à Ana"). Depois, mostra R$ 1.800, que é a sua parte. Assim, a sobra pessoal reflete o que você realmente gastou com a casa.

## O que cada um vê

- **Na Família:** descrição, valor, data, categoria e quem pagou. Nunca o nome do cartão ou da conta pessoal: o reflexo fica no espaço pessoal, que só o dono vê.
- **Renda:** um percentual proporcional à renda **revela a renda**. Quem sabe quanto ganha e qual é o percentual descobre quanto o outro ganha. Isso não tem como esconder. O que dá para fazer é combinar um percentual arredondado (60/40) em vez de usar a renda exata. O app nunca lê as entradas do espaço pessoal do outro.
- **Lançamentos privados** (de categoria privada) não entram na divisão. Se entrassem, o saldo revelaria o valor deles.

## Regras para evitar conflito

- Num gasto pago com dinheiro próprio, **só quem pagou** muda o valor, a data e a forma de pagamento, ou exclui o gasto, porque isso mexe na fatura pessoal dele. Os outros membros mudam a categoria e a descrição, e entram no aviso do item 3.2 do plano.
- **Compra parcelada da casa no cartão pessoal:** cada parcela conta no mês da fatura, nos dois espaços, pela regra que já existe (`utils/competencia.js`).
- **Sair da Família com saldo aberto:** o app mostra o saldo antes de confirmar. Sair continua permitido, e o histórico fica com quem continua. Feito em 18/12/2026, na confirmação de "Sair da Família".

## O que muda no banco (esboço)

Tudo isso roda primeiro no projeto de testes (item 2.3 do plano).

- **Tabela `familia_percentuais`** (`espaco_id`, `user_id`, `percentual`, `valido_desde`): a soma de cada mês precisa dar 100.
- **Coluna `lancamentos.pago_por`**, só na Família: o membro que pagou com dinheiro próprio, ou vazio quando foi a Conta da Família.
- **Coluna `lancamentos.reflexo_de`**, no espaço pessoal: aponta para o lançamento da Família.
  - Uma função que roda com a permissão de quem chama grava ou altera os dois juntos.
  - Um gatilho impede que outro membro mude o valor, a data ou a forma, ou exclua o gasto.
  - Nenhuma regra de leitura nova e nenhuma função com permissão elevada.
- **Tabela `acertos`** (`espaco_id`, `de`, `para`, `valor`, `data`, `confirmado_em`): com as regras de membro e de "dois fatores", como as outras tabelas.
- **Tipo novo de lançamento `acerto`:** entra na linha "Casa", não em entradas nem em gastos (`utils/metricas.js`, `sobraDoMes`).

## Decisões (16/12/2026)

Tomadas em 16/12/2026, seguindo as recomendações do rascunho:

1. **Onde lançar o gasto pago com dinheiro próprio:** na Família, com o reflexo no espaço pessoal de quem pagou. Lançar no pessoal marcado "da casa" foi descartado, porque exigiria que um membro lesse parte do espaço pessoal do outro.
2. **Percentual:** combinado e arredondado (por exemplo, 60/40). Qualquer membro propõe e o outro aceita. O app não lê as entradas do espaço pessoal do outro.
3. **Conta da Família como conta conjunta:** fica para a 2ª versão. A 1ª versão cobre "cada um paga do próprio bolso".
4. ~~**Acerto:** em dois passos. Quem pagou registra e quem recebeu confirma.~~ Trocada em 17/12/2026 pelo acerto simples (veja "Como ficou a etapa 2").
5. ~~**Finanças pessoais:** a linha "Casa" fica separada dos gastos pessoais, como os aportes.~~ Saiu em 17/12/2026, com o acerto simples.
6. **Período do saldo:** acumulado. O que não foi acertado passa para o mês seguinte, e a tela mostra o mês e o total.

## Fica para depois

- Divisão diferente num gasto específico (50/50 neste, só meu naquele).
- "Quem paga quem" com 3 ou mais pessoas. A Família aceita até 6, e o percentual e o saldo funcionam para qualquer número. O que falta é sugerir o menor número de pagamentos.
- Os depósitos na Conta da Família como conta conjunta (decisão 3), usando o mesmo reflexo.

## Ordem sugerida

1. ~~Decisões~~ (feito em 16/12).
2. Projeto de testes (item 2.3 do plano).
3. Percentuais, `pago_por` e o reflexo. Já mostra "quem pagou quanto", sem acerto. Pronto e testado em 17/12: o SQL (`supabase/acerto-etapa-1.sql`) roda nos dois projetos e a tela está só no ambiente local. Veja "Como ficou a etapa 1".
4. Saldo e acerto simples. Pronto no ambiente local em 17/12 (`supabase/acerto-etapa-2.sql`); veja "Como ficou a etapa 2".
5. ~~Linha "Casa" nas finanças pessoais.~~ Saiu com o acerto simples.
6. Compra parcelada da casa no cartão pessoal. Só se alguém pedir.

## Como ficou a etapa 1 (17/12/2026)

O que mudou em relação ao esboço acima, ao escrever o código:

- **Tabelas da divisão:** `divisoes` (`espaco_id`, `valido_desde`, `partes` com a parte de cada pessoa, `proposto_por`, `combinada_em`) e `divisao_aceites` (quem aceitou), no lugar de `familia_percentuais`. Assim a proposta e os aceites ficam registrados, e "qualquer membro propõe e o outro aceita" (decisão 2) vale também com 3 pessoas ou mais.
- **Qual divisão vale num mês:** entre as combinadas que começam até esse mês, a combinada por último. Cada acordo novo vale do mês dele em diante.
- **Proposta que deixa de valer:** se o mês de início passar ou se alguém entrar ou sair da Família antes de todos aceitarem, ninguém mais aceita. Uma divisão combinada não muda nem é apagada; para mudar, propõe-se outra.
- **"Este mês"** é o mês de Brasília, porque o banco roda em UTC.
- **Gasto da casa pago com dinheiro próprio:** na Família ele fica sem conta e sem cartão, com `pago_por`. A regra que exigia uma conta em todo lançamento passou a aceitar esse caso, só para saídas.
- **A forma de pagamento** muda no espaço pessoal (trocar a conta do reflexo) e a Família acompanha. Na Família, ninguém muda a forma.
- **Quem sai da Família ou apaga a conta:** a saída pessoal fica como um gasto comum, e quem ficou passa a poder mudar o valor ou excluir o gasto da Família.
- **Gastos de categoria privada** podem ser pagos com o próprio dinheiro; continuam fora da divisão.
- **Por enquanto, só à vista.** A compra parcelada da casa no cartão pessoal é a etapa 6 da ordem acima.

## Como ficou a etapa 2 (17/12/2026)

O app estava ficando complicado: só a etapa 1 já trouxe "Pago com", cadeados e propostas de divisão. Por isso, em 17/12/2026 o acerto ficou simples, como no Splitwise:

- **Saldo no Início da Família:** uma frase ("Você deve R$ 800 a Ana"), "Como chegamos nesse número" e "Registrar acerto".
- **O que entra:** só os gastos da casa pagos com o dinheiro de alguém. Os pagos com conta ou cartão da Família ficam de fora, porque esse dinheiro já é da casa (a conta conjunta é a decisão 3, para a 2ª versão). Cada gasto usa a divisão que vale no mês da data dele; gasto de mês sem divisão combinada fica de fora, e a conta diz quantos são.
- **O acerto é só um registro na Família** (tabela `acertos`: quem pagou, quem recebeu, valor e data). Sem confirmação de quem recebeu e sem lançamento automático nos espaços pessoais: cada um lança a transferência no próprio espaço, se quiser.
- **Quem registra** é uma das duas pessoas do acerto. O acerto não muda: quem errou apaga (quem pagou ou quem recebeu) e registra de novo.
- **Sem a linha "Casa"** nas finanças pessoais. O gasto pago com o próprio dinheiro aparece lá como "Gasto da casa", desde a etapa 1.
- **Quem saiu da Família ou apagou a conta** vira uma linha só na conta ("Quem saiu da Família"), e os acertos com essa pessoa ficam com a Família.
- **Fica para depois:** mostrar o saldo antes de "Sair da Família".
