# A Par: modelo da Família e do acerto

**Modelo 2, decidido em 19/12/2026.** Ele substitui o modelo 1, de 16/12, em que o gasto da casa era lançado na Família e o app gravava uma cópia ("reflexo") no espaço pessoal de quem pagou. Nada do modelo 2 foi implementado ainda. O que muda e o que continua do modelo 1 está no fim, em "Histórico".

## Por que mudou

No modelo 1, a Família era um espaço separado, como uma conta conjunta. Na prática, tudo nasce no espaço pessoal: o cartão, as faturas, a importação do extrato e o hábito de lançar. Quem lançava primeiro no pessoal acabava lançando o mesmo gasto de novo na Família (Sanmyr, 19/12/2026).

## O modelo em 5 ideias

1. **Todo gasto é lançado só no espaço pessoal.** É o único lugar onde os gastos existem.
2. **Cada pessoa escolhe quais categorias suas são da casa**, em Configurações › Família ("O que eu divido com a Família"). Todo gasto de uma categoria dividida aparece na Família, inclusive os lançados antes de a Família existir. Não há marcação gasto a gasto.
3. **Para cada categoria, a pessoa escolhe com quem divide.** Num casal, é a outra pessoa. Numa Família de 3 ou mais, pode ser só parte dela.
4. **A Família é uma janela.** Ela não guarda lançamentos e não recebe lançamentos. Mostra os gastos divididos de cada um, o total da casa, quem deve a quem, as faturas da casa, o orçamento e as metas da Família.
5. **Quem divide com você vê só o valor, a data, a categoria e quem pagou.** Numa compra no crédito, vê também o nome do cartão e a parcela, para montar a fatura da casa. Nunca vê a descrição, a conta, os saldos nem as categorias que você não divide.

## Exemplo

Você divide Moradia e Mercado com a Ana. A Ana divide Contas da casa com você. A divisão combinada é 60% você e 40% Ana. Em janeiro, a Família dos dois mostra:

| Data | Categoria | Valor | Quem pagou |
|---|---|---|---|
| 05/01 | Moradia | R$ 2.000 | você |
| 10/01 | Mercado | R$ 300 | você (Nubank) |
| 12/01 | Contas da casa | R$ 200 | Ana |
| | **Total** | **R$ 2.500** | |

| | Deveria pagar | Pagou | Saldo |
|---|---|---|---|
| Você (60%) | R$ 1.500 | R$ 2.300 | recebe R$ 800 |
| Ana (40%) | R$ 1.000 | R$ 200 | deve R$ 800 |

No Início da Família aparece a frase **"Ana deve R$ 800 a você"**. O seu gasto de Restaurante não aparece, porque essa categoria não é dividida. A Ana vê as três linhas acima, sem a descrição de nenhuma.

## A divisão, o saldo e o acerto (continuam do modelo 1)

- **Percentual combinado e arredondado** (por exemplo, 60/40). Qualquer membro propõe, os outros aceitam, e ele vale a partir de um mês. Mudar o percentual não reescreve os meses passados.
- **Categoria dividida com parte da Família:** os percentuais das pessoas escolhidas são reescalados para somar 100. Exemplo: divisão 40/40/20 (você, Ana, sua mãe) e Moradia dividida só com a Ana. Em Moradia, fica 50/50.
- **Mês que conta:** cada gasto usa a divisão do mês em que conta. A compra no crédito conta no mês em que a fatura vence, como no resto do app.
- **Gastos antigos:** aparecem na lista da Família, mas só entram no saldo os meses que têm divisão combinada. A tela diz "Os gastos antes de <mês> não entram no saldo", em vez de contar um por um.
- **Saldo acumulado**, numa frase só, com "Como chegamos nesse número" e "Registrar acerto". O acerto é só um registro (quem pagou, quem recebeu, valor e data), sem confirmação.
- **Saldo por par** (19/12): a conta é entre você e cada pessoa, porque cada um só recebe os gastos de que participa. A frase tem uma parte por pessoa com conta em aberto ("Ana deve R$ 176,00 a você."). Quem saiu entra pelo registro fixo, numa linha "Quem saiu da Família", e nos seus gastos só conta até o dia em que saiu. Gasto em que ninguém tem parte na divisão (quem entrou depois dela) não muda o saldo.

## O que cada um vê

- **O espaço pessoal continua só seu:** renda, contas, saldos, metas pessoais, descrições e as categorias que você não divide.
- **A Família mostra os gastos das categorias divididas** com valor, data, categoria e quem pagou. No crédito, mostra também o cartão e a parcela.
- **Numa Família de 3 ou mais,** quem não está na divisão de uma categoria não vê os gastos dela.
- **Renda:** o percentual ainda pode revelar a renda. Quem sabe quanto ganha e qual é o percentual descobre quanto o outro ganha. Por isso o percentual continua combinado e arredondado.
- **O convite muda o texto.** Hoje ele promete "As suas finanças pessoais continuam só suas". Passa a dizer que, do espaço pessoal, a Família vê só as categorias que você escolher dividir, inclusive os gastos antigos delas, sem a descrição.

## Regras

- **Só o dono mexe nos próprios gastos**, no espaço pessoal. Os outros só veem. Somem o "Pago com", os cadeados e as travas do modelo 1.
- **Parar de dividir uma categoria:**
  - os gastos dela até o mês anterior continuam na Família e no saldo;
  - os do mês atual em diante saem.
- **Voltar a dividir** mostra de novo todos os gastos dela, inclusive os do período em que ficou desligada.
- **Trocar a categoria de um gasto** de uma dividida para uma não dividida tira o gasto da Família e muda o saldo. É o dono quem decide o que é da casa.
- **Sair da Família ou apagar a conta:** o saldo do momento vira um registro fixo ("Quem saiu da Família"), e os gastos e aportes de quem saiu deixam de aparecer.

## Criar a Família e entrar nela

- **Ao criar a Família**, um passo "O que vocês dividem" sugere categorias da casa comuns: Moradia, Mercado e Contas da casa. Quem cria liga as que quiser. Se não tiver uma categoria com aquele nome, o app oferece criá-la no espaço pessoal.
- **Quem entra** vê os nomes das categorias que os outros já dividem. O app recomenda dividir categorias com os mesmos nomes e oferece criar as que faltam.
- **É uma recomendação, não uma regra.** Cada pessoa continua com as próprias categorias, e as que ela não divide nunca aparecem para os outros.
- **Por que os mesmos nomes:** o Orçamento da Família junta as categorias pelo nome.

## Telas

- **Configurações › Família:** "O que eu divido com a Família", com a lista das suas categorias de saída. Cada uma tem um botão de ligar e desligar e, numa Família de 3 ou mais, a escolha de com quem.
- **No espaço pessoal:**
  - em Transações, os gastos de categoria dividida ganham a marca "Dividido com a Família";
  - ao lançar um aporte, dá para escolher uma meta da Família como destino;
  - o sino fica só aqui.
- **Na Família** (sem "Nova transação" e sem sino):
  - **Início:** gastos da casa do mês, por categoria e por pessoa, e o saldo com o acerto.
  - **Transações:** lista sem descrição, com filtro por pessoa e por categoria.
  - **Carteira:**
    - mostra a fatura da casa de cada membro, por mês e por cartão: só as compras de categorias divididas, com as parcelas;
    - o resto da fatura e os saldos das contas continuam privados.
  - **Orçamento:**
    - um limite por nome de categoria;
    - o gasto do mês soma os gastos divididos de todos os membros cujas categorias têm aquele nome, sem diferenciar maiúsculas e acentos;
    - qualquer membro define os limites.
  - **Metas:**
    - metas comuns (por exemplo, uma viagem), criadas, editadas e excluídas por qualquer membro;
    - cada membro alimenta a meta com aportes lançados no próprio espaço pessoal;
    - o progresso é a soma dos aportes menos os resgates ligados à meta, sem o rendimento;
    - todos veem quanto cada um já colocou;
    - excluir a meta não apaga os aportes: eles continuam como lançamentos pessoais;
    - sem reserva de emergência na Família (19/12): o alvo dela depende de gastos e renda que a casa não tem. Só metas de valor fixo;
    - no Orçamento da casa, o orçado da meta é o quanto falta por mês até o prazo, e o realizado são os aportes do mês. O resgate não desconta, como no pessoal.
  - **Configurações.**
- **Sino:** fica só no espaço pessoal. Os avisos da Família chegam no sino pessoal de cada membro:
  - proposta de divisão;
  - alguém começou ou parou de dividir uma categoria com você.

  Os avisos de "excluiu ou editou o que é seu" deixam de existir na Família, porque ninguém mexe no gasto do outro.

## O banco, em duas partes

Cada parte roda primeiro numa cópia do banco (PGlite), com testes e controles negativos; depois no projeto de testes; e só então no real.

### Parte 1: `supabase/familia-janela.sql` (escrita e testada em 19/12/2026)

Só acrescenta. O app de hoje continua funcionando igual, e nenhum dado muda. Por isso pode rodar já, antes das telas novas.

- **`data_que_conta`:** a regra do app para o dia em que uma compra conta (no crédito, o vencimento da fatura), também no banco. No teste, deu igual à do app em 3.150 datas.
- **Tabela `compartilhamentos`:**
  - campos: família, dono, categoria do espaço pessoal do dono, com quem, e "até" (o último mês dividido, vazio enquanto vale);
  - só o dono vê, liga, desliga e apaga os dele;
  - ao desligar, o banco grava sempre o mês anterior ao de hoje (Brasília);
  - o "até" vale pela data da compra.
  - Não dá para dividir:
    - categoria de outra pessoa ou da Família;
    - categoria de entrada;
    - categoria privada;
    - com quem não é da Família.
- **Aporte para meta da Família:** coluna `meta_familia_id` no aporte ou resgate do espaço pessoal. Só aponta para uma meta de uma Família da qual a pessoa participa, e não junto com uma meta pessoal. Apagar a meta não apaga o aporte.
- **A janela:** as funções `familia_gastos` e `familia_aportes`.
  - Conferem que quem chama é da Família e passou pela verificação em duas etapas.
  - Cada linha tem quem pagou, a categoria, o valor, a data e o dia em que conta. No crédito, tem também o cartão e a parcela.
  - Cada linha traz as pessoas que dividem o gasto (`participantes`), para o app reescalar a divisão.
  - Ficam de fora a descrição, a conta, a forma de pagamento, a aplicação e o que está na lixeira.
- **Quem sai da Família ou apaga a conta:**
  - a tabela `familia_saidas` guarda o total dos gastos divididos dessa pessoa até o dia da saída, por mês e por grupo de pessoas, sem nenhum gasto um por um;
  - os compartilhamentos dela são apagados, e os aportes dela deixam as metas da Família, porque o dinheiro está nas aplicações dela;
  - nos compartilhamentos dos outros, ela continua na lista "com quem". Assim, os meses em que dividiu continuam no saldo;
  - o app conta essa pessoa só nos gastos com data até o dia da saída;
  - se ela voltar, os gastos dela até a saída não aparecem de novo, porque já estão no registro fixo.
- **Aviso no sino:** quando alguém liga, desliga ou muda com quem divide uma categoria, cada pessoa afetada recebe "começou" ou "parou". O banco não avisa nada quando a mudança vem de uma saída da Família.

### Parte 2: `supabase/familia-janela-migracao.sql` (escrita e testada em 20/12)

Roda junto com a publicação das telas novas, logo depois delas, porque muda o que o app antigo usa. Testada numa cópia do banco (PGlite) em 61 casos, rodando duas vezes seguidas, com 7 controles negativos.

- **Bloqueia lançamentos novos na Família:** lançamentos, contas, cartões, compras parceladas, aplicações e categorias de entrada. Quem tentar recebe uma mensagem dizendo para lançar no espaço pessoal.
- **Migração:**
  - cada gasto pago com dinheiro próprio já tem a cópia no espaço pessoal, sem categoria. Se quem pagou ainda está na Família, a cópia recebe uma categoria pessoal com o mesmo nome da categoria que tinha na Família. O nome é comparado sem acento, sem diferença de maiúsculas e sem espaços a mais;
  - se a pessoa não tem uma categoria de saída com esse nome, o banco cria uma. Se o nome já é de uma categoria privada ou de entrada, a nova se chama "Nome (Família)";
  - essa categoria passa a ser dividida com as outras pessoas que estão na Família hoje, se ainda não for. Se quem pagou já saiu, a cópia fica como está. Uma divisão que a pessoa já fez não é mexida. A cópia que está na Lixeira ganha a categoria, mas não liga a divisão;
  - todos os lançamentos da Família são apagados, com as contas, os cartões, as compras parceladas, as faturas pagas, as aplicações e as categorias de entrada da Família;
  - os avisos de exclusão e de edição dentro da Família são apagados;
  - o backup semanal guarda o estado anterior. Rodar o backup na hora, antes da migração.
- **Saem:**
  - `lancar_gasto_da_casa`, os gatilhos do gasto da casa e do aviso de edição, as colunas `pago_por` e `reflexo_de` e as regras delas;
  - a categoria "Contribuições" e a carteira em Famílias novas (`criar_familia` passa a criar só as categorias de saída);
  - na Lixeira, as partes do gasto da casa.
- **Volta:** a regra de antes, de que todo lançamento tem uma conta, ou um cartão no crédito.
- **Continuam:**
  - `metas` e as categorias de saída da Família, estas só como linhas do orçamento (nome e `valor_orcado`);
  - `divisoes`, `divisao_aceites` e `acertos`.
- **Pode rodar de novo:** a segunda vez não muda nada. Se der qualquer erro, nada muda.

## Decisões (19/12/2026)

1. **Só por categoria.** Não há marcação gasto a gasto.
2. **Com quem:** por categoria, pode ser só parte da Família.
3. **Sem descrição:** quem divide com você não vê a descrição dos gastos.
4. **Janela pura:** a Família não recebe lançamentos. A conta conjunta (configurar a Família como conta conjunta) fica para depois.
5. **Percentual com parte da Família:** a divisão combinada é reescalada entre as pessoas escolhidas.
6. **Quem sai ou apaga a conta:** o saldo do momento vira um registro fixo, e os gastos dessa pessoa somem da Família.
7. **Sino:** só no espaço pessoal. Os avisos da Família chegam lá.
8. **Telas da Família:** Início, Transações, Carteira (fatura da casa de cada membro), Orçamento, Metas e Configurações.
9. **Carteira da Família:** só a parte da casa de cada fatura, com o nome do cartão.
10. **Orçamento da Família:** pelo nome da categoria, com a recomendação de nomes iguais ao criar a Família e ao entrar nela.
11. **Metas da Família:** cada membro aporta do próprio espaço. O progresso conta só os aportes, sem rendimento.
12. **Gastos antigos:** ligar uma categoria mostra também os gastos que já existiam no pessoal.
13. **Migração:** as cópias pessoais ficam e ganham categoria. Os gastos sem cópia são apagados direto.

Detalhes decididos por mim ao escrever, que podem mudar:
- voltar a dividir mostra de novo o período em que a categoria ficou desligada;
- qualquer membro cria, edita e exclui as metas e define os limites do orçamento;
- o resgate ligado a uma meta da Família desconta do progresso.

## Ordem sugerida

1. Banco, parte 1 (`familia-janela.sql`): escrita e testada no PGlite em 19/12 (93 casos, 9 controles negativos). Rodada no projeto de testes e no real em 19/12.
2. Telas, em partes que dá para testar separadas:
   - Configurações › Família, com a escolha das categorias e a recomendação de nomes;
   - Início e Transações como janela, mais a marca no espaço pessoal;
   - Carteira;
   - Orçamento;
   - Metas.
3. Sino só no pessoal, com os avisos novos.
4. Banco, parte 2 (migração e limpeza das peças do modelo 1): escrita e testada em 20/12. Roda no projeto de testes antes, e no real só na publicação, logo depois das telas novas.

**Publicação:** a parte da Família espera o modelo 2. O resto (lixeira, sino, faturas por mês, segurança e testes automáticos) pode ir para a `main` junto com o item 1 (e-mails).

## Histórico: modelo 1 (16 a 18/12/2026)

O que foi feito e testado no modelo 1, e o que acontece com cada parte:

| Parte | No modelo 2 |
|---|---|
| Divisão combinada, com proposta e aceite (`divisoes`, `divisao_aceites`) | continua |
| Saldo acumulado e acerto simples (`acertos`) | continua |
| Aviso de proposta de divisão | continua, no sino pessoal |
| Saldo mostrado antes de "Sair da Família" | continua |
| A Família só com gastos, sem entradas (18/12) | continua: a janela só mostra gastos |
| Lançar na Família com "Pago com" e o reflexo no pessoal | sai |
| Cadeados: só quem pagou muda valor, data e forma | sai: só o dono mexe, e no pessoal |
| Categorias da Família | ficam só como linhas do orçamento |
| Lixeira e avisos de edição dentro da Família | saem |
| "Dinheiro da Família" e "Lançado por" | saem: "quem pagou" é sempre o dono |

Regras do modelo 1 que continuam valendo:
- qual divisão vale num mês: entre as combinadas que começam até esse mês, a combinada por último;
- proposta que deixa de valer: se o mês de início passar ou se alguém entrar ou sair antes de todos aceitarem;
- "este mês" é o mês de Brasília, porque o banco roda em UTC;
- quem registra o acerto é uma das duas pessoas dele, e um acerto errado é apagado e registrado de novo.
