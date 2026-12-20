# A Par: o que falta do plano de ação

Plano montado em 16/12/2026 a partir da pesquisa no Reclame Aqui sobre apps parecidos (Mobills, Organizze, Minhas Economias, Couply e FinZap). A ideia é não repetir no A Par os problemas que mais geram reclamação: números errados, dados perdidos, suporte que não responde, e-mail que não chega e o "plano casal" que não funciona. Tudo aqui continua com **custo zero**.

## Resumo

| # | Item | Fase | Situação | Precisa de decisão? |
|---|---|---|---|---|
| 0 | Fechar os itens 2, 3 e 4 (relatar problema, registro de erros, banco ativo) | 1 | Feito (17/12) | Não |
| 1 | E-mails que chegam a qualquer pessoa (SMTP próprio) | 1 | Em andamento (17/12): Gmail criado, código pronto no ambiente local, falta o painel | Não |
| 2.1 | Desfazer exclusões | 2 | Pronto e testado (17/12): `supabase/lixeira.sql` nos dois projetos e a tela Lixeira; publicar junto com o item 1 | Não |
| 2.2 | Conferir o saldo com o do banco | 2 | Adiado (17/12): fazer quando houver Open Finance | Não |
| 2.3 | Projeto de testes e teste de restauração do backup | 2 | Feito (17/12): backup restaurado e conferido | Não |
| 2.4 | Testes com os casos que quebram nos concorrentes | 2 | Feito (17/12): `src/utils/concorrentes.test.js`, corrigido um caso de parcela na fatura errada e aviso de pagamento parcial na janela Pagar fatura | Não |
| 3.1 | Mostrar quem lançou, na Família | 3 | Feito (17/12): publicado e testado com a conta da outra pessoa | Não |
| 3.2 | Avisar quando a outra pessoa mexe no que é seu | 3 | Pronto e testado (17/12): sino de avisos + mensagens do administrador, `supabase/avisos.sql` nos dois projetos; publicar junto com o item 1 | Não |
| 3.3 | Testar o convite do começo ao fim | 3 | Feito (17/12) com a conta de teste do A Par. Refazer o caso "pessoa sem conta" quando o item 1 estiver no ar | Não |
| 3.4 | Divisão e acerto entre o casal | 3 | Etapas 1 e 2 prontas e testadas (17/12), SQL nos dois projetos. A Família vai mudar com o 3.5, por isso não publica antes dele | Não |
| 3.5 | A Família como janela das contas pessoais (modelo 2) | 3 | Decidido em 19/12 (`MODELO-DO-ACERTO.md`). Banco parte 1 (`familia-janela.sql`) rodado nos dois projetos; telas parte 1 (escolha das categorias) testada; parte 2 (Início e Transações como janela) testada; parte 3 (acerto por par) testada; telas partes 1 a 7 testadas; pacote da publicação pronto no ambiente local (20/12): banco parte 2 (`familia-janela-migracao.sql`) testado no PGlite, textos novos e limpeza do código antigo. Falta rodar a parte 2 no projeto de testes; no real, só na publicação | Não |
| 4 | Regras para quando o app for pago | 4 | Só anotar | Não |

**Ordem sugerida:** 0 → 1 → 2.3 → 3.3 → 3.1 → 3.4 → 2.1 → 3.2 → 2.2, com o 2.4 ao longo do caminho e o 4 anotado já.
- O item 1 vem cedo porque destrava o cadastro de gente nova.
- O 2.3 vem antes de qualquer `.sql` novo.
- O 3.3 depende do item 1, porque o convite de quem não tem conta passa pelo e-mail de confirmação.
- O 3.4 cria tabelas e mexe em contas de dinheiro, por isso vem depois do 2.3.

---

## 0. Fechar os itens 2, 3 e 4 (já feitos no código)

**Concluído em 17/12/2026:** todos os testes no site deram certo.

- [x] Rodar `supabase/registro-de-erros.sql` no SQL Editor. Todas as linhas da conferência no fim devem sair "OK". Feito em 17/12: rodou no projeto de testes e depois no real, com tudo OK nos dois.
- [x] Fazer o commit numa branch e abrir a prévia da Vercel. Foi publicado direto no main (commit `ea960d6`), então os testes abaixo são feitos no site.
- [x] No site, aceitar os termos de novo. É esperado: a Política de Privacidade ganhou o tópico "Registros de erro" e a versão passou para 16/12/2026. Feito: aceito em 16/12, por isso não apareceu de novo em 17/12.
- [x] Testar o registro de erros:
  1. No site, já logado, abra o console (F12) e digite `Promise.reject(new Error("teste do registro"))`.
  2. Confira se a linha aparece em Table Editor › erros_app.
  3. Em "Relatar um problema", confira se aparece "Último erro registrado: #...".
- [x] Conferir a "Versão do app" nos detalhes do "Relatar um problema". Se aparecer `vercel` em vez de 7 letras do commit, ligue no projeto da Vercel a opção que expõe as variáveis de sistema (System Environment Variables).
- [x] Testar "Escrever o e-mail" e também "Copiar e-mail" e "Copiar detalhes", colando no Gmail da web.
- [x] Depois do merge no main, rodar a rotina uma vez em Actions › Manter o banco ativo › Run workflow e conferir se sai verde.
- [x] Apagar a linha de teste: `delete from public.erros_app where mensagem like '%teste do registro%';`
- **Se um dia chegar o e-mail do Supabase avisando que o projeto vai ser pausado:** trocar a leitura direta no banco por uma chamada à API do app. A documentação do Supabase não diz se a leitura direta conta como atividade. Para a chamada à API, é preciso cadastrar o endereço do projeto e a chave pública como variáveis do repositório.

---

## 1. Fase 1, item 1: e-mails que chegam a qualquer pessoa

**Problema.** Sem um envio de e-mails próprio (SMTP), o Supabase só manda e-mail para quem faz parte do time da organização, e no máximo 2 por hora no projeto todo. Uma pessoa nova pode não conseguir confirmar o cadastro, redefinir a senha ou trocar o e-mail. No Reclame Aqui, isso aparece como "o e-mail de senha não chega" (Minhas Economias).

**Antes de começar, conferir no painel do Supabase:**
- quem está no time da organização (Organization › Team);
- se a confirmação de e-mail está ligada (Authentication › Sign In / Providers › Email › Confirm email).

**Como fazer (grátis):**
1. Criar um Gmail só do A Par e ligar nele a verificação em duas etapas do Google, que é exigida para o passo 2.
2. Gerar uma "senha de app" (Conta Google › Segurança › Senhas de app).
3. No Supabase, em Authentication, na parte de e-mails (SMTP Settings), ligar o SMTP próprio:
   - servidor `smtp.gmail.com`, porta 465 (ou 587);
   - usuário: o Gmail do A Par;
   - senha: a senha de app;
   - remetente: o mesmo Gmail, com o nome "A Par".
4. Com o SMTP próprio, o limite de e-mails sobe para 30 por hora. Dá para conferir em Authentication › Rate Limits.
5. Revisar os modelos dos e-mails (Authentication › Emails › Templates): português, nome "A Par" e o mesmo tom do app.
6. Testar com um e-mail que **não** é do time: cadastro, "Esqueceu a senha?" e troca de e-mail em Meu perfil.
7. No código:
   - trocar `SUPORTE.email` em `src/utils/suporte.js` para o e-mail novo;
   - se o contato da Política de Privacidade também mudar, trocar `CONTROLADOR.email` em `src/utils/legal.js`;
   - incluir o Google como fornecedor de envio de e-mails na Política (seção "4. Com quem compartilhamos");
   - trocar `VERSAO_TERMOS`, porque as duas últimas mudanças pedem um aceite novo.

**Limites.** O Gmail gratuito tem um limite diário de envio (algumas centenas de mensagens), que sobra para o tamanho atual. Com volume, e-mails do Gmail podem cair no spam. Quando houver domínio próprio (fiqueapar.com.br), vale migrar o remetente para ele.

**Decidido em 17/12/2026:** um Gmail só do A Par, `a.par.financas@gmail.com`, criado pelo Sanmyr.

**Andamento (17/12/2026):**
- Passo 7 feito no ambiente local, sem commit:
  - `SUPORTE.email` passou a ser o Gmail do A Par;
  - o contato da Política (`CONTROLADOR.email`) continua o e-mail pessoal;
  - a Política cita o Google como quem envia os e-mails do login;
  - `VERSAO_TERMOS` passou para 2026-12-17.
- Passo 5: os textos em português dos 4 modelos estão prontos em `supabase/emails-do-login.md`, para colar no painel.
- Falta:
  - os passos 1 a 6 no Google e no painel do projeto **real** (o projeto de testes não precisa);
  - depois, publicar o código.
- **17/12, bloqueio:** o Google não deixou ligar a verificação em duas etapas na conta nova ("não foi possível confirmar sua identidade"). É comum em contas recém-criadas.
  - O que fazer: cadastrar telefone e e-mail de recuperação, usar a conta por alguns dias no mesmo aparelho, sem VPN, e tentar de novo (também pelo celular).
  - Enquanto isso, o código fica sem publicar, porque a Política já cita o Google.
  - Sem domínio próprio, não há outro SMTP grátis que funcione bem: remetente `@gmail.com` enviado por outro serviço cai no spam.

---

## 2. Fase 2: confiança nos números e nos dados

### 2.1 Desfazer exclusões

**Problema.** Hoje, excluir um lançamento não tem volta: a própria tela diz "Não dá para desfazer". Na Família, uma pessoa pode apagar o lançamento da outra. No Reclame Aqui, "apaguei sem querer e não tem como recuperar" é das reclamações mais duras (Mobills).

**Opção A, recomendada: lixeira de 30 dias**

*No banco:*
- uma coluna `excluido_em` em `lancamentos` e `compras_parceladas`;
- excluir passa a ser só marcar a data;
- uma função para restaurar;
- uma faxina que apaga de vez o que está na lixeira há mais de 30 dias, chamada pelo app ou pelo `pg_cron`, que é grátis no Supabase.

*No app:*
- todas as leituras de lançamentos passam a ignorar os que estão na lixeira: Transações, Início, Carteira, Orçamento, previsão, revisão da semana e Exportar;
- logo depois de excluir, o aviso "Lançamento excluído · Desfazer";
- uma tela "Lixeira" em Transações, com "Restaurar".

*Cuidados:*
- a compra parcelada excluída inteira vai para a lixeira com todas as parcelas, e volta junta;
- o pagamento de fatura ligado aos lançamentos precisa continuar batendo;
- "Apagar conta" continua apagando de vez, por causa da LGPD;
- o teste `src/services/cache.test.js` precisa conhecer as gravações novas.

*Esforço:* grande, porque mexe no banco e em muitas leituras.

**Opção B: "Desfazer" por alguns segundos.** O app só exclui de fato uns 8 segundos depois. Se a pessoa clicar em "Desfazer", nada acontece. É simples, mas não protege quem percebe depois, nem um lançamento apagado pela outra pessoa da Família.

**Decidido em 17/12/2026:** lixeira de 30 dias (opção A).

**Feito em 17/12/2026, só no ambiente local (sem commit):**
- Banco, `supabase/lixeira.sql`: excluir pelo app vira "mover para a lixeira" (gatilho no banco), uma regra de leitura esconde o que está na lixeira de todas as telas, funções para ver e restaurar, e o `pg_cron` apaga de vez, todo dia às 03:15, o que passou de 30 dias. Mudou um pouco do desenho de cima: a coluna ficou só em `lancamentos` (a compra parcelada fica, e as parcelas vão para a lixeira), e as telas não precisaram mudar as leituras, porque a regra do banco já esconde.
- Testado numa cópia do banco (PGlite): 82 de 82 casos, e as três proteções principais, desligadas de propósito, fazem os testes falharem. Os 103 casos do acerto (etapa 1) continuam passando, com uma mudança de propósito: o gasto da casa que a outra pessoa exclui depois que quem pagou saiu fica na lixeira, então a saída pessoal de quem pagou só fica solta quando a faxina apaga o gasto.
- App: botão "Desfazer" no aviso depois de excluir (um, vários, compra inteira, movimento de investimento); "Voltar a pagar" depois de desfazer o pagamento de uma fatura; janela "Lixeira" em Transações, com "Restaurar"; textos "Não dá para desfazer" trocados; a Política diz que o excluído fica 30 dias (mesma versão 2026-12-17 do item 1, sem novo aceite).
- Fica de fora: as atualizações de saldo dos investimentos ("hoje vale X") continuam apagando de vez, porque não são lançamentos.

**Para testar a lixeira:**
1. [x] Rodar `supabase/lixeira.sql` no **projeto de testes**. O fim mostra duas tabelas: "faxina agendada todo dia" e a conferência de 8 linhas, todas "OK".
2. [x] Sem erro, rodar no **projeto real** e conferir as mesmas linhas.
3. [x] No `npm run dev`, no espaço pessoal: excluir um lançamento e clicar em "Desfazer" no aviso. Ele volta.
4. [x] Excluir de novo, abrir Transações → Lixeira: ele aparece com "Fica mais 30 dias". "Restaurar" traz de volta, e os totais do mês e do Início voltam a contar.
5. [x] Selecionar dois lançamentos, excluir e desfazer pelo aviso.
6. [x] Compra parcelada: "Compra inteira" e "Desfazer" (as parcelas voltam todas); "Só esta parcela" e restaurar pela Lixeira.
7. [x] Carteira: desfazer o pagamento de uma fatura e clicar em "Voltar a pagar". A fatura volta paga e o saldo da carteira volta.
8. [x] Metas e investimentos: excluir um movimento e desfazer.
9. [x] Família: excluir um gasto com o dinheiro da Família; a outra pessoa vê na Lixeira dela "por (seu nome)" e consegue restaurar.
10. [x] Família: excluir um gasto da casa pago com o seu dinheiro; a saída pessoal some junto e volta junto ao restaurar. A outra pessoa vê o gasto na Lixeira, mas "Restaurar" diz que só quem pagou pode.
11. [x] Lançamento privado na Família: a outra pessoa não o vê na Lixeira.

**Testado em 17/12/2026:** SQL rodado no projeto de testes e no real, conferência OK, e os 11 passos acima deram certo.

### 2.2 Conferir o saldo com o do banco

**Problema.** No Organizze, o saldo ficou diferente do banco e a pessoa precisou "forçar" o valor. No Mobills, a conciliação deu errado. Quando o número não bate, a pessoa deixa de confiar no app.

**Proposta.**
1. Na Carteira, em cada conta, um botão "Conferir com o banco".
2. A pessoa digita o saldo que o banco mostra.
3. O app mostra a diferença e as últimas movimentações da conta, para ajudar a achar o que faltou.
4. Se a pessoa quiser, o app cria um lançamento "Ajuste de saldo", visível e com a data de hoje, sem esconder nada.

**Adiado em 17/12/2026:** fica para quando o A Par tiver Open Finance, que traz o saldo do banco sem a pessoa digitar. Até lá, continua em aberto se o ajuste conta como entrada ou saída do mês (mexe na sobra) ou fica fora dos totais, como os aportes. A recomendação é fora dos totais, com uma etiqueta própria.

**Testes:** diferença para mais, para menos e zero, e conta de benefício (VA/VR).

### 2.3 Projeto de testes e teste de restauração do backup

**Problema.** Os `.sql` são rodados direto no banco de verdade, e o backup semanal nunca foi restaurado. Perder dados numa mudança de versão é uma das reclamações mais graves (Minhas Economias, Mobills).

**Passos:**
1. ~~Criar um 2º projeto gratuito no Supabase (por exemplo, "a-par-dev"). O plano gratuito permite 2 projetos ativos.~~ Feito em 16/12.
2. ~~Restaurar nele o último backup. Em vez do `psql` no computador, a rotina `.github/workflows/restaurar-teste.yml` faz isso no GitHub: cadastrar o segredo `DEV_DB_URL`, publicar o arquivo no main e rodar "Restaurar no projeto de testes" no modo "completo".~~ Feito em 17/12.
3. ~~Conferir as contagens: usuários, lançamentos e espaços. A rotina já compara o número de linhas de cada tabela com o backup e falha se alguma não bater.~~ Feito em 17/12: todas as tabelas voltaram com o mesmo número de linhas.

**Resultado (17/12/2026):** a 1ª tentativa falhou em `storage.buckets_vectors`, uma tabela de vetores do Storage que um projeto novo não deixa preencher. O comando oficial do Supabase deixa essa tabela e a `storage.vector_indexes` fora do backup. O `backup.yml` passou a fazer o mesmo, e a restauração pula as duas nos backups antigos. Depois disso, um backup novo e a restauração dele no modo completo deram certo. **O backup está provado.**
4. A partir daí, todo `.sql` novo roda primeiro no projeto de testes, pelo SQL Editor dele. Se não der erro e a conferência do fim do script bater, o mesmo arquivo roda no projeto real.

**Decidido em 17/12/2026:** os dois projetos ficam, e o de testes serve **só para ensaiar SQL**. O app não muda de banco: o `npm run dev`, as prévias e o site publicado continuam no projeto real, e a CSP do `vercel.json` continua liberando só ele.

**Cuidados:**
- Antes de rodar, confira no topo do painel em qual projeto o SQL Editor está aberto.
- O projeto de testes guarda a mesma estrutura do real enquanto todo `.sql` passar pelos dois. Se algum rodar só no real, os dois deixam de ser iguais. Para igualar de novo, apague o projeto de testes, crie outro vazio, troque o segredo `DEV_DB_URL` e rode a restauração outra vez.
- Sem uso por uma semana, o Supabase pausa o projeto de testes. Antes de ensaiar um SQL, reative no painel.

### 2.4 Testes com os casos que quebram nos concorrentes

No Reclame Aqui aparecem: parcelas no mês errado, lançamentos em dobro, fatura diferente da do banco e pagamento total registrado como parcial.

**Já cobertos:**
- compra antes do fechamento e no dia do fechamento;
- fechamento no dia 31 em fevereiro;
- cartão sem os dias cadastrados;
- compra de dezembro que conta na fatura de janeiro.

**Cobertos em 17/12/2026** (`src/utils/concorrentes.test.js`, 18 testes):
- [x] Pagamento parcial da fatura: comportamento atual conferido e travado no teste. Hoje, pagar qualquer valor marca a fatura inteira como paga; o que faltou não ocupa o limite nem vai para a fatura seguinte. **Decisão pendente:** ver abaixo.
- [x] Desfazer o pagamento de uma fatura: a fatura volta com o mesmo valor e ocupa o limite de novo (e, no banco, o pagamento vai para a Lixeira: testes do `lixeira.sql`).
- [x] Centavos da compra parcelada: 100 em 3x = 33,34 + 33,33 + 33,33, e a soma confere em 10 valores de 1 a 48 parcelas.
- [x] Excluir só uma parcela e excluir a compra inteira.
- [x] Editar o valor de uma parcela: muda só a fatura dela (o total guardado na compra não aparece em nenhuma tela).
- [x] Compra parcelada que atravessa o ano, dia 31 e 29/02 do ano bissexto.
- [x] Lançamento em dobro: a janela de nova transação ignora um segundo Enter ou clique enquanto salva.
- Importação de extrato: hoje só existe no primeiro acesso, por isso não há como importar o mesmo extrato duas vezes. Se a importação passar a valer depois, ela precisa detectar lançamentos repetidos.
- Antecipação de parcelas: o A Par não tem. Se tiver um dia, entra aqui.

**Erro achado e corrigido (17/12):** numa compra parcelada feita perto do fim do mês, uma parcela podia pular uma fatura. Ex.: compra em 29/01 em 4x, num cartão que fecha dia 30. A 2ª parcela ficava em 28/02, que já é o fechamento de fevereiro, e ia para a fatura de abril junto com a 3ª, deixando a de março sem parcela. Agora a data da parcela respeita o fechamento (a 2ª fica em 27/02). Pelas contas, acontecia em 44 de 13.268 combinações de data e fechamento. As compras que já estão gravadas não mudam.

**Pagamento parcial, decidido em 17/12/2026: o aviso simples.** No banco de verdade, o que falta pagar de uma fatura vai para a fatura seguinte, com juros. No A Par, a fatura continua sendo marcada como paga, mas a janela "Pagar fatura" agora avisa, quando o valor é menor que a fatura, quanto falta e sugere lançar o valor cobrado pelo banco como uma compra no cartão, com a data de hoje. A versão completa (lançar o restante sozinho) ficou de fora porque o A Par não sabe os juros.

---

## 3. Fase 3: o diferencial de casal

### 3.1 Mostrar quem lançou

**Publicado em 17/12/2026 (commit `2bcb882`):** coluna "Lançado por" em Transações (só na Família), filtro por pessoa, busca pelo nome, "Lançado por ..." no detalhe e a coluna na tabela exportada. Os nomes vêm da Família que o app já carrega (`useEspacos`, repassado pela `home.jsx`), sem leitura nova. Falta testar com a conta da outra pessoa.

Era assim antes: o banco já guardava o autor (`lancamentos.criado_por`), mas a tela não mostrava. O plano era:
- trazer o autor na leitura de Transações, só no espaço Família;
- mostrar o nome ou a inicial em cada linha e no detalhe do lançamento;
- um filtro "Lançado por".

Lançamentos de quem apagou a conta aparecem como "sem autor". Se for ler o nome em outra tabela (perfis), essa tabela precisa entrar nas declarações do cache (`src/services/cache.js`) e no teste dele.

### 3.2 Avisar quando a outra pessoa mexe no que é seu

**Problema.** Transparência é o valor central do A Par, mas hoje um membro da Família pode editar ou apagar o lançamento do outro sem aviso.

**Proposta.**
- **Histórico:** um gatilho no banco grava quem editou ou apagou, quando e o que mudou. Só o necessário.
- **Aviso no Início:** um bloco "Precisa da sua atenção", com no máximo 3 itens (ideia já mapeada). Por exemplo: "Ana apagou Mercado ontem".
- **Restaurar:** com a lixeira (2.1), dá para restaurar dali mesmo.

**Decisão pendente:** onde avisar (Início, Transações ou os dois) e por quanto tempo guardar o histórico.

**Decidido em 17/12/2026:** em vez do bloco no Início, um **sino** no alto de todas as telas, que junta os avisos da Família (exclusão e edição, dizendo o que mudou) e **mensagens do administrador** (uma conta separada, com o e-mail na seção 8 do `supabase/avisos.sql`), escritas numa tela dentro do app. Histórico de 30 dias.

**Feito em 17/12/2026, só no ambiente local (sem commit):**
- Banco, `supabase/avisos.sql`: gatilho que grava o aviso, funções para ver, marcar como lido, enviar, listar e apagar mensagens, cadastro do administrador pelo e-mail e faxina diária às 03:20. As tabelas não abrem para o app, e as funções de administrador exigem a verificação em duas etapas na conta do administrador.
- Testado numa cópia do banco (PGlite): 59 de 59 casos, com 3 controles negativos que falham como deviam. Os casos da lixeira (82) e do acerto continuam iguais.
- App: o sino no cabeçalho (`SinoDeAvisos.jsx`), com "Restaurar" nos avisos de exclusão; "Mensagens do A Par" no menu da conta do administrador (`JanelaMensagens.jsx`); a Política diz o que os avisos guardam e por quanto tempo (mesma versão 2026-12-17, sem novo aceite).

**Para testar o sino:**
1. [x] Rodar `supabase/avisos.sql` no **projeto de testes**. O fim mostra três tabelas: "faxina dos avisos agendada todo dia" = OK; "administrador cadastrado" = FALTA (esperado no projeto de testes, que não tem essa conta); e a conferência de 5 linhas, todas "OK".
2. [x] Criar a conta do administrador no projeto **real**: no painel do Supabase, Authentication › Users › Add user › Create new user, com o e-mail do administrador (o da seção 8 do `supabase/avisos.sql`), uma senha e "Auto Confirm User" marcado (o e-mail de confirmação ainda não chega a quem é de fora do time, até o item 1 ficar pronto).
3. [x] Rodar `supabase/avisos.sql` no **projeto real** e conferir: "administrador cadastrado" = OK e as outras linhas "OK".
4. [x] No `npm run dev`, entrar com a conta do administrador, passar pelo primeiro acesso e ativar a verificação em duas etapas em Meu perfil. Sair e entrar de novo com o código.
5. [x] Menu da conta › "Mensagens do A Par": enviar para "Uma pessoa", com o e-mail da sua conta pessoal. Na sua conta pessoal, o sino mostra o número 1 e a mensagem assinada "A Par"; ao abrir, o número some. Na tela do administrador, "Lida por 1 de 1".
6. [x] Enviar uma para "Todas as contas" e depois apagá-la: ela sai do sino de todos.
7. [x] Na sua conta pessoal, o menu não mostra "Mensagens do A Par".
8. [x] Família (com a outra pessoa): ela edita o valor de um lançamento seu e você vê no sino "(nome) editou ..." com o valor antes e depois.
9. [x] Ela exclui um lançamento seu: o aviso traz "Restaurar", que traz de volta. Excluir a compra parcelada inteira gera um aviso só.
10. [x] O que você mesmo edita ou exclui não gera aviso para você.

**Testado em 17/12/2026:** SQL rodado no projeto de testes e no real, conta do administrador criada e cadastrada, e os 10 passos acima deram certo.


### 3.3 Testar o convite do começo ao fim

Foi exatamente aqui que Couply e FinZap falharam: o "plano casal" era vendido, mas o cônjuge não conseguia entrar. Roteiro, com duas contas de teste:

- [x] Pessoa **sem conta** abre o link, se cadastra e entra na Família. **Refazer quando o item 1 estiver no ar**, porque o e-mail de confirmação passa a sair pelo Gmail do A Par.
- [x] Pessoa **com conta** abre o link antes de entrar e volta para o convite depois do login.
- [x] Pessoa com a verificação em duas etapas ligada.
- [x] Link vencido (mais de 7 dias) e link já usado.
- [x] Quem já é membro abre o link de novo.
- [x] Sair da Família e voltar por um convite novo.
- [x] Categoria privada: o outro não vê os lançamentos dela, nem as parcelas.
- [x] Quem criou a Família apaga a conta: a Família continua com quem fica.

Testado em 17/12/2026 pelo Sanmyr, com a conta de teste do A Par.

Já resolvido: a tela do convite explica que as finanças pessoais continuam só de cada um, que na Família todos veem os lançamentos (menos os de categorias privadas) e que dá para sair quando quiser.

### 3.4 Divisão e acerto entre o casal

**Problema.** É o motivo para um casal usar o A Par em vez de dois apps separados: responder "quem deve quanto a quem" sem lançar o mesmo gasto duas vezes. O Couply e o FinZap venderam o "plano casal" sem que ele funcionasse.

**Modelo decidido em 16/12/2026:** veja `MODELO-DO-ACERTO.md`. Em resumo:
- o gasto da casa é lançado na Família, com "quem pagou";
- quando sai do bolso de alguém, um "reflexo" vai para o espaço pessoal dessa pessoa;
- o percentual é combinado;
- o saldo é acumulado;
- ~~o acerto tem dois passos~~ e ~~as finanças pessoais ganham a linha "Casa"~~: trocados em 17/12 pelo acerto simples (abaixo), para o app não ficar complicado.

**Ordem:**
1. Percentuais, "quem pagou" e o reflexo. Pronto no ambiente local em 17/12 (veja abaixo).
2. Saldo e acerto simples. Pronto no ambiente local em 17/12 (veja abaixo).
3. ~~Linha "Casa".~~ Fora, com o acerto simples.
4. Compra parcelada da casa no cartão pessoal. Só se alguém pedir.

**Etapa 1, em 17/12/2026:**
- `supabase/acerto-etapa-1.sql` testado numa cópia do banco, montada com a estrutura real, em 103 casos. O teste também confere que cada regra falha quando a peça que a garante é tirada.
- Tela no ambiente local: "Pago com" na nova saída da Família, travas na edição, "Quem pagou os gastos da casa" nos totais e a divisão em Configurações › Família. Testes, ESLint e build passam.
- **Não publicar a etapa 1 sozinha.** Ela sai junto com a etapa 2 (saldo e acerto). O gasto pago com o próprio dinheiro aparece no Início pessoal como "Gasto da casa", dentro dos gastos.

**Para testar a etapa 1:**
- [x] Rodar `supabase/acerto-etapa-1.sql` no projeto de testes. Todas as linhas da conferência no fim devem sair "OK". Feito em 17/12: tudo OK.
- [x] Rodar o mesmo arquivo no projeto real. O site publicado continua funcionando: ele não lê as colunas novas. Feito em 17/12.
- [x] Com `npm run dev`, na Família: lançar um gasto com "Meu dinheiro" e conferir que ele aparece no seu espaço pessoal, na conta escolhida, com a categoria "Gasto da casa".
- [x] Mudar o valor na Família e conferir que o espaço pessoal acompanha. Trocar a conta no espaço pessoal e conferir que a forma de pagamento acompanha na Família.
- [x] Com a conta da outra pessoa: conferir que ela não muda o valor nem exclui, mas muda a descrição e a categoria.
- [x] Propor uma divisão em Configurações › Família e aceitar com a conta da outra pessoa.
- [x] Excluir o gasto na Família e conferir que ele sai do espaço pessoal também.

Testes feitos em 17/12, todos funcionando. A etapa 1 continua só no ambiente local, esperando a etapa 2.

**Etapa 2, acerto simples, em 17/12/2026:**
- **Decisão (17/12):** com medo de o app ficar complicado, o acerto em dois passos (registrar e confirmar, com lançamentos automáticos e travados nos espaços pessoais) e a linha "Casa" saíram. No lugar, como no Splitwise: o saldo no Início da Família e um acerto de um passo só, que é só um registro na Família.
- `supabase/acerto-etapa-2.sql` (só a tabela `acertos` e as regras dela) testado numa cópia do banco em 40 casos, também com as peças tiradas (sem o gatilho, 17 falham; com a regra de apagar frouxa, a que testa quem apaga falha).
- Tela no ambiente local: "Acerto da casa" no Início da Família, com a frase, "Como chegamos nesse número", "Registrar acerto" e a lista dos acertos. Testes, ESLint e build passam.
- Antes de o SQL rodar, a tela mostra "falta rodar o SQL" e o resto do app funciona.
- ~~**Depois:** antes de "Sair da Família", mostrar o saldo de quem sai.~~ Feito no ambiente local em 18/12 (veja "Ajustes da Família, 18/12").

**Para testar a etapa 2:**
- [x] Rodar `supabase/acerto-etapa-2.sql` no projeto de testes. Todas as linhas da conferência no fim devem sair "OK".
- [x] Rodar o mesmo arquivo no projeto real. O site publicado continua funcionando: ele não lê a tabela nova.
- [x] Com `npm run dev`, no Início da Família: conferir a frase do acerto com a divisão combinada nos testes da etapa 1 e um gasto pago com "Meu dinheiro".
- [x] Abrir "Como chegamos nesse número" e conferir a conta de cada um.
- [x] Registrar um acerto com o valor sugerido e conferir que a frase vira "Você está em dia com a casa".
- [x] Com a conta da outra pessoa: conferir que ela vê a mesma conta, do lado dela, e o acerto na lista.
- [x] Apagar o acerto e conferir que o saldo volta.
- Ajustes pedidos depois dos testes (17/12): "Como chegamos nesse número" em duas colunas (a conta à esquerda, os acertos à direita), sem o espaço vazio à direita; e Pix na forma de pagamento da nova saída, ao lado de Débito e Crédito (nos dois espaços).
- [ ] Publicar as etapas 1 e 2 (branch, prévia da Vercel, main). **Decidido em 17/12:** esperar o item 1 (e-mails pelo Gmail) ficar pronto e publicar tudo junto, numa vez só.

### 3.5 A Família como janela das contas pessoais (modelo 2), 19/12/2026

O Sanmyr percebeu que estava lançando o mesmo gasto duas vezes, uma no pessoal e outra na Família. No modelo novo, todo gasto é lançado só no pessoal. Cada pessoa escolhe quais categorias divide com a Família e com quem, e a Família vira uma janela: mostra valor, data, categoria e quem pagou, sem a descrição, e não recebe lançamentos. A divisão, o saldo e o acerto continuam.

O modelo completo, com exemplo, regras, esboço do banco e o que sai do modelo 1, está no `MODELO-DO-ACERTO.md`.

- **Decidido em 19/12:** só por categoria; com quem, por categoria; sem descrição; janela pura (a conta conjunta fica para depois).
- **Decidido depois, também em 19/12:** percentual reescalado quando a categoria é dividida com parte da Família; quem sai vira um registro fixo; o sino fica só no pessoal; a Família tem Início, Transações, Carteira (a fatura da casa de cada membro), Orçamento (pelo nome da categoria) e Metas (cada um aporta do próprio espaço); ligar uma categoria mostra também os gastos antigos; na migração, os gastos que só existem na Família são apagados.
- **Publicação:** a parte da Família espera o modelo 2. O resto (lixeira, sino, faturas por mês, segurança e testes automáticos) pode ir para a `main` junto com o item 1.

**Banco, parte 1 (`supabase/familia-janela.sql`, 19/12/2026).** Só acrescenta: o app de hoje continua igual, e nenhum dado muda. Testado numa cópia do banco (PGlite) em 93 casos, com 9 controles negativos. A parte 2 (migração dos gastos que estão na Família) roda só junto com a publicação das telas novas.

- [x] Rodar o `familia-janela.sql` no projeto de **testes** (SQL Editor). A conferência do fim deve mostrar 12 linhas, todas "OK".
- [x] Rodar o mesmo arquivo no projeto **real**. De novo, 12 linhas "OK".
- [x] Abrir o A Par (`npm run dev`) e conferir que nada mudou: Início, Transações, Família e o sino funcionam como antes.

Em 19/12/2026: o Sanmyr rodou nos dois projetos, as conferências deram "OK" e o app continuou igual.

**Telas, parte 1: "O que eu divido com a Família" (Configurações › Família), 19/12/2026.** Por enquanto, a escolha só fica gravada: a Família ainda não mostra esses gastos (isso é a parte 2 das telas). Conferido num navegador com dados de mentira (6 cenários).

- [x] No espaço **Eu**, abrir Configurações › Família. Aparece "O que eu divido com a Família", com as suas categorias de saída. As privadas e as de entrada não aparecem.
- [x] Ligar uma categoria: aparece o aviso "… agora aparece na Família." Atualizar a página (F5): continua ligada.
- [x] Desligar a mesma categoria (no mesmo mês): aparece "… não aparece mais na Família." Fica como se nunca tivesse ligado.
- [x] Categorias com o mesmo nome de uma categoria da Família mostram a etiqueta "nome da casa".
- [x] Abrir "Nomes da casa que você ainda não tem" e clicar num nome: a categoria é criada no seu espaço pessoal (confira em Orçamento › Categorias) e já aparece ligada.
- [x] Com a conta de teste da Família: o sino mostra que você começou a dividir e, ao desligar, que parou.
- [x] Trocar para o espaço **Família** e abrir Configurações: a seção mostra as mesmas categorias pessoais (não as da Família).

Em 19/12/2026: o Sanmyr fez todos os testes da parte 1 e deu certo.

**Telas, parte 2: o Início e as Transações da Família como janela, 19/12/2026.** Com a Família em uso, as duas páginas leem os gastos que cada pessoa divide (função `familia_gastos`), sem a descrição e sem "Nova transação". O "Acerto da casa" ainda usa os gastos antigos da Família: muda na próxima parte. Carteira, Orçamento e Metas da Família também ficam para as próximas partes. Conferido num navegador com dados de mentira (4 cenários).

- [x] No espaço **Eu**, com pelo menos uma categoria dividida: em Transações, os lançamentos dela mostram a etiqueta "dividido". Passar o mouse mostra quem vê.
- [x] Trocar para **Família** e abrir o Início: a frase soma os gastos divididos do mês (os seus e os da outra pessoa), sem "Nova transação" e sem "Entrou".
- [x] Em "Gastos por categoria", categorias com o mesmo nome (a sua e a da outra pessoa) aparecem numa linha só. Se a categoria da Família de mesmo nome tem valor orçado, aparece "de R$ …".
- [x] A revisão da semana da Família mostra só "Gastos" e a categoria que mais mudou.
- [x] Abrir Transações na Família: lista com data, categoria, quem pagou, cartão e valor, sem a descrição. "Quem pagou" soma o total de cada um. Os filtros de categoria e de pessoa funcionam.
- [x] Uma compra no crédito aparece no mês da fatura, com a etiqueta "fatura de …", e o cartão com a parcela (ex.: "Roxinho, 1/3").
- [x] Com a conta de teste da Família: os gastos que ela divide aparecem para você, e os seus aparecem para ela. Um gasto de categoria que não está dividida não aparece.
- [x] Voltar para **Eu**: Início e Transações continuam como antes.

Em 19/12/2026: o Sanmyr testou a parte 2 e aprovou.

**Telas, parte 3: o acerto da casa no modelo 2, 19/12/2026.** O "Acerto da casa" (Início da Família) e o saldo mostrado antes de "Sair da Família" passam a usar os gastos divididos. A conta é **por par**: você e cada pessoa. Em cada gasto, a parte de cada um vem da divisão combinada do mês em que o gasto conta, recalculada só entre quem participa dele. Quem saiu entra pelo registro fixo, numa linha "Quem saiu da Família". Conferido num navegador com dados de mentira (6 cenários).

- [x] Trocar para **Família** e abrir o Início. Com uma divisão combinada, o "Acerto da casa" mostra uma frase por pessoa com conta em aberto (ex.: "Ana deve R$ 176,00 a você.").
- [x] Conferir o valor de cabeça com um caso simples: some o que cada um dividiu nos meses com divisão; a outra pessoa deve a parte dela nos seus gastos, e você deve a sua nos gastos dela.
- [x] "Como chegamos nesse número": tabela por pessoa com "Parte dela nos seus gastos", "Sua parte nos gastos dela", "Acertos" e "Saldo" ("a receber" ou "a pagar"). Se há gastos antes da primeira divisão, aparece "Os gastos antes de <mês> não entram no saldo".
- [x] "Registrar acerto" já vem preenchido com quem paga, quem recebe e o valor. Registrar e conferir que a frase muda. Apagar o acerto de teste.
- [x] Em Configurações › Família, clicar em "Sair da Família" (sem confirmar): a caixa mostra a mesma frase do saldo. Clicar em "Cancelar".

Em 19/12/2026: o Sanmyr testou a parte 3 e aprovou.

**Telas, parte 4: a Carteira da Família, 19/12/2026.** Com a Família em uso, a Carteira mostra "Faturas da casa": a fatura do cartão de cada pessoa, só com os gastos que ela divide, deste mês em diante (inclusive as parcelas futuras). Só leitura, sem "Novo cartão" e sem as contas da Família: cada um paga a própria fatura no espaço pessoal, e a Família não sabe se a fatura já foi paga. Conferido num navegador com dados de mentira.

- [x] No espaço **Eu**, comprar no crédito numa categoria dividida (ou usar uma compra que já existe).
- [x] Trocar para **Família** e abrir a Carteira: aparece "Faturas da casa", uma linha por mês, com quem e qual cartão ("Você (Nubank) e Ana (Roxinho)"), os vencimentos e a parte da casa.
- [x] Clicar no mês: abre a fatura de cada pessoa e cartão, com o vencimento e as compras (categoria, data da compra e parcela), sem a descrição.
- [x] Uma compra parcelada aparece em cada mês da fatura, com "parcela 1/3", "2/3"...
- [x] As compras à vista (débito, Pix) não aparecem na Carteira, só nas Transações.
- [x] Voltar para **Eu**: a Carteira pessoal continua igual (cartões, contas, próximas faturas e pagar fatura).

Em 19/12/2026: o Sanmyr testou a parte 4 e aprovou.

**Telas, parte 5: o Orçamento da Família, 19/12/2026.** As linhas do orçamento são as categorias da casa (o orçado fica nelas, como antes). O realizado vem dos gastos que cada pessoa divide, juntados pelo nome da categoria ("Mercado" no pessoal entra em "Mercado" da casa, sem diferença de maiúsculas e acentos). O gasto de uma categoria que a casa não tem entra nas Saídas, mas em nenhum grupo, e aparece num aviso com o botão "Criar na casa", que cria a categoria com o mesmo nome (a classificar). Sem entradas, sobra e benefícios. Com três pessoas ou mais, o texto avisa que entram só os gastos divididos com você. Investimentos continua com as metas da casa; os aportes entram na parte das Metas. Conferido num navegador com dados de mentira.

- [x] Trocar para **Família** e abrir o Orçamento: aparece o texto "Quanto a casa quer gastar em cada categoria..." e só Saídas e Investimentos em cima.
- [x] Uma categoria da casa com o mesmo nome de uma categoria dividida (por exemplo "Mercado") mostra no Realizado a soma do que cada pessoa gastou nela no mês.
- [x] Mudar o orçado de uma categoria da casa e trocar de página e voltar: o valor ficou salvo.
- [x] Se alguém divide uma categoria que a casa não tem, aparece o aviso com o nome e o valor. Clicar em "Criar na casa": a categoria aparece em "A classificar", já com o realizado. Classificar e dar um orçado.
- [x] Trocar o mês no seletor: os números acompanham.
- [x] Voltar para **Eu**: o Orçamento pessoal continua igual (entradas, sobra, benefícios).

Em 19/12/2026: o Sanmyr testou a parte 5 e aprovou.

**Telas, parte 6: as Metas da Família, 19/12/2026.** Com a Família em uso, Metas e investimentos mostra as metas da casa: o valor (aportes menos resgates, sem o rendimento), o alvo, o quanto por mês até o prazo, quanto cada pessoa aportou e a lista dos aportes. Qualquer membro cria, edita e encerra as metas (só de valor fixo, sem reserva de emergência). Não há aplicações nem "Novo aporte" na Família. No espaço **Eu**, o "Novo aporte" mostra as metas da Família num grupo próprio; o aporte fica na aplicação pessoal e aponta para a meta da casa. No histórico da aplicação ele aparece com "(meta da Família)", e no Orçamento pessoal entra na linha "Metas da Família", fora de "Aportes sem meta". No Orçamento da casa, cada meta mostra o orçado por mês e os aportes do mês. Conferido num navegador com dados de mentira.

- [x] Trocar para **Família** e abrir Metas e investimentos: aparece "As metas da casa...", sem a aba Investimentos e sem "Novo aporte".
- [x] Clicar em "Nova meta": o formulário não oferece reserva de emergência. Criar uma meta com valor e prazo.
- [x] Voltar para **Eu**, abrir "Novo aporte", escolher uma aplicação de renda fixa: no campo Meta aparece o grupo "Metas da Família" com a meta criada. Escolher ela: aparece o aviso "O dinheiro continua na sua aplicação...". Registrar.
- [x] No histórico da aplicação, o aporte aparece com "(meta da Família)". No Orçamento pessoal, em Investimentos, aparece a linha "Metas da Família" com o valor.
- [x] Trocar para **Família**: a meta mostra o valor, "Você" com o aporte e, em "Ver os aportes", a data e o valor (sem a aplicação).
- [x] Se a outra pessoa também aportar, cada uma aparece com o seu total.
- [x] Registrar um resgate da meta da Família no espaço **Eu**: na Família, o valor da meta diminui e o resgate aparece com "(resgate)".

Em 19/12/2026: o Sanmyr testou a parte 6. Tudo certo, menos o resgate: dava para tirar mais do que estava guardado, e a meta de teste ficou em −R$ 200,00. Corrigido: o resgate ligado a uma meta vai só até o que ela tem naquela aplicação. Numa meta da Família, isso são os seus aportes menos os seus resgates ali (cada um só tira o que colocou). Numa meta pessoal, é o valor de hoje da meta ali. No campo da meta, o resgate mostra quanto há ("seus aportes aqui: R$ 300,00"). Conferido num navegador com dados de mentira.

- [x] No espaço **Eu**, apagar o resgate de teste que deixou a meta negativa: Metas e investimentos › aba Investimentos › histórico da aplicação › excluir o resgate. Na Família, a meta volta ao valor certo.
- [x] Abrir "Novo aporte" › Resgate e escolher a meta da Família: a opção mostra "seus aportes aqui: R$ ...".
- [x] Tentar resgatar mais do que isso: aparece "Esta meta tem R$ ... em <aplicação> vindos dos seus aportes. Resgate até esse valor." e nada é gravado.
- [x] Resgatar até esse valor: grava, e na Família a meta diminui.
- [x] O mesmo numa meta pessoal: resgatar mais do que a meta tem na aplicação é barrado.

Em 19/12/2026: criar de novo uma meta com o nome de outra dava "já existe", sem ela aparecer. Motivo: "Encerrar meta" só esconde; a meta continua no banco com o nome e os aportes, e o nome é único por espaço. Corrigido sem SQL: as metas encerradas aparecem no fim da aba Metas (pessoal e Família), em "Metas encerradas (N)", com o botão "Reativar", e o erro do nome repetido explica isso. A reserva de emergência encerrada só reativa se não houver outra ativa (na Família, não reativa).

- [x] Na **Família**, abrir Metas e investimentos: no fim da página aparece "Metas encerradas (N)". Abrir e conferir a meta encerrada.
- [x] Tentar criar uma meta com o mesmo nome dela: aparece "Já existe uma meta com esse nome, talvez encerrada...".
- [x] Clicar em "Reativar": a meta volta, com os aportes de antes.
- [x] No espaço **Eu**, o mesmo vale para as metas pessoais encerradas.

Em 19/12/2026: o Sanmyr testou as correções da parte 6 (resgate e metas encerradas) e aprovou. O aporte e o resgate de teste foram apagados direto no banco.

**Telas, parte 7: o sino só no espaço pessoal, 19/12/2026.** Com a Família em uso, o sino some do cabeçalho de todas as páginas. Os avisos são da pessoa, inclusive os da Família (proposta de divisão, categoria dividida com você), e aparecem no sino quando ela volta para **Eu**. Nada muda no banco. Conferido num navegador com dados de mentira (Início, Transações, Carteira, Orçamento, Metas e Configurações na Família, e o Início pessoal).

- [x] Trocar para **Família**: o sino não aparece no topo de nenhuma página.
- [x] Voltar para **Eu**: o sino aparece, com o número de avisos novos.
- [x] Com a outra pessoa, começar a dividir uma categoria com você (ou propor uma divisão): o aviso chega no sino do espaço **Eu**, mesmo se você estiver na Família na hora.

Em 19/12/2026: o Sanmyr testou a parte 7 e aprovou. As telas do modelo 2 estão prontas; falta o pacote da publicação (banco parte 2, textos antigos de Configurações › Família e limpeza do código do modelo antigo).
- [x] No Orçamento da **Família**, em Investimentos, a meta aparece com o orçado por mês e o aporte do mês no realizado.

**Pacote da publicação, 20/12/2026.** Três partes, prontas no ambiente local:

1. **Banco, parte 2 (`supabase/familia-janela-migracao.sql`).**
   - Os gastos da casa pagos com dinheiro próprio ficam só no espaço pessoal de quem pagou, com uma categoria do mesmo nome, que passa a ser dividida com a Família.
   - Todo o resto que estava na Família é apagado: lançamentos, contas, cartões, compras parceladas, aplicações e a categoria "Contribuições".
   - A Família passa a recusar lançamentos novos.
   - Testado numa cópia do banco (PGlite): 61 casos, rodando duas vezes seguidas, com 7 controles negativos. Detalhes em `MODELO-DO-ACERTO.md`, "Parte 2".
2. **Textos.** Atualizados para o modelo novo: Configurações › Família (criar, sair, explicação), a página do convite, a Política de Privacidade e os Termos de Uso. A versão dos termos passou para 19/12/2026: todo mundo aceita de novo no próximo acesso.
3. **Limpeza do código do modelo antigo.**
   - Saíram o "Pago com" da nova transação, o "Lançado por" e o "Quem pagou os gastos da casa" das Transações pessoais, os avisos de exclusão e de edição do sino e o texto da Lixeira da Família.
   - Na Família, a janela "Nova categoria" não oferece mais "Entrada" nem "Categoria privada".
   - O app não lê mais as colunas `pago_por` e `reflexo_de`: funciona com o banco antes e depois da parte 2.
   - Conferido com os testes automáticos (507), o ESLint, o build e um navegador com dados de mentira (24 cenários).

Agora, no projeto de **testes**:

- [ ] No SQL Editor do projeto de testes, rodar `supabase/familia-janela-migracao.sql`. A conferência do fim tem 14 linhas, todas "OK".
- [ ] Rodar o mesmo arquivo de novo: tudo "OK", e a última linha ("resumo desta rodada") diz "nada a trocar (já tinha rodado)".

No ambiente local (ele usa o banco real, que ainda não tem a parte 2; o app novo funciona assim mesmo):

- [ ] Ao entrar, aparece de novo a tela "Termos de Uso e Privacidade". Aceitar.
- [ ] Configurações › Família: os textos falam em categorias divididas e em lançar no espaço pessoal.
- [ ] **Eu** › Nova transação: Entrada e Saída, sem o "Pago com".
- [ ] **Eu** › Transações: sem a coluna "Lançado por" e sem o filtro de pessoas. A Lixeira diz "Só você vê a sua Lixeira."
- [ ] **Família** › Orçamento › Categorias › Nova categoria: a classificação não tem "Entrada", e não aparece "Categoria privada".

Na publicação (junto com o item 1), nesta ordem:

- [ ] Rodar o backup: GitHub › Actions › backup › Run workflow. Esperar terminar.
- [ ] Publicar a branch na `main` e esperar o deploy da Vercel terminar.
- [ ] Logo depois, rodar `supabase/familia-janela-migracao.sql` no projeto **real**. Conferência toda "OK". A última linha diz quantos gastos da casa ficaram no pessoal e quantos registros da Família foram apagados.
- [ ] **Eu** › Transações: os gastos que eram "Gasto da casa" agora têm categoria e a marca "dividido".
- [ ] **Família** › Transações: esses gastos aparecem, sem descrição.
- [ ] O sino não tem mais avisos de "excluiu" ou "editou".

### Ajustes da Família, 18/12/2026

Pedidos do Sanmyr depois de revisar o que faltava na Família:

1. **A Família cuida só dos gastos, não das entradas.** A renda de cada um fica no espaço pessoal. No Início, Transações e Orçamento da Família saem as entradas, a sobra, a previsão e o saldo das contas; a frase principal diz quanto somaram os gastos da casa no mês. A nova transação na Família é sempre saída. Sem SQL. Uma entrada antiga na Família continua na lista e ainda pode virar saída.
2. **Proposta de divisão no sino.** `supabase/avisos-divisao.sql`: quem recebe a proposta ganha um aviso com a parte dele e o mês; retirar ou recusar apaga o aviso. Testado numa cópia do banco em 32 casos, com dois controles negativos (sem o gatilho, 10 falham; sem a cascata, 7 falham).
3. **Saldo antes de sair da Família.** A janelinha do navegador virou uma confirmação na própria tela, com o saldo da casa de quem sai.

**Para testar:**
- [x] Rodar `supabase/avisos-divisao.sql` no projeto de testes. As 6 linhas da conferência no fim devem sair "OK".
- [x] Rodar o mesmo arquivo no projeto real.
- [x] Com `npm run dev`, na Família: o Início mostra "Os gastos da casa somam…", sem "Entrou", "Nas contas" e o gráfico da renda. Transações e Orçamento sem entradas e sobra. A nova transação não tem o botão Entrada.
- [x] No espaço pessoal, tudo continua como antes (entradas, sobra, previsão, gráfico).
- [x] Propor uma divisão em Configurações › Família e, com a conta da outra pessoa, ver o aviso no sino e clicar em "Ver a proposta".
- [x] Recusar a proposta e conferir que o aviso some do sino.
- [x] Em Configurações › Família, clicar em "Sair da Família" e conferir o saldo na confirmação. Clicar em Cancelar (não precisa sair de verdade).

Testado em 18/12/2026 pelo Sanmyr: o SQL rodou nos dois projetos e todos os itens acima foram conferidos.

### Faturas juntas por mês na Carteira, 18/12/2026

Pedido do Sanmyr: com dois cartões vencendo no mesmo mês, "Próximas faturas" mostrava duas linhas de janeiro, e o total do mês ficava confuso. Agora, com "Todos os cartões", cada mês aparece uma vez, com os cartões, o vencimento e o total. Ao clicar no mês, aparece a fatura de cada cartão (datas, status, valor e o botão Pagar) com os lançamentos e as parcelas. O pagamento continua por cartão, como no banco. Com um cartão escolhido no filtro, a tabela fica como antes. Sem SQL.

**Para testar (no `npm run dev`):**
- [x] Com dois cartões vencendo no mesmo mês, "Próximas faturas" mostra o mês uma vez só, com o total dos dois.
- [x] Clicar no mês mostra os dois cartões, cada um com os lançamentos e o botão Pagar.
- [x] Pagar a fatura de um cartão: ela sai do mês, e o mês continua com a do outro cartão.
- [x] Escolher um cartão no filtro: a tabela fica como antes, uma linha por fatura.

Testado em 18/12/2026 pelo Sanmyr.

### Segurança, 18/12/2026

Pedidos do Sanmyr:

1. **A proteção contra scripts (Content-Security-Policy) passou a valer.** Estava só observando desde 12/12. Conferido no computador com o site montado e os cabeçalhos do `vercel.json`: as 13 conferências de 12/12 passam (um script injetado e um envio para outro site são bloqueados), e as 6 abas internas abrem, na Família e no pessoal, sem nenhum bloqueio.
2. **Ligar e desligar a verificação em duas etapas pedem a senha.** Antes, bastava estar com o A Par aberto: quem usasse a sessão de outra pessoa podia ligar a verificação com o próprio celular e trancar o dono fora. Agora, ativar pede a senha, e desativar pede a senha e o código. Era o achado 6 da auditoria de 16/12. A conferência é feita pela tela, porque o Supabase não tem como exigir isso no servidor. Sem SQL.

**Para testar:**
- [x] Na prévia da Vercel, com o console aberto (F12 › Console), passar por todas as abas e abrir algumas janelas (nova transação, Meu perfil, sino). Não pode aparecer mensagem vermelha com "Content Security Policy". Avisos que citam vercel.live ou o Kaspersky podem ser ignorados.
- [x] No `npm run dev`, com a conta de teste, em Meu perfil › Verificação em duas etapas: clicar em Ativar com a senha errada mostra "A senha está errada." e não aparece o QR code.
- [x] Ativar com a senha certa: aparece o QR code, e a ativação segue como antes.
- [x] Desativar com a senha errada não desativa; com a senha e o código certos, desativa.

Testado em 18/12/2026 pelo Sanmyr. Na prévia, o único aviso no console foi o bloqueio do `vercel.live/.../feedback.js`, a barra de comentários que a Vercel põe só nas prévias. O site publicado não carrega esse script, então não é problema.

### Testes no GitHub e sessão mais curta, 18/12/2026

1. **Testes automáticos a cada push** (`.github/workflows/testes.yml`): testes, ESLint e build, em qualquer branch. Grátis, porque o repositório é público, e sem segredos. As ferramentas do GitHub ficam fixas pelo commit (checkout v7.0.1 e setup-node v7.2.0). Conferido antes numa cópia só com o que está commitado, sem o `.env.local` e no fuso UTC: 474 testes, ESLint e build OK.
2. **Token de acesso de 1 hora para 15 minutos** (painel do Supabase, sem código). Diminui o tempo em que uma sessão encerrada ainda funciona. Era o achado 17 da auditoria de 16/12. Fechar de vez exigiria uma regra no banco que confere se a sessão ainda existe; fica para depois, se for preciso.

**Para fazer e testar:**
- [x] Depois do push, abrir a aba **Actions** do repositório no GitHub: a rotina "Testes" deve terminar com o ✓ verde (leva uns 2 minutos).
- [x] No painel do Supabase, no projeto **real**: Authentication › Sessions (ou Project Settings › JWT Keys, se não estiver lá). No campo do tempo de validade do token de acesso (em segundos, hoje 3600), colocar **900** e salvar. O projeto de testes não precisa, porque o app não usa ele.
- [ ] Sair do A Par, entrar de novo e usar normalmente por mais de 15 minutos: o app continua funcionando, sem pedir login.
- [ ] (Opcional) Para conferir o valor: F12 › Application › Local Storage › a chave `sb-…-auth-token`. O campo `expires_in` deve mostrar 900. Não copie nem cole o conteúdo dessa chave: ele tem o token da sua sessão.

Em 18/12/2026: o commit d9010d5 passou na rotina "Testes" do GitHub (24 segundos, todos os passos com ✓), e o Sanmyr trocou a validade para 900 no projeto real.

---

## 4. Fase 4: regras para quando o A Par for pago

As maiores categorias de reclamação do Mobills são "cobrança indevida" e "não consigo cancelar". Vale anotar estas regras no README ("Legal e negócio") desde já:

- **Cancelar** no próprio app, em 2 cliques, sem precisar de e-mail nem WhatsApp.
- **Renovação:** avisar 7 dias antes, sem renovação surpresa.
- **Arrependimento:** devolver o dinheiro em até 7 dias da compra, sem perguntas (Código de Defesa do Consumidor, art. 49).
- **Cobrança indevida:** estorno rápido, sem a pessoa precisar insistir.
- **Teste grátis:** dizer a data em que ele vira pago e avisar antes.
- **Planos:** a página de planos só promete o que já existe, e o plano casal só é vendido depois do roteiro do 3.3.
- **Mudar ou encerrar um recurso:** avisar com prazo e oferecer a exportação dos dados antes.
- **Excluir a conta** continua sem barreiras, como já é hoje.
- **Prazo de resposta:** cumprir o que o "Relatar um problema" promete (hoje, 2 dias úteis).

---

## Decisões pendentes

1. **Item 2.2 (adiado):** o ajuste de saldo conta como entrada/saída do mês ou fica fora dos totais.

Decidido:
- o modelo do 3.4 (16/12/2026, `MODELO-DO-ACERTO.md`), com o acerto simples no lugar dos dois passos (17/12);
- item 1: um Gmail só do A Par (17/12);
- item 2.1: lixeira de 30 dias (17/12), feita e testada em 17/12;
- item 2.2: adiado para quando houver Open Finance (17/12);
- item 3.2: versão completa, depois da lixeira (17/12); virou o sino de avisos, com mensagens do administrador por uma tela no app e histórico de 30 dias;
- item 2.4: pagamento parcial da fatura só com um aviso na janela "Pagar fatura" (17/12).

## Fontes

- Mobills: [perfil](https://www.reclameaqui.com.br/empresa/mobills-educacao-financeira/), [saldos incorretos](https://www.reclameaqui.com.br/mobills-educacao-financeira/inconsistencia-de-dados-e-saldos-incorretos-no-mobills_kZxB5Z8VM9bdC--J/), [app apagou meus dados](https://www.reclameaqui.com.br/mobills-educacao-financeira/app-apagou-todos-meus-dados_NZJmKFdYvOMNJ911/), [fatura errada após Open Finance](https://www.reclameaqui.com.br/mobills-educacao-financeira/fatura-do-cartao-de-credito-incorreta-apos-open-finance-e-dificuldade-no-atendimento-para-reembolso-do-plano-premium_XPuMAgmBISiudvqI/), [lançamentos importados duplicados](https://www.reclameaqui.com.br/mobills-educacao-financeira/saldo-incorreto-lancamentos-importados-duplicados_hJhDl1Y3AvpmwZF1/), [exclusão de conta](https://www.reclameaqui.com.br/mobills-educacao-financeira/dificuldade-e-obstaculos-para-exclusao-de-conta-e-dados-pessoais-no-mobills_2RwM7ynknXjly3Bb/)
- Organizze: [perfil](https://www.reclameaqui.com.br/empresa/organizze/), [previsões incorretas](https://www.reclameaqui.com.br/organizze/previsoes-financeiras-incorretas-e-falta-de-suporte-da-empresa_sJ5zrKYS39s3yl_3/), [saldo diferente entre web e celular](https://www.reclameaqui.com.br/organizze/erro-de-sincronizacao-de-saldo-entre-versao-web-e-celular_y1m60qa6127Fjcse/), [não é possível excluir a conta](https://www.reclameaqui.com.br/organizze/nao-e-possivel-excluir-minha-conta_LjFyaYrL4uE4id7Y/)
- Minhas Economias: [perfil](https://www.reclameaqui.com.br/empresa/minhas-economias/), [histórico perdido na atualização](https://www.reclameaqui.com.br/minhas-economias/aplicativo-minhas-economias-perda-de-historico-apos-atualizacao-e-imposicao-de-associacao-bancaria_07A7ARQ-ufdt7kCS/), [login bloqueado](https://www.reclameaqui.com.br/minhas-economias/login-bloqueado_2Io_dzrv0-wA8eFo/)
- Apps de casal: [Couply](https://www.reclameaqui.com.br/cleiton-querobin/couply-controle-financeiro_fyBV5D_hUJVOZsYV/), [FinZap](https://www.reclameaqui.com.br/empresa/finzap/lista-reclamacoes/)
- Supabase: [SMTP próprio](https://supabase.com/docs/guides/auth/auth-smtp), [limites de e-mail](https://supabase.com/docs/guides/auth/rate-limits), [pausa do projeto gratuito](https://supabase.com/docs/guides/platform/free-project-pausing)

Atualizado em: 16/12/2026
