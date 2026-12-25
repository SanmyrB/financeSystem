# A Par: resumo para o Imposto de Renda

**Proposta de 24/12/2026, implementada em 25/12/2026** (branch `imposto-de-renda`, depois das prévias 10 e 11 aprovadas, em `TS\Referência\Proposta resumo do Imposto de Renda 2026-12-24`). Um resumo do ano, montado com o que já está no A Par, para ajudar a preencher a declaração. A ideia é ter a primeira versão em fevereiro de 2027, antes da entrega da declaração de 2027 (ano de 2026), que costuma ser de março a maio.

**Revista em 25/12/2026**, depois de conferida com três vídeos de passo a passo da declaração de 2026 (no programa do computador, no site e no app de celular) e com o código. Entraram: as compras parceladas e o novo nome da parte 4, os avisos de BDR, de renda fixa, de previdência e de dinheiro contado duas vezes, o texto da Discriminação e mais itens na lista do que juntar.

## A ideia em 4 frases

1. **O A Par organiza, não declara.** Ele junta os números que dão trabalho de achar e diz de onde vieram. Quem preenche é a pessoa, no programa ou no site da Receita.
2. **Ele não calcula imposto nem diz o que dá para deduzir.** Essas regras mudam todo ano, e um erro custa caro. Por isso o resumo não usa nenhum valor da lei (limites, alíquotas, faixas) nem a tabela de grupos e códigos da ficha Bens e direitos: esses ficam com o programa da Receita.
3. **Cada parte diz qual é a fonte oficial.** O informe de rendimentos do banco, da corretora e do empregador vale mais que o A Par. O resumo serve para conferir e para não esquecer nada.
4. **Só o espaço pessoal.** A Família não entra: ela é uma janela, e a declaração é de cada pessoa. O Exportar só existe em Transações do espaço pessoal (na Família a página é outra), então o resumo nunca abre com a Família em uso.

## As 4 partes

### 1. Contas em 31/12 (ficha Bens e direitos)

- **O quê:** o saldo de cada conta no fim do dia 31/12 do ano escolhido.
- **De onde vem:** a mesma conta da Carteira (`saldosDasCarteiras`, em `src/utils/carteira.js`): o saldo inicial mais os lançamentos com data até 31/12, sem as compras no crédito, que só mexem na conta quando a fatura é paga.
- **Quais contas:** conta corrente, investimento e fundo de reserva. O dinheiro em espécie aparece numa linha à parte, porque tem regra própria na declaração. Benefício (VA/VR) fica de fora, com uma linha dizendo por quê: é um crédito do empregador, não uma conta da pessoa.
- **Aviso na tela:** "O saldo do A Par é o que foi lançado. O valor que vai na declaração é o do informe do banco. Se for diferente, falta algum lançamento ou o saldo inicial está errado."
- **Aviso para as contas de investimento e de fundo de reserva:** "Se esta conta guarda o mesmo dinheiro de uma aplicação da parte 2 (por exemplo, a conta Fundo de reserva e o CDB da reserva), declare uma vez só." A parte 1 lista as contas e a parte 2 as aplicações, e quem cadastrou as duas veria o mesmo dinheiro duas vezes.
- **O ano anterior:** a ficha pede também a situação em 31/12 do ano anterior. Ela vem da declaração do ano passado, que o programa da Receita já copia. O A Par não mostra essa coluna: o saldo inicial de uma conta não tem data, e a conta pode ter sido cadastrada depois daquele dia.

### 2. Investimentos em 31/12 (ficha Bens e direitos)

Para cada aplicação, a posição no fim do dia 31/12 (`posicao(aplicacao, movimentos, atualizacoes, ate)`, em `src/utils/investimentos.js`).

- **Renda fixa e fundos:**
  - o último saldo informado até 31/12, com a data dessa atualização, e o que foi aportado menos o que foi resgatado;
  - aviso: "Vale o saldo do informe do banco ou da corretora em 31/12. O rendimento do ano não aparece aqui: o de CDB e Tesouro vai numa ficha, o de poupança, LCI e LCA vai em outra, e o valor vem do informe.";
  - aviso: "Se alguma aplicação for previdência (PGBL ou VGBL), ela tem regra própria: confira no informe da seguradora." Quem cadastrou a previdência como Fundo veria o PGBL em Bens e direitos, e ele não vai nessa ficha.
- **Ações, BDRs, ETFs, FIIs e cripto:**
  - a quantidade e o custo total pelo preço médio, que é o valor que vai na declaração (não o valor de mercado);
  - aviso: "O custo é a soma das compras como foram lançadas. Se as taxas da corretora não entraram no valor da compra, o custo da nota de corretagem pode ser um pouco maior.";
  - aviso: "O A Par guarda ações e BDRs na mesma classe, mas a declaração os põe em grupos diferentes de Bens e direitos. Confira no informe da corretora."
- **Aplicações encerradas no ano:** aparecem com quantidade e valor zero. Se ela estava na declaração do ano passado, continua na ficha com zero em 31/12.
- **Texto da Discriminação:** cada linha traz o texto que a pessoa digita no campo Discriminação da ficha, montado com o que a aplicação já guarda (nome, código, instituição, rentabilidade e vencimento, já lidos em `src/services/investimentos.js`) e, para quem tem cotas, a quantidade. Exemplos: "100 ações PETR4 (Petrobras), XP", "3 BDRs AAPL34 (Apple)" e "CDB, 110% do CDI, vence em 15/03/2028, Santander"; a encerrada no ano vira "VALE3 (Vale), tudo vendido em 2026, XP". O que não foi preenchido fica de fora do texto. As partes vão separadas por vírgula, que o campo da Receita aceita. O BDR é reconhecido pelo código (termina de 31 a 39, como AAPL34). O CSV leva o mesmo texto numa coluna "Discriminação".

É a parte em que o A Par mais ajuda: o preço médio é o que mais confunde quem declara, e o app já faz essa conta.

### 3. Proventos recebidos no ano

- **O quê:** o total recebido no ano por aplicação, separado pelo nome da classe: rendimentos de FII, e dividendos e JCP de ações.
- **Aviso na tela:** "O A Par guarda dividendos e JCP juntos, mas a declaração os separa em fichas diferentes. Use o informe da corretora para separar. Se a aplicação for um BDR, o provento dele não segue a regra do dividendo de ação."
- **Cada linha leva o código e a instituição da aplicação,** para achar a fonte pagadora no informe. O CNPJ, que a ficha pede, vem do informe: o A Par não guarda.

### 4. Pagamentos do ano (ficha Pagamentos efetuados)

- **O quê:** a pessoa escolhe na tela quais categorias de saída quer listar (por exemplo, Saúde, Educação e Moradia). Para cada uma aparecem o total do ano e a lista dos lançamentos (data, descrição e valor), para achar os recibos.
- **Por que não se chama "deduções":** a ficha Pagamentos efetuados é preenchida nos dois modelos, completo e simplificado, e leva também pagamentos que não deduzem nada, como o aluguel. Um nome com "deduções" levaria quem usa o simplificado a pular a ficha.
- **Por que a pessoa escolhe:** o A Par não sabe o que cada categoria guarda. Uma categoria "Saúde" pode ter remédio de farmácia, que não costuma ser dedutível, e um curso de inglês não costuma entrar como educação.
- **Compras parceladas no cartão:** no A Par, cada parcela é um lançamento com a própria data (`parcelasDaCompra`, em `src/utils/cartao.js`), mas o recibo costuma ser do valor total, na data da compra. Por isso a compra parcelada aparece uma vez só, com a data da compra, o valor total e o número de parcelas ("em 10x").
  - **Exemplo:** um dentista de R$ 3.000 em 10x, pago em outubro. No A Par, só 3 parcelas caem no ano, mas o recibo é de R$ 3.000. O resumo mostra a compra de R$ 3.000 em outubro, "em 10x".
  - **Que compras entram:** as que têm a 1ª parcela (a data da compra) no ano escolhido. O total é o valor da compra guardado em `compras_parceladas` (`valor_total`), que já soma todas as parcelas, inclusive as do ano seguinte. As parcelas de uma compra do ano anterior não entram.
- **A data que vale é a da compra,** não o vencimento da fatura, que é como Transações conta a compra no crédito (`dataQueConta`, em `src/utils/competencia.js`).
- **Aviso na tela:** "Esta ficha é preenchida nos dois modelos, completo e simplificado, e inclui pagamentos que não deduzem, como o aluguel. Nem todo gasto destas categorias é dedutível, e a dedução só vale na declaração completa. A Receita pede recibo ou nota com o CPF ou CNPJ de quem recebeu, que o A Par não guarda. Confira no recibo a data e o valor, e as regras do ano no site da Receita."
- **Aviso das datas:** "Aqui a compra no cartão conta pela data da compra, como no recibo. Em Transações ela conta no mês em que a fatura vence, então os totais de dezembro e janeiro podem ser diferentes."
- **Para começar:** as categorias com "saúde" ou "educação" no nome já vêm marcadas. As marcadas aparecem primeiro, depois as de maior total; seis ficam à mostra e o resto em "Mais N categorias".
- **A escolha não é guardada:** fica só na tela, como as rendas do "Calcular pela renda".

## No fim: o que juntar

Uma lista fixa, sem nenhum dado:

- os informes de rendimentos do empregador, dos bancos e das corretoras;
- o informe do plano de saúde;
- os recibos e as notas dos pagamentos da parte 4;
- as notas de corretagem, se houve vendas no ano;
- a declaração do ano passado e o número do recibo dela (12 dígitos), que a ficha de identificação pede logo no começo;
- os documentos do carro e do imóvel, se tiver (documento do veículo, carnê do IPTU);
- os contratos de empréstimo e de financiamento, se tiver;
- o carnê-leão, se recebeu de pessoa física (aluguel, serviço prestado);
- a declaração pré-preenchida, no site da Receita (entrar com a conta gov.br prata ou ouro).

## O que fica de fora

- **Calcular imposto:** o ganho na venda de ações, a guia mensal (DARF) e o ganho de capital. Têm regra demais, e um erro custa caro. Fica como ideia anotada.
- **Vendas do ano:** a lista das vendas, com o ganho pelo preço médio, pode entrar numa segunda versão, sem dizer se há imposto.
- **Salário e outras entradas:** o A Par registra o salário líquido, sem o imposto retido na fonte. O informe do empregador é a fonte. Uma lista das entradas do ano por categoria, para lembrar de rendas como aluguel recebido e trabalho por conta própria, pode entrar numa segunda versão.
- **Dependentes, pensão, previdência privada, doações e bens como carro e imóvel:** o A Par não guarda esses dados. A previdência não tem um tipo próprio no app; se a pessoa a cadastrou como Fundo, vale o aviso da parte 2.
- **Dívidas e financiamentos (ficha Dívidas e ônus reais):** o A Par só conhece as compras no cartão. Empréstimo e financiamento vêm do contrato e do informe do banco.

## Tela e arquivo

- **Onde fica:** uma opção nova na janela Exportar de Transações, "Resumo para o Imposto de Renda", que abre uma janela com a escolha do ano (o ano passado já vem escolhido; a lista vai do primeiro ano com lançamentos até o atual, que conta até hoje) e as 4 partes, uma embaixo da outra, cada uma com o seu aviso.
- **Botão "Baixar o resumo (CSV)":** o mesmo jeito de baixar do Exportar, com uma coluna para a parte e outra para a Discriminação (parte 2). O arquivo é montado no navegador.
- **Ocultar valores:** a janela respeita o olho; o arquivo baixado não, como os outros arquivos do Exportar.
- **A tela segue a direção da gravura:** a janela no papel, sem gráficos. Antes do código, uma prévia em imagem para aprovar.

## Regras do projeto que valem aqui

- **Custo zero.** Nenhum serviço novo.
- **Nada muda no banco:** sem tabela, coluna ou função nova, e sem `.sql`.
- **Dados só na memória:** as leituras passam pelo `src/services/cache.js` (as saídas do ano, com o valor total da compra parcelada, todas as contas, inclusive as desativadas, e as mesmas leituras da Carteira e de Metas e investimentos), em `src/services/impostoDeRenda.js`. Nada vai para `localStorage` nem para `sessionStorage`.
- **CSP:** nada de script de fora nem de biblioteca nova; o CSV é montado como os de hoje (`src/utils/exportacao.js`).
- **Valores em reais** só pelo `useMoeda`.
- **Testes:** as contas ficam em `src/utils/impostoDeRenda.js`, sem acesso ao banco, com testes em `src/utils/testes/impostoDeRenda.test.js`: saldo em 31/12 com lançamentos de janeiro do ano seguinte (não entram), compra no crédito (não entra até a fatura ser paga), preço médio com venda parcial, aplicação encerrada no ano, provento por classe, texto da Discriminação (com e sem código, instituição e vencimento) e compra parcelada na parte 4 (aparece uma vez, pela data da compra, com o total de todas as parcelas, inclusive as do ano seguinte; a compra do ano anterior não entra; a compra no cartão em dezembro, com fatura em janeiro, entra no ano da compra).

## Ordem sugerida

1. Prévia em imagem da janela, para aprovar.
2. Partes 1 e 2 (contas e investimentos), que sozinhas já valem a pena, com o CSV.
3. Partes 3 e 4 (proventos e pagamentos do ano).
4. Testar com os dados reais de 2026 antes de março de 2027, conferindo com os informes.

Atualizado em: 25/12/2026
