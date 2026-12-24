# A Par

**Fique a par.** Finanças pessoais e do casal, com transparência e organização.

A ideia deste projeto é desenvolver um sistema de gestão financeira pessoal, que traga transparência e organização.

No momento, o sistema possui seis abas: Início, Transações, Carteira, Orçamento, Metas e investimentos, e Configurações. No computador, elas ficam na barra lateral. No celular, ficam numa barra de abas embaixo da tela: Início, Transações, Carteira e Orçamento aparecem direto, e o botão Mais abre o menu completo, com as outras abas, o tutorial e o botão de sair.

O círculo com a inicial, no canto de cada tela, abre o menu da conta: Meu perfil, Família e a escolha entre o tema claro e o escuro.

## Acesso

Para usar o sistema, é preciso criar uma conta com nome, e-mail e senha. A senha deve ter pelo menos 12 caracteres, com letra maiúscula, letra minúscula, número e símbolo. Depois do cadastro, o sistema envia um link de confirmação para o e-mail informado.

Quem esquecer a senha pode pedir a redefinição na tela de login. O sistema envia um link para o e-mail, que leva a uma tela onde a nova senha é cadastrada.

## Tutorial

Cada aba tem um tour guiado, que aparece sozinho na primeira vez que a pessoa a abre e destaca as principais partes da tela. O do Início é curto de propósito, porque quem testou achou o app com informação demais: só o botão de registrar, o resumo do mês (com o olho de ocultar valores) e o ninho do Renato. Os tours podem ser pulados a qualquer momento, e o da tela aberta pode ser revisto pelo menu, em Ver tutorial (no celular, em Mais › Ver tutorial). Cada um aparece sozinho só uma vez por pessoa, mesmo em outro aparelho.

## Botões, confirmações e erros

Os botões dizem o que fazem ("Criar cartão", "Salvar alterações", "Registrar aporte"), e cada ação termina com uma confirmação curta no canto da tela, com o mesmo verbo ("Cartão criado"). Quando algo dá errado, a mensagem diz o que aconteceu e o que fazer: sem internet, sessão encerrada, falta de permissão ou nome repetido (`src/utils/erros.js`). Um mês sem lançamentos indica onde registrar o primeiro.

As janelas (nova transação, categoria, cartão, carteira, meta, aplicação, movimento e as demais) só fecham pelo X, pelo Cancelar ou pela tecla Esc. Clicar fora não fecha, para um clique sem querer não apagar o que foi digitado.

A janela "Nova transação" não fecha ao salvar: ela fica pronta para a próxima, com a mesma data, tipo, conta e forma de pagamento, e mostra quantas foram lançadas desde que abriu. Para sair, é só fechar no X. A lista de categorias termina em "+ Nova categoria", que abre ali mesmo os campos Nome e, na saída, Classificação; a categoria criada já fica escolhida, sem perder o que estava preenchido. Categoria privada e valor orçado continuam em Orçamento.

Se uma tela quebrar, aparece um aviso no lugar dela, e não a página em branco, com o número do erro e os botões "Recarregar a página" e "Relatar o problema". A barra lateral continua funcionando, e trocar de aba tenta desenhar a tela de novo (`src/components/LimiteDeErro.jsx`).

## E-mails do login

Os e-mails de confirmação do cadastro, de "Esqueceu a senha?" e de troca de e-mail saem do Gmail do A Par (a.par.financas@gmail.com). Eles são enviados pelo SMTP próprio configurado no Supabase, em Authentication › Emails › SMTP Settings, com uma senha de app do Google. Sem isso, o Supabase só manda e-mail para quem é do time da organização, e no máximo 2 por hora. Os textos em português ficam em Authentication › Emails › Templates. O Gmail gratuito tem um limite diário de algumas centenas de envios, que sobra para o tamanho atual.

## Relatar um problema

No menu, abaixo de Ver tutorial (no celular, em Mais), o item Relatar um problema abre uma janela que promete resposta em até 2 dias úteis. O botão "Escrever o e-mail" abre o e-mail da pessoa já com o assunto, um roteiro ("O que aconteceu", "O que você esperava") e os detalhes: a página, a data, a versão do app, o navegador e o número do último erro registrado. Quem usa e-mail no navegador, em que o botão não abre nada, pode copiar o endereço e os detalhes. O e-mail e o prazo ficam em `src/utils/suporte.js`. O e-mail é o Gmail do A Par (a.par.financas@gmail.com), o mesmo que envia os e-mails do login. O contato da Política de Privacidade continua o do controlador.

## Registro de erros

Quando algo que o app não esperava dá errado com alguém logado (uma tela que quebra, um erro solto na página ou uma mensagem genérica de "o servidor não respondeu"), o navegador manda um resumo técnico para a tabela `erros_app` do Supabase. Isso inclui a mensagem, a parte do código, a página, o navegador resumido e a versão (o commit publicado). Antes de mandar, o app tira e-mails, ids, códigos de link e valores (`src/utils/registroDeErros.js`). Não são registrados os erros esperados (sem internet, sessão vencida, publicação nova), os de extensões ou antivírus nem, no `npm run dev`, nenhum erro. Para testar o envio, use `npm run build` e `npm run preview`.

O banco só aceita pela função `registrar_erro` (`supabase/registro-de-erros.sql`, rodado no SQL Editor). O mesmo erro em 24 h só soma uma vez, há limite de 20 erros novos por pessoa e 300 no total por hora, e cada erro some 90 dias depois da última ocorrência, ou na hora em que a pessoa apaga a conta. Ninguém lê a tabela pelo app: os erros são vistos no painel (Table Editor › erros_app). O número que aparece na tela de erro e no e-mail do Relatar um problema é o id da linha.

## Sino de avisos

O sino no alto de cada tela, ao lado do olho, mostra os avisos dos últimos 30 dias, com um número quando há algo novo. Abrir o sino marca tudo como lido; o que era novo fica destacado até fechar.

- **Família:** quando outra pessoa exclui ou edita um lançamento que você fez, chega um aviso com quem foi, quando e o que mudou ("Valor: R$ 85,00 → R$ 90,00"). Na exclusão, o aviso traz "Restaurar" enquanto o lançamento estiver na Lixeira. A compra parcelada excluída inteira vira um aviso só. Não geram aviso: o que a própria pessoa faz, lançamentos privados, o espaço pessoal e as mudanças que o próprio banco faz. Quem sai da Família deixa de ver os avisos dela.
- **Proposta de divisão:** quando alguém propõe uma divisão dos gastos da casa, as outras pessoas da Família recebem um aviso com quem propôs, a parte de cada uma e o mês em que começa ("Sua parte: 40% (60% para Ana), a partir de janeiro de 2027"). "Ver a proposta" leva a Configurações › Família, onde se aceita ou recusa. Se a proposta for retirada ou recusada, o aviso some (`supabase/avisos-divisao.sql`).
- **Mensagens do A Par:** o administrador escreve mensagens para todas as contas ou para uma pessoa (pelo e-mail da conta). Elas aparecem no sino assinadas "A Par", só como texto: um link não fica clicável.

Tudo fica no banco (`supabase/avisos.sql`): um gatilho grava o aviso quando o lançamento muda, e as tabelas `avisos`, `mensagens` e `administradores` não abrem para o app; tudo passa por funções que conferem quem pede. O agendador do banco apaga, toda madrugada, o que passou de 30 dias.

**Administrador.** O administrador é uma conta separada, cujo e-mail fica só no `supabase/avisos.sql` (seção 8, fora do git); é esse arquivo que a cadastra, nunca o app. Para ela, o menu da conta ganha "Mensagens do A Par": escrever, enviar (com confirmação), ver as enviadas com quantas pessoas leram e apagar uma mensagem do sino de todos. Todas as funções de administrador exigem a verificação em duas etapas na conta do administrador.

## Ocultar valores

O olho no alto de cada tela esconde todos os valores em reais do app, inclusive os números dos gráficos, até ser tocado de novo. A escolha fica guardada no aparelho. Continuam aparecendo os campos em que a pessoa digita um valor, o valor da parcela calculado enquanto ela digita, a configuração inicial e os arquivos do Exportar.

## Início

A aba Início tem como objetivo apresentar as principais informações ao usuário, como o saldo, o total de entradas e o total de saídas, comparando-os com o que foi orçado.

O alto da tela é um bloco marrom, o único que chama atenção na página. Ele abre com uma frase que diz quanto sobrou no mês (ou quanto saiu a mais do que entrou) e, embaixo, o que entrou, o que saiu, o que foi investido e o que está nas contas. O valor investido fica à parte, pois investir não é gastar. O resto da página fica direto no fundo, sem caixas: os gráficos, o ritmo de gastos e, no fim, o ninho e a revisão da semana.

A Família cuida só dos gastos da casa, não das entradas: a renda de cada um fica no espaço pessoal. Por isso, no Início da Família o bloco marrom diz quanto somaram os gastos da casa no mês ("Os gastos da casa somam R$ 2.300,00 em dezembro até agora"), sem entradas, sobra, previsão e saldo das contas, e o gráfico "Da renda até a sobra" não aparece; os gastos por categoria ocupam a largura toda. Em Transações e no Orçamento da Família também não aparecem os totais de entradas e de sobra, e a nova transação lá é sempre uma saída.

No espaço Família, logo abaixo do bloco marrom fica o acerto da casa: uma frase que diz o que fazer para acertar, sem tom de cobrança: "Para acertar, passe R$ 800,00 para Ana", "Para acertar, Ana passa R$ 800,00 para você" ou "Você está em dia com a casa". O saldo é acumulado, não muda com o mês escolhido, e soma os gastos da casa pagos com o dinheiro de cada um, mês a mês, pela divisão combinada que valia no mês. Gastos pagos com conta ou cartão da Família não entram, porque esse dinheiro já é da casa. Também ficam de fora os gastos de categorias privadas e os de meses sem divisão combinada (a conta diz quantos são). "Como chegamos nesse número" abre a conta de cada pessoa e a lista dos acertos. "Registrar acerto" grava quem pagou quanto a quem, já preenchido com o valor que zera a conta. Quem registra é uma das duas pessoas do acerto, que não muda depois: quem errou apaga e registra de novo. O acerto não mexe nas contas pessoais de ninguém; para a transferência aparecer na conta, cada um lança a saída ou a entrada no próprio espaço. As regras ficam no banco (`supabase/acerto-etapa-2.sql`) e a conta, em `src/utils/divisao.js`.

No mês atual, o mesmo bloco traz a previsão da sobra no fim do mês: as entradas esperadas, menos o que já saiu, menos os gastos fixos que ainda faltam. Para cada categoria de entrada e de gasto fixo, o esperado é o orçado ou, sem orçado, a mediana dos últimos 6 meses, que a tela chama de "o normal" (mês sem lançamento conta como zero, para um 13º ou um IPVA não virar esperado todo mês). Até o valor real ser lançado, vale o esperado; se o real vier maior, vale o real. Os gastos variáveis não entram nesse número, que funciona como o teto do que ainda dá para gastar com eles; uma linha abaixo mostra a sobra se eles chegarem ao orçado. O botão "Como chegamos na previsão" abre a conta, com o que falta entrar e os fixos que faltam. Se o mês for fechar no vermelho, aparece junto o link "Ver no Orçamento onde dá para ajustar", para a notícia ruim vir com uma ação. A conta fica em `src/utils/previsao.js`.

Do dia 1 ao dia 7, no espaço pessoal, uma frase acima do bloco marrom conta como o mês anterior fechou: "Novembro fechou com R$ 1.000,00 de sobra, e você guardou R$ 500,00" (ou quanto saiu a mais do que entrou). É o fechamento do mês: o fim de um mês vira um momento, em vez de passar em branco. Usa a mesma leitura de quando a pessoa volta um mês no seletor. A frase fica em `src/utils/fechamento.js`.

Nos totais do mês (Início, Transações e Orçamento), a compra no crédito conta no mês em que a fatura dela vence, que é quando o dinheiro sai da conta. Assim, as saídas de janeiro batem com a fatura que vence em janeiro, mesmo que parte das compras dela tenha sido feita em dezembro. O resto (débito, Pix, dinheiro, entradas) conta pela data. Se o cartão não tiver os dias de fechamento e vencimento cadastrados, a compra conta pela data. A regra fica em `src/utils/competencia.js`.

No fim da página fica o ninho do Renato, o joão-de-barro. É a gamificação do app, que premia só o hábito de olhar as finanças, nunca valor ou gasto. Cada dia em que a pessoa abre o Início vira uma bolinha de barro no ninho, que passa por galho, base, paredes e ninho pronto a cada 40 bolinhas. A semana vai de domingo às 15h ao domingo seguinte às 15h (horário de Brasília) e conta quando a pessoa abre o Início em pelo menos 3 dias diferentes. Semanas contadas uma atrás da outra formam a sequência, e uma semana perdida não tira barro do ninho. O estado fica no cadastro do login, com no máximo uma gravação por dia. Os desenhos são provisórios. O jogo pode ser desligado em Configurações.

Ao lado do ninho fica a revisão da semana. Ela fica pronta todo domingo às 15h e mostra a semana de domingo a sábado que acabou de fechar: quanto entrou, quanto saiu, quanto foi investido e a categoria cujo gasto mais se afastou da média das 4 semanas anteriores. Os gastos fixos, como o aluguel, ficam fora dessa comparação, porque caem uma vez por mês. Quem começou a usar o app há menos tempo compara com as semanas que já tem. A revisão aparece mesmo com o jogo desligado, e então ocupa a largura toda, com o título, os valores e a categoria lado a lado. Ela segue o espaço escolhido (pessoal ou Família).

Em seguida, há 3 gráficos principais. O primeiro é um gráfico de cascata, que parte do total de entradas e desce até a sobra, passando pelos gastos fixos, essenciais e supérfluos, e termina com o valor investido. O segundo compara o gasto de cada categoria com o orçado, destacando as que já passaram do limite e as que estão perto de passar. Por fim, o terceiro mostra o ritmo de gastos do usuário, comparando o gasto do mês com a mediana dos últimos 6 meses. O ritmo segue a mesma regra das saídas do mês: a compra no crédito entra de uma vez no dia do vencimento da fatura, tanto no mês escolhido quanto no mês típico, e o total do gráfico bate com as saídas do mês. Já a revisão da semana segue a data da compra.

Além disso, é possível visualizar outros meses e adicionar novas transações por meio de um modal. O endereço antigo da aba (`/home/dashboard`) leva para o novo (`/home/inicio`).

## Transações

A aba Transações tem as mesmas opções do Início: trocar o mês e adicionar novas transações.

O objetivo dela é listar todos os lançamentos do mês selecionado. Logo abaixo do título ficam as entradas, as saídas e a sobra do mês, e a tabela fica numa folha de papel.

As compras no crédito aparecem no mês em que a fatura vence, como no Início. Uma compra de um mês anterior que caiu na fatura deste mês vem com a etiqueta "fatura de" e o mês. Embaixo da tabela, um aviso mostra quantas compras no crédito feitas no mês ficaram para a fatura seguinte, com o total e um botão para ver esse mês.

Em seguida, há uma tabela com todos os lançamentos do mês. É possível buscá-los pela descrição, pela categoria ou pela conta, filtrá-los por tipo (entrada ou saída), categoria, forma de pagamento e conta. O botão Exportar baixa a tabela do mês (com os filtros) ou todos os lançamentos em CSV, ou uma cópia de todos os dados da conta em JSON (LGPD: acesso e portabilidade).

No espaço Família, a tabela ganha a coluna "Lançado por": "Você" para o que a própria pessoa lançou e o primeiro nome dos outros membros. O lançamento de quem saiu da Família aparece como "Saiu da Família", e o de quem apagou a conta, como "Conta apagada". Também há um filtro por pessoa, a busca encontra o nome de quem lançou, o detalhe do lançamento diz quem o lançou e a tabela exportada traz a coluna. Nada disso aparece nas finanças pessoais.

**Gasto da casa pago com o próprio dinheiro.** Na Família, a nova saída pergunta "Pago com": "Dinheiro da Família" (uma conta ou um cartão da Família) ou "Meu dinheiro" (uma conta ou um cartão do espaço pessoal de quem lança, só à vista). No segundo caso, o gasto entra na Família sem conta, com a coluna Conta dizendo "Seu dinheiro" ou "Dinheiro de Ana", e sai da conta pessoal escolhida, no espaço pessoal de quem pagou. Ninguém na Família vê o nome da conta pessoal. As regras ficam no banco (`supabase/acerto-etapa-1.sql`), e a tela segue as mesmas:
- só quem pagou muda o valor e a data, ou exclui o gasto; os outros mudam a descrição e a categoria. Se quem pagou saiu da Família ou apagou a conta, quem ficou pode;
- a conta e a forma de pagamento mudam no espaço pessoal de quem pagou. Lá, o gasto aparece com a categoria "Gasto da casa" e só a conta ou o cartão podem ser trocados; o valor, a data e a descrição seguem o da Família, e excluir na Família exclui lá também;
- quem sai da Família ou apaga a conta não perde o que pagou: a saída pessoal fica como um gasto comum.

Quando alguém paga com o próprio dinheiro no mês, os totais ganham "Quem pagou os gastos da casa": quanto cada pessoa pagou e quanto saiu das contas da Família. Gastos de categorias privadas e investimentos não entram nessa conta. O saldo entre as pessoas e o acerto ficam no Início da Família.

Ao selecionar um lançamento, é possível editá-lo, alterando a descrição, a data, o valor, o tipo, a categoria, a forma de pagamento e a carteira, ou excluí-lo.

Também é possível selecionar vários lançamentos de uma vez para excluí-los ou mudar a categoria de todos. A troca de categoria só fica disponível quando a seleção tem apenas entradas ou apenas saídas.

**Lixeira de 30 dias.** Excluir não apaga de vez: o lançamento vai para a Lixeira (botão ao lado de Exportar), onde fica 30 dias e pode ser restaurado. Logo depois de excluir, o aviso traz um botão "Desfazer". Vale para um lançamento, para vários de uma vez, para a compra parcelada inteira (as parcelas vão e voltam juntas) e para os movimentos de investimento. Desfazer o pagamento de uma fatura também manda o pagamento para a Lixeira, e o aviso oferece "Voltar a pagar"; restaurar um pagamento de fatura traz a fatura de volta como paga, a não ser que ela já tenha sido paga de novo. O gasto da casa pago com o próprio dinheiro vai para a Lixeira junto com a saída pessoal de quem pagou, e só quem pagou o restaura. Na Família, todos veem a Lixeira e quem excluiu, menos os lançamentos privados de outras pessoas. As regras ficam no banco (`supabase/lixeira.sql`): uma regra de leitura esconde o que está na Lixeira de todas as telas e totais, e o agendador do banco (`pg_cron`) apaga de vez, toda madrugada, o que passou de 30 dias. Apagar a conta, sair da Família e o fim da Família continuam apagando de vez, sem passar pela Lixeira.

Quando a busca e os filtros não encontram nada, a tela traz um botão para limpar os filtros.

## Carteira

A Carteira é a aba destinada à gestão dos cartões de crédito. Nela, é possível visualizar os cartões cadastrados, com o dia de fechamento e o de vencimento. Além disso, com base nos lançamentos, é possível ver o limite disponível em cada cartão, o valor da próxima fatura e o valor das parcelas futuras.

A aba também mostra o saldo atual de cada carteira, seja ela conta-corrente, VA, VR, VT ou outra cadastrada, além do total disponível.

Por fim, a tela apresenta uma tabela com as próximas faturas. A referência de cada fatura é o mês do vencimento, o mesmo mês em que as compras dela contam nas outras abas. Com todos os cartões, cada mês aparece uma vez só, com o total das faturas que vencem nele; ao clicar no mês, aparece a fatura de cada cartão, com os lançamentos e as parcelas. Com um cartão escolhido no filtro, cada linha é uma fatura desse cartão. Em cada fatura é possível registrar o pagamento, informando o valor e a carteira de onde o dinheiro sai. Qualquer pagamento marca a fatura inteira como paga; se o valor for menor que a fatura, a janela avisa quanto falta e que esse restante não passa sozinho para a próxima fatura (se o banco cobrar o restante com juros, lance o valor cobrado como uma compra no cartão). As faturas já pagas também podem ser consultadas.

Os cartões e as carteiras podem ser editados nos próprios cards.

## Orçamento

Na aba Orçamento, é possível visualizar as entradas planejadas, as saídas, o total de investimentos e a possível sobra do mês.

Em seguida, mostramos quais categorias são pagas por cada benefício, indicando a possível sobra de cada um.

Por fim, aparecem todas as categorias planejadas, divididas entre entradas e saídas. As saídas são classificadas como fixas, essenciais ou supérfluas. Para cada categoria, definimos um valor, que é sempre comparado com os lançamentos do mês selecionado, mostrando quais categorias passaram do orçado e quanto falta para as outras passarem.

Para gasto que vence uma vez por ano (IPVA, IPTU, matrícula), enquanto a pessoa digita o valor orçado aparece "É do ano? Dividir por 12": o valor do ano vira o orçado de cada mês. É só uma ajuda para digitar; o orçado continua mensal.

As metas criadas na aba Metas e investimentos aparecem automaticamente na seção de investimentos do orçamento. O orçado de cada meta é quanto é preciso guardar por mês para chegar no prazo (metas sem prazo não têm orçado), e o realizado é a soma dos aportes do mês feitos para ela. Os aportes que não pertencem a nenhuma meta aparecem na linha "Aportes sem meta". Essas linhas não são editadas no Orçamento, e sim na aba Metas e investimentos.

Todas as categorias podem ser editadas, alterando o nome e a classificação. Na tela, também é possível trocar o mês para ver os gastos e o orçado, além de adicionar novas categorias.

## Metas e investimentos

A aba Metas e investimentos possui duas seções. A primeira é a de metas, onde o usuário define quanto quer juntar e, se quiser, um prazo. Com isso, o sistema informa quanto é preciso guardar por mês para chegar lá. Há dois tipos de meta: a de valor e a de reserva de emergência, cujo alvo é definido em meses de gasto, com base na média dos últimos 6 meses fechados. Novas metas são criadas por meio de um modal.

A segunda seção é destinada aos investimentos. Nela, é possível registrar novas aplicações, de renda fixa ou de renda variável. Como o rendimento da renda fixa varia de acordo com o tipo de aplicação, o saldo pode ser atualizado a qualquer momento, para que o sistema calcule quanto ela rendeu.

Em ambas as seções, é possível registrar novos aportes.

## Configurações

A aba Configurações tem a Família: a pessoa cria um espaço a mais, para dividir as finanças da casa, e convida quem mora com ela por um link. As finanças pessoais de cada um continuam só suas. O item Família do menu da conta também leva para cá.

Na Família fica também a divisão dos gastos da casa: quanto cada pessoa paga (por exemplo, 60/40), a partir de um mês. Ao propor, "Calcular pela renda" preenche as partes na proporção da renda de cada um, em múltiplos de 5% para não revelar a renda exata. As rendas digitadas ficam só na tela: não são guardadas nem enviadas. Qualquer pessoa propõe, quem propõe já aceita, e a divisão vale quando todas aceitam. Os meses passados não mudam: para mudar, propõe-se outra, deste mês em diante. Quem não concorda recusa a proposta, e quem propôs pode retirá-la. Uma proposta deixa de valer se o mês de início passar ou se alguém entrar ou sair da Família antes de todos aceitarem. Quem recebe uma proposta é avisado no sino.

Para sair da Família, o app pede confirmação na própria tela e mostra antes o saldo da casa de quem sai ("Para acertar, passe R$ 300,00 para Bia"), com a sugestão de registrar o acerto antes. Sair continua permitido: o saldo fica na conta de quem continua, como "Quem saiu da Família".

Também é aqui que se liga e desliga o ninho do Renato. Desligado, o ninho sai do Início e as olhadas param de contar; o barro já juntado fica guardado para quando a pessoa religar.

## Meu perfil

Em Meu perfil, no menu da conta, o usuário pode alterar o próprio perfil: nome, e-mail e senha. A troca de e-mail só passa a valer depois que o usuário confirma pelos links enviados ao endereço atual e ao novo; até lá, o login continua com o e-mail antigo. Para trocar a senha, é preciso informar a senha atual.

As categorias ficam no Orçamento, no botão Categorias, agrupadas pela classificação. É possível criar novas categorias, editar o nome e a classificação e desativar as que não são mais usadas. Os lançamentos antigos continuam com a categoria desativada, que pode ser reativada a qualquer momento. Uma categoria também pode ser marcada como privada: no modo casal, os lançamentos dela só aparecem para quem os registrou.

## Privacidade e LGPD

Os Termos de Uso (`/termos`) e a Política de Privacidade (`/privacidade`) ficam abertos a qualquer pessoa, com links na tela de login e no menu. Quem cria a conta aceita os dois no cadastro; quem já tinha conta vê uma tela de aceite no próximo acesso, e a tela volta sempre que os textos mudam de versão.

Em Meu perfil, a pessoa pode apagar a própria conta, confirmando a senha. O espaço pessoal e tudo dele são apagados; na Família, os lançamentos privados de quem saiu são apagados e os outros continuam com quem fica, sem autor. Lançamentos excluídos ficam 30 dias na Lixeira e depois são apagados de vez (veja Transações).

## Testes

Os cálculos do sistema (saldos, cartão, orçamento, metas, investimentos, leitura do extrato e importação) têm testes automáticos, que rodam com `npm test`.

Eles também rodam sozinhos no GitHub a cada push, em qualquer branch, junto com o ESLint e o build (`.github/workflows/testes.yml`). Se algo quebrar, o commit ganha um X vermelho na lista de commits e na aba Actions. Lá eles rodam no fuso UTC, diferente do computador, o que ajuda a pegar conta de data que dependa do fuso.

`src/utils/testes/concorrentes.test.js` reúne os casos que mais dão problema nos apps parecidos: centavos da compra parcelada (a soma das parcelas é sempre o total), parcelas no mês certo (inclusive na virada do ano, no dia 31 e em fevereiro), fatura que soma exatamente as compras dela, excluir uma parcela ou a compra inteira, editar uma parcela, pagar e desfazer o pagamento. Um dos testes confere, para todas as datas de compra de 14 meses e todos os dias de fechamento, que cada parcela cai numa fatura seguida da anterior.

## Backup

Toda semana, uma rotina do GitHub Actions (`.github/workflows/backup.yml`) copia o banco do Supabase e guarda a cópia criptografada por 90 dias. As instruções para abrir e restaurar um backup estão no começo desse arquivo.

Para provar que um backup volta de verdade, a rotina "Restaurar no projeto de testes" (`.github/workflows/restaurar-teste.yml`) abre o último backup e o restaura num projeto do Supabase só para testes. Depois, confere se cada tabela voltou com o mesmo número de linhas. Ela só roda pelo botão, só aceita um projeto vazio, recusa o banco de verdade e não mostra nenhum dado no log, que é público. No modo "estrutura", leva só as tabelas, as regras e as funções, sem os dados de ninguém.

O projeto de testes serve só para ensaiar SQL: todo `.sql` novo roda primeiro no SQL Editor dele e, sem erro, no projeto real. O app (`npm run dev`, prévias e site publicado) usa sempre o projeto real.

## Banco sempre ativo

No plano gratuito, o Supabase pausa o projeto que passa uma semana com pouca atividade, e o app fica fora do ar até alguém reativar pelo painel. Para isso não acontecer, uma rotina diária do GitHub Actions (`.github/workflows/manter-ativo.yml`) faz uma leitura pequena no banco, com o mesmo segredo do backup. O GitHub desliga as rotinas agendadas depois de 60 dias sem commit no repositório; se isso acontecer, é só reativar na aba Actions.

## Verificação em duas etapas

Opcional e recomendada: cada pessoa ativa em Meu perfil, confirmando a senha e lendo um QR code com um app autenticador (Google Authenticator, Microsoft Authenticator, gerenciador de senhas). Depois disso, o login pede o código de 6 números logo após a senha, e trocar a senha ou apagar a conta também pedem o código. Desativar pede a senha e o código. Pedir a senha para ativar e desativar impede que alguém com o A Par de outra pessoa aberto (num computador em que ela esqueceu de sair) ligue a verificação com o próprio celular e tranque o dono fora, ou a desligue. Essa conferência é feita pela tela: o Supabase não tem uma regra no servidor para isso. Enquanto a pessoa não ativa, uma faixa no topo das páginas recomenda ativar; "Agora não" esconde a faixa por 30 dias.

A tela não é a única proteção: o banco também recusa tudo de quem ativou e ainda não digitou o código (`supabase/dois-fatores.sql`, rodado no SQL Editor). Assim, quem descobrir só a senha não consegue pular a tela chamando o Supabase direto.

**Celular perdido:** o Supabase ainda não tem códigos de recuperação fora do modo experimental. Se alguém perder o acesso ao app autenticador, confirme que é a pessoa (pelo e-mail da conta) e remova o app autenticador dela no painel do Supabase, em Authentication → Users → a pessoa → Multi-Factor Authentication. Depois disso, ela entra só com a senha e pode ativar de novo.

## Cabeçalhos de segurança

O `vercel.json` manda ao navegador, em todas as páginas do site publicado, cabeçalhos que impedem outro site de abrir o A Par numa moldura (`X-Frame-Options`), desligam câmera, microfone e localização (`Permissions-Policy`) e evitam que endereços com código vazem para outros sites (`Referrer-Policy`). Eles não valem no `npm run dev`.

A **Content-Security-Policy** deixa rodar só scripts do próprio site e só permite conexões com o Supabase do projeto. As fontes também vêm do próprio site (pacotes `@fontsource`), e não do Google Fonts. Ela **está valendo** desde 18/12/2026: o navegador bloqueia o que estiver fora da lista e avisa no console. Antes, ela ficou só observando (`Content-Security-Policy-Report-Only`) desde 12/12. Se algo do próprio app for bloqueado, o console mostra uma mensagem com "Content Security Policy"; para voltar a só observar, troque o nome do cabeçalho de volta.

- **Se o endereço do Supabase mudar** (projeto novo, outra região), troque-o também no `connect-src` da política. Senão, com a política valendo, o app não consegue falar com o banco.
- **Script novo** precisa estar num arquivo do projeto, como o `public/tema.js`. Script escrito dentro do HTML é bloqueado.

**Validade da sessão.** O login dura enquanto a pessoa usa o app, mas o token de acesso que vai em cada pedido ao Supabase vale só 15 minutos e é renovado sozinho (painel do Supabase, Authentication › Sessions). Quando alguém sai de todos os aparelhos ou troca a senha, um token antigo ainda funciona até vencer; com 15 minutos em vez de 1 hora, essa janela fica menor. A documentação do Supabase não recomenda menos de 5 minutos.

## Ideias mapeadas

Ideias já discutidas e anotadas, mas ainda não implementadas. A ordem não é de prioridade.

### Gamificação

- **Lembrete por e-mail** para olhar as finanças, já que o app ainda não tem versão para celular. Depende de um envio de e-mails próprio (veja Infraestrutura).
- **Cartas de conceito:** cada descoberta da revisão da semana abre uma carta que explica uma ideia em palavras simples. Primeiras cartas pensadas: saldo não é sobra; os três números do Início; fixos, essenciais e supérfluos (Epicuro); a reserva de emergência (os estoicos); gastar na medida (Aristóteles).
- **Selo do mês:** ao fechar o mês, comparar o planejado com o realizado.
- **Retrospectiva do ano** e um **álbum** com os ninhos já prontos.
- **Desenhos definitivos** do Renato e do ninho, que entram com a identidade visual.

### Identidade visual e telas

- **Identidade própria:** a paleta está aplicada, no claro e no escuro (fundo amarelo, marrom, azul e celeste, em `src/theme/tailwind.css`). Caixa só para o que se mexe: tabelas, formulários e janelas ficam num "papel" tirado do próprio amarelo (#FDF2CC), sem sombra; o resto fica direto no fundo. Nos gráficos, os grupos de gasto são uma escala de marrons, e vermelho e âmbar ficam só para alerta. As telas de entrada (login, cadastro, pedir o link e criar a senha nova) abrem com o que o app faz e uma cascata em miniatura. A direção escolhida é a gravura botânica em traço fino (propostas de 16/12/2026, sem cor nova). Nada muda no front sem prévia aprovada, tela por tela (imagens em `TS\Referência`). Proposta de base (20/12/2026, ainda não aplicada): cantos menores (etiqueta 6 px, campo e botão 8, cartão 10, janela 14), linha fina no lugar de sombra cinza, ícones em traço 1,5 e títulos em Bricolage mais leve, sem fonte serifada. Faltam o Início novo, as gravuras (ramo de ipê, capim, ninho), a marca, o logo e o favicon definitivos.
- **Outros modos em Configurações**, além da Família.

### Contas e acesso

- **Entrar com o Google:** é gratuito e dispensa o e-mail de confirmação. Antes, apagar a conta precisa de outra confirmação para quem entrou sem senha.
- **Códigos de recuperação da verificação em duas etapas**, quando o Supabase oferecer fora do modo experimental.

### Infraestrutura e qualidade

- **Domínio próprio** (fiqueapar.com.br), quando o projeto puder ter custo.
- **Atualizar as dependências** com correções de segurança.
- **Instalar o app no celular** (PWA) e **prévia do link** ao compartilhar (Open Graph).

### Legal e negócio

- **Revisão dos Termos de Uso e da Política de Privacidade** por um advogado.
- **Se o app passar a ser cobrado:** planos pagos da hospedagem e do banco (o plano gratuito da Vercel é só para uso não comercial), registro da marca e um meio de pagamento.

**Regras para quando o app for cobrado.** No Reclame Aqui, as maiores reclamações sobre apps parecidos são "cobrança indevida" e "não consigo cancelar". Para o A Par não repetir isso:

- **Cancelar** no próprio app, em 2 cliques, sem precisar de e-mail nem WhatsApp.
- **Renovação:** avisar 7 dias antes, sem renovação surpresa.
- **Arrependimento:** devolver o dinheiro em até 7 dias da compra, sem perguntas (Código de Defesa do Consumidor, art. 49).
- **Cobrança indevida:** estorno rápido, sem a pessoa precisar insistir.
- **Teste grátis:** dizer a data em que ele vira pago e avisar antes.
- **Planos:** a página de planos só promete o que já existe, e o plano casal só é vendido depois de o convite ser testado do começo ao fim.
- **Mudar ou encerrar um recurso:** avisar com prazo e oferecer a exportação dos dados antes.
- **Excluir a conta** continua sem barreiras, como já é hoje.
- **Prazo de resposta:** cumprir o que o "Relatar um problema" promete (hoje, 2 dias úteis).

## Perspectivas do sistema

A ideia é, futuramente, adicionar módulos em que seja possível criar uma família e fazer a gestão financeira dela, além de módulos para pequenos comércios e condomínios, sempre com foco em transparência e gestão financeira.

Atualizado em: 20/12/2026
