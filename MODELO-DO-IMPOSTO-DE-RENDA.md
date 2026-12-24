# A Par: resumo para o Imposto de Renda

**Proposta de 24/12/2026, ainda não implementada.** Um resumo do ano, montado com o que já está no A Par, para ajudar a preencher a declaração. A ideia é ter a primeira versão em fevereiro de 2027, antes da entrega da declaração de 2027 (ano de 2026), que costuma ser de março a maio.

## A ideia em 4 frases

1. **O A Par organiza, não declara.** Ele junta os números que dão trabalho de achar e diz de onde vieram. Quem preenche é a pessoa, no programa ou no site da Receita.
2. **Ele não calcula imposto nem diz o que dá para deduzir.** Essas regras mudam todo ano, e um erro custa caro. Por isso o resumo não usa nenhum valor da lei (limites, alíquotas, faixas): esses ficam com o programa da Receita.
3. **Cada parte diz qual é a fonte oficial.** O informe de rendimentos do banco, da corretora e do empregador vale mais que o A Par. O resumo serve para conferir e para não esquecer nada.
4. **Só o espaço pessoal.** A Família não entra: ela é uma janela, e a declaração é de cada pessoa.

## As 4 partes

### 1. Contas em 31/12 (ficha Bens e direitos)

- **O quê:** o saldo de cada conta no fim do dia 31/12 do ano escolhido.
- **De onde vem:** a mesma conta da Carteira (`saldosDasCarteiras`, em `src/utils/carteira.js`): o saldo inicial mais os lançamentos com data até 31/12, sem as compras no crédito, que só mexem na conta quando a fatura é paga.
- **Quais contas:** conta corrente, investimento e fundo de reserva. O dinheiro em espécie aparece numa linha à parte, porque tem regra própria na declaração. Benefício (VA/VR) fica de fora, com uma linha dizendo por quê: é um crédito do empregador, não uma conta da pessoa.
- **Aviso na tela:** "O saldo do A Par é o que foi lançado. O valor que vai na declaração é o do informe do banco. Se for diferente, falta algum lançamento ou o saldo inicial está errado."
- **O ano anterior:** a ficha pede também a situação em 31/12 do ano anterior. Ela vem da declaração do ano passado, que o programa da Receita já copia. O A Par não mostra essa coluna: o saldo inicial de uma conta não tem data, e a conta pode ter sido cadastrada depois daquele dia.

### 2. Investimentos em 31/12 (ficha Bens e direitos)

Para cada aplicação, a posição no fim do dia 31/12 (`posicao(aplicacao, movimentos, atualizacoes, ate)`, em `src/utils/investimentos.js`).

- **Renda fixa e fundos:**
  - o último saldo informado até 31/12, com a data dessa atualização, e o que foi aportado menos o que foi resgatado;
  - aviso: "Vale o saldo do informe do banco ou da corretora em 31/12."
- **Ações, BDRs, ETFs, FIIs e cripto:**
  - a quantidade e o custo total pelo preço médio, que é o valor que vai na declaração (não o valor de mercado);
  - aviso: "O custo é a soma das compras como foram lançadas. Se as taxas da corretora não entraram no valor da compra, o custo da nota de corretagem pode ser um pouco maior."
- **Aplicações encerradas no ano:** aparecem com quantidade e valor zero. Se ela estava na declaração do ano passado, continua na ficha com zero em 31/12.

É a parte em que o A Par mais ajuda: o preço médio é o que mais confunde quem declara, e o app já faz essa conta.

### 3. Proventos recebidos no ano

- **O quê:** o total recebido no ano por aplicação, separado pelo nome da classe: rendimentos de FII, e dividendos e JCP de ações.
- **Aviso na tela:** "O A Par guarda dividendos e JCP juntos, mas a declaração os separa em fichas diferentes. Use o informe da corretora para separar."

### 4. Gastos para conferir as deduções

- **O quê:** a pessoa escolhe na tela quais categorias de saída quer listar (por exemplo, Saúde e Educação). Para cada uma aparecem o total do ano e a lista dos lançamentos (data, descrição e valor), para achar os recibos.
- **Por que a pessoa escolhe:** o A Par não sabe o que cada categoria guarda. Uma categoria "Saúde" pode ter remédio de farmácia, que não costuma ser dedutível, e um curso de inglês não costuma entrar como educação.
- **Aviso na tela:** "Nem todo gasto destas categorias é dedutível, e a dedução só vale na declaração completa. A Receita pede recibo ou nota com CPF ou CNPJ de quem recebeu, que o A Par não guarda. Confira as regras do ano no site da Receita."
- **A escolha não é guardada:** fica só na tela, como as rendas do "Calcular pela renda".

## No fim: o que juntar

Uma lista fixa, sem nenhum dado:

- os informes de rendimentos do empregador, dos bancos e das corretoras;
- os recibos e as notas dos gastos da parte 4;
- as notas de corretagem, se houve vendas no ano;
- a declaração do ano passado;
- a declaração pré-preenchida, no site da Receita (entrar com a conta gov.br prata ou ouro).

## O que fica de fora

- **Calcular imposto:** o ganho na venda de ações, a guia mensal (DARF) e o ganho de capital. Têm regra demais, e um erro custa caro. Fica como ideia anotada.
- **Vendas do ano:** a lista das vendas, com o ganho pelo preço médio, pode entrar numa segunda versão, sem dizer se há imposto.
- **Salário e outras entradas:** o A Par registra o salário líquido, sem o imposto retido na fonte. O informe do empregador é a fonte. Uma lista das entradas do ano por categoria, para lembrar de rendas como aluguel recebido e trabalho por conta própria, pode entrar numa segunda versão.
- **Dependentes, pensão, previdência privada, doações e bens como carro e imóvel:** o A Par não guarda esses dados.

## Tela e arquivo

- **Onde fica:** uma opção nova na janela Exportar de Transações, "Resumo para o Imposto de Renda", que abre uma janela com a escolha do ano (o ano passado já vem escolhido) e as 4 partes, uma embaixo da outra, cada uma com o seu aviso.
- **Botão "Baixar o resumo (CSV)":** o mesmo jeito de baixar do Exportar, com uma coluna para a parte. O arquivo é montado no navegador.
- **Ocultar valores:** a janela respeita o olho; o arquivo baixado não, como os outros arquivos do Exportar.
- **A tela segue a direção da gravura:** a janela no papel, sem gráficos. Antes do código, uma prévia em imagem para aprovar.

## Regras do projeto que valem aqui

- **Custo zero.** Nenhum serviço novo.
- **Nada muda no banco:** sem tabela, coluna ou função nova, e sem `.sql`.
- **Dados só na memória:** as leituras passam pelo `src/services/cache.js` (lançamentos do ano, contas, aplicações, movimentos e atualizações). Nada vai para `localStorage` nem para `sessionStorage`.
- **CSP:** nada de script de fora nem de biblioteca nova; o CSV é montado como os de hoje (`src/utils/exportacao.js`).
- **Valores em reais** só pelo `useMoeda`.
- **Testes:** as contas ficam em `src/utils/impostoDeRenda.js`, sem acesso ao banco, com testes em `src/utils/testes/impostoDeRenda.test.js`: saldo em 31/12 com lançamentos de janeiro do ano seguinte (não entram), compra no crédito (não entra até a fatura ser paga), preço médio com venda parcial, aplicação encerrada no ano e provento por classe.

## Ordem sugerida

1. Prévia em imagem da janela, para aprovar.
2. Partes 1 e 2 (contas e investimentos), que sozinhas já valem a pena, com o CSV.
3. Partes 3 e 4 (proventos e gastos para conferir).
4. Testar com os dados reais de 2026 antes de março de 2027, conferindo com os informes.

Atualizado em: 24/12/2026
