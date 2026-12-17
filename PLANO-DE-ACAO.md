# A Par: o que falta do plano de ação

Plano montado em 16/12/2026 a partir da pesquisa no Reclame Aqui sobre apps parecidos (Mobills, Organizze, Minhas Economias, Couply e FinZap). A ideia é não repetir no A Par os problemas que mais geram reclamação: números errados, dados perdidos, suporte que não responde, e-mail que não chega e o "plano casal" que não funciona. Tudo aqui continua com **custo zero**.

## Resumo

| # | Item | Fase | Situação | Precisa de decisão? |
|---|---|---|---|---|
| 0 | Fechar os itens 2, 3 e 4 (relatar problema, registro de erros, banco ativo) | 1 | Feito (17/12) | Não |
| 1 | E-mails que chegam a qualquer pessoa (SMTP próprio) | 1 | Em andamento (17/12): Gmail criado, código pronto no ambiente local, falta o painel | Não |
| 2.1 | Desfazer exclusões | 2 | Não começado | Sim: lixeira ou "Desfazer" |
| 2.2 | Conferir o saldo com o do banco | 2 | Não começado | Sim: como o ajuste conta no mês |
| 2.3 | Projeto de testes e teste de restauração do backup | 2 | Feito (17/12): backup restaurado e conferido | Não |
| 2.4 | Testes com os casos que quebram nos concorrentes | 2 | Em parte coberto | Não |
| 3.1 | Mostrar quem lançou, na Família | 3 | Feito (17/12): publicado e testado com a conta da outra pessoa | Não |
| 3.2 | Avisar quando a outra pessoa mexe no que é seu | 3 | Não começado | Sim: onde avisar |
| 3.3 | Testar o convite do começo ao fim | 3 | Não começado | Não |
| 3.4 | Divisão e acerto entre o casal | 3 | Etapas 1 e 2 prontas e testadas (17/12), SQL nos dois projetos; publicar junto com o item 1 | Não |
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

**Decisão pendente:** lixeira de 30 dias ou só "Desfazer".

### 2.2 Conferir o saldo com o do banco

**Problema.** No Organizze, o saldo ficou diferente do banco e a pessoa precisou "forçar" o valor. No Mobills, a conciliação deu errado. Quando o número não bate, a pessoa deixa de confiar no app.

**Proposta.**
1. Na Carteira, em cada conta, um botão "Conferir com o banco".
2. A pessoa digita o saldo que o banco mostra.
3. O app mostra a diferença e as últimas movimentações da conta, para ajudar a achar o que faltou.
4. Se a pessoa quiser, o app cria um lançamento "Ajuste de saldo", visível e com a data de hoje, sem esconder nada.

**Decisão pendente:** o ajuste conta como entrada ou saída do mês (mexe na sobra) ou fica fora dos totais, como os aportes? Recomendo fora dos totais, com uma etiqueta própria.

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

**A cobrir:**
- [ ] Pagamento parcial da fatura: o que sobra e como aparece no mês seguinte. Conferir o comportamento atual antes de escrever o teste.
- [ ] Desfazer o pagamento de uma fatura.
- [ ] Centavos da compra parcelada (100 em 3x = 33,34 + 33,33 + 33,33).
- [ ] Excluir só uma parcela e excluir a compra inteira.
- [ ] Editar o valor de uma parcela.
- [ ] Compra parcelada que atravessa o ano.
- [ ] Importação de extrato: hoje só existe no primeiro acesso, por isso não há como importar o mesmo extrato duas vezes. Se a importação passar a valer depois, ela precisa detectar lançamentos repetidos.
- [ ] Antecipação de parcelas: o A Par não tem. Se tiver um dia, entra aqui.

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

### 3.3 Testar o convite do começo ao fim

Foi exatamente aqui que Couply e FinZap falharam: o "plano casal" era vendido, mas o cônjuge não conseguia entrar. Roteiro, com duas contas de teste:

- [ ] Pessoa **sem conta** abre o link, se cadastra e entra na Família. Depende do item 1, por causa do e-mail de confirmação.
- [ ] Pessoa **com conta** abre o link antes de entrar e volta para o convite depois do login.
- [ ] Pessoa com a verificação em duas etapas ligada.
- [ ] Link vencido (mais de 7 dias) e link já usado.
- [ ] Quem já é membro abre o link de novo.
- [ ] Sair da Família e voltar por um convite novo.
- [ ] Categoria privada: o outro não vê os lançamentos dela, nem as parcelas.
- [ ] Quem criou a Família apaga a conta: a Família continua com quem fica.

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
- **Depois:** antes de "Sair da Família", mostrar o saldo de quem sai (regra do `MODELO-DO-ACERTO.md`). Ficou fora para não aumentar esta etapa.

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

1. **Item 1:** criar um Gmail só do A Par ou usar o seu.
2. **Item 2.1:** lixeira de 30 dias ou só "Desfazer" por alguns segundos.
3. **Item 2.2:** o ajuste de saldo conta como entrada/saída do mês ou fica fora dos totais.
4. **Item 3.2:** onde avisar das mudanças feitas pela outra pessoa e por quanto tempo guardar o histórico.

Decidido: o modelo do 3.4 (16/12/2026, `MODELO-DO-ACERTO.md`).

## Fontes

- Mobills: [perfil](https://www.reclameaqui.com.br/empresa/mobills-educacao-financeira/), [saldos incorretos](https://www.reclameaqui.com.br/mobills-educacao-financeira/inconsistencia-de-dados-e-saldos-incorretos-no-mobills_kZxB5Z8VM9bdC--J/), [app apagou meus dados](https://www.reclameaqui.com.br/mobills-educacao-financeira/app-apagou-todos-meus-dados_NZJmKFdYvOMNJ911/), [fatura errada após Open Finance](https://www.reclameaqui.com.br/mobills-educacao-financeira/fatura-do-cartao-de-credito-incorreta-apos-open-finance-e-dificuldade-no-atendimento-para-reembolso-do-plano-premium_XPuMAgmBISiudvqI/), [lançamentos importados duplicados](https://www.reclameaqui.com.br/mobills-educacao-financeira/saldo-incorreto-lancamentos-importados-duplicados_hJhDl1Y3AvpmwZF1/), [exclusão de conta](https://www.reclameaqui.com.br/mobills-educacao-financeira/dificuldade-e-obstaculos-para-exclusao-de-conta-e-dados-pessoais-no-mobills_2RwM7ynknXjly3Bb/)
- Organizze: [perfil](https://www.reclameaqui.com.br/empresa/organizze/), [previsões incorretas](https://www.reclameaqui.com.br/organizze/previsoes-financeiras-incorretas-e-falta-de-suporte-da-empresa_sJ5zrKYS39s3yl_3/), [saldo diferente entre web e celular](https://www.reclameaqui.com.br/organizze/erro-de-sincronizacao-de-saldo-entre-versao-web-e-celular_y1m60qa6127Fjcse/), [não é possível excluir a conta](https://www.reclameaqui.com.br/organizze/nao-e-possivel-excluir-minha-conta_LjFyaYrL4uE4id7Y/)
- Minhas Economias: [perfil](https://www.reclameaqui.com.br/empresa/minhas-economias/), [histórico perdido na atualização](https://www.reclameaqui.com.br/minhas-economias/aplicativo-minhas-economias-perda-de-historico-apos-atualizacao-e-imposicao-de-associacao-bancaria_07A7ARQ-ufdt7kCS/), [login bloqueado](https://www.reclameaqui.com.br/minhas-economias/login-bloqueado_2Io_dzrv0-wA8eFo/)
- Apps de casal: [Couply](https://www.reclameaqui.com.br/cleiton-querobin/couply-controle-financeiro_fyBV5D_hUJVOZsYV/), [FinZap](https://www.reclameaqui.com.br/empresa/finzap/lista-reclamacoes/)
- Supabase: [SMTP próprio](https://supabase.com/docs/guides/auth/auth-smtp), [limites de e-mail](https://supabase.com/docs/guides/auth/rate-limits), [pausa do projeto gratuito](https://supabase.com/docs/guides/platform/free-project-pausing)

Atualizado em: 16/12/2026
