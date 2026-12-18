// Passos do tutorial de cada página (ver components/TutorialDaPagina.jsx).
// Cada tour abre sozinho na primeira visita à página e pelo menu, em
// "Ver tutorial".
//
// alvo: valores de data-tour="..." em ordem de preferência; vale o primeiro
//   que estiver visível (no celular o menu lateral fica escondido, as abas
//   ficam na barra de baixo e o botão principal da página vira o "+"
//   redondo do canto). Sem alvo: balão no centro da tela.
// A chave "dashboard" é o nome antigo do Início: fica assim porque a marca
//   de "tutorial já visto" de cada pessoa usa esse nome (services/tutorial.js).
// lado: onde o balão prefere ficar (o padrão é embaixo do elemento)
// se: o passo só entra quando a página liga essa condição (ex.: as faturas
//   só existem para quem tem cartão)

export const TUTORIAIS = {
  dashboard: [
    {
      id: "inicio",
      titulo: "Boas-vindas ao A Par!",
      texto:
        "Vamos mostrar onde fica cada coisa. Leva menos de um minuto, e dá para pular quando quiser.",
    },
    {
      id: "menu",
      alvo: ["menu", "menu-celular"],
      lado: "direita",
      titulo: "As abas do app",
      texto: "Por aqui você chega a todas elas (no celular, algumas ficam em “Mais”):",
      lista: [
        ["Transações", "os lançamentos do mês, com busca e filtros"],
        ["Carteira", "cartões, faturas e o saldo de cada conta"],
        ["Orçamento", "quanto você planeja gastar em cada categoria"],
        ["Metas e investimentos", "juntar dinheiro com um objetivo e acompanhar as aplicações"],
        ["Configurações", "a Família, para dividir as finanças da casa"],
      ],
    },
    {
      id: "mes",
      alvo: ["mes"],
      titulo: "Um mês de cada vez",
      texto:
        "As telas mostram sempre um mês. Use as setas para ver os meses anteriores.",
    },
    {
      id: "acao",
      alvo: ["acao"],
      titulo: "Registre entradas e saídas",
      texto:
        "É por aqui que você lança o que entra e o que sai. O saldo, o orçamento e os gráficos se atualizam a partir desses lançamentos.",
    },
    {
      id: "resumo",
      alvo: ["resumo"],
      titulo: "O resumo do mês",
      texto:
        "A frase do alto diz quanto sobrou no mês. No mês atual, a linha de baixo mostra como ele deve fechar, depois dos gastos fixos que ainda faltam. Embaixo, o que entrou, o que saiu e o que está nas contas.",
    },
    {
      id: "ocultar",
      alvo: ["ocultar"],
      titulo: "Esconda os valores",
      texto:
        "Vai abrir o app perto de outras pessoas? Toque no olho para esconder os valores. Vale para todas as telas, até você tocar de novo.",
    },
    {
      id: "graficos",
      alvo: ["graficos"],
      titulo: "Para onde vai o dinheiro",
      texto:
        "Os gráficos mostram o caminho da renda até a sobra e comparam o gasto de cada categoria com o orçado. Mais abaixo, o ritmo de gastos compara este mês com os anteriores.",
    },
    {
      id: "ninho",
      alvo: ["ninho"],
      se: "jogo",
      titulo: "O ninho do Renato",
      texto:
        "Cada dia em que você abre o Início vira uma bolinha de barro no ninho do Renato, o joão-de-barro. Abrindo em 3 dias diferentes da semana, ela entra na sequência. Conta só o olhar, nunca quanto você gastou. Se preferir sem o ninho, desligue em Configurações.",
    },
    {
      id: "revisao",
      alvo: ["revisao"],
      titulo: "A revisão da semana",
      texto:
        "Todo domingo, às 15h, fica pronta a revisão da semana que passou: quanto entrou, quanto saiu e a categoria que mais se afastou da média das semanas anteriores.",
    },
    {
      id: "conta",
      alvo: ["conta"],
      titulo: "Sua conta",
      texto:
        "No círculo com a sua inicial ficam o seu perfil, a Família e a escolha entre o tema claro e o escuro.",
    },
    {
      id: "fim",
      titulo: "Tudo pronto!",
      texto:
        "Cada aba tem um tutorial rápido, que aparece na primeira vez que você a abrir. Para rever o da tela em que você está, abra o menu (no celular, em “Mais”) e escolha “Ver tutorial”.",
    },
  ],

  transacoes: [
    {
      id: "inicio",
      titulo: "Transações",
      texto:
        "Aqui ficam todos os lançamentos do mês escolhido. Veja o que dá para fazer nesta tela.",
    },
    {
      id: "totais",
      alvo: ["totais"],
      titulo: "Os totais do mês",
      texto:
        "Entradas, saídas e a sobra do mês. Com filtros ligados, os totais mostram só o que foi filtrado.",
    },
    {
      id: "busca",
      alvo: ["busca"],
      titulo: "Busque e exporte",
      texto:
        "Procure pela descrição, pela categoria ou pela conta. O botão Exportar, ao lado, baixa esta tabela, todos os seus lançamentos ou uma cópia de todos os seus dados.",
    },
    {
      id: "filtros",
      alvo: ["filtros"],
      titulo: "Filtre a lista",
      texto:
        "Mostre só as entradas ou só as saídas, ou os lançamentos de uma categoria, de uma conta ou de uma forma de pagamento.",
    },
    {
      id: "lista",
      alvo: ["lista"],
      titulo: "Edite os lançamentos",
      texto:
        "Clique numa linha para abrir e editar o lançamento. Marque várias para mudar a categoria ou excluir todas de uma vez.",
    },
  ],

  carteira: [
    {
      id: "inicio",
      titulo: "Carteira",
      texto:
        "Aqui ficam os cartões de crédito e as carteiras: conta-corrente, VA, VR, VT ou outra que você cadastrar.",
    },
    {
      id: "acao",
      alvo: ["acao"],
      titulo: "Cadastre seus cartões",
      texto:
        "Informe o limite e os dias de fechamento e de vencimento. Com isso, o app monta as faturas a partir dos lançamentos.",
    },
    {
      id: "cartoes",
      alvo: ["cartoes"],
      titulo: "Seus cartões",
      texto:
        "Para cada cartão: o limite disponível, o valor da próxima fatura e as parcelas que já estão nas faturas seguintes.",
    },
    {
      id: "carteiras",
      alvo: ["carteiras"],
      titulo: "Suas carteiras",
      texto:
        "O saldo de cada carteira e o total disponível. Use “Nova carteira” para cadastrar outra conta ou benefício, e o lápis para editar.",
    },
    {
      id: "faturas",
      se: "temCartao",
      alvo: ["faturas"],
      titulo: "Próximas faturas",
      texto:
        "Cada linha é um mês, com o total das faturas que vencem nele. Clique no mês para ver a fatura de cada cartão, com os lançamentos e as parcelas, e registrar o pagamento, escolhendo de qual carteira sai o dinheiro.",
    },
  ],

  orcamento: [
    {
      id: "inicio",
      titulo: "Orçamento",
      texto:
        "Planeje quanto vai entrar, sair e ser investido no mês, e acompanhe se os gastos estão dentro do planejado.",
    },
    {
      id: "indicadores",
      alvo: ["indicadores"],
      titulo: "Orçado e realizado",
      texto:
        "Para cada total, o que foi planejado e o que já aconteceu no mês. A sobra mostra quanto deve ficar no fim do mês.",
    },
    {
      id: "beneficios",
      se: "temBeneficios",
      alvo: ["beneficios"],
      titulo: "Benefícios",
      texto:
        "Cada benefício (VA, VR...) paga só as categorias ligadas a ele. Ligue as categorias e veja quanto ainda sobra em cada um.",
    },
    {
      id: "grupos",
      alvo: ["grupos"],
      titulo: "Quanto gastar em cada categoria",
      texto:
        "Digite o valor do mês ao lado de cada categoria e acompanhe na barra quanto já foi gasto. As saídas ficam separadas em fixas, essenciais e supérfluas.",
    },
    {
      id: "categorias",
      alvo: ["categorias"],
      titulo: "Suas categorias",
      texto:
        "Crie, renomeie ou desative categorias por aqui. As metas que você cria em Metas e investimentos entram sozinhas no orçamento.",
    },
  ],

  investimentos: [
    {
      id: "inicio",
      titulo: "Metas e investimentos",
      texto:
        "Junte dinheiro com um objetivo e acompanhe onde ele está aplicado.",
    },
    {
      id: "abas",
      alvo: ["abas"],
      titulo: "Duas partes",
      texto:
        "A tela tem duas partes: as metas, para juntar dinheiro com um objetivo, e as aplicações. Troque entre elas por aqui.",
    },
    {
      id: "botoes",
      alvo: ["botoes"],
      titulo: "Metas, aplicações e aportes",
      texto:
        "O primeiro botão cria uma meta ou cadastra uma aplicação, conforme a parte aberta. “Novo aporte” registra o dinheiro que você guardou.",
    },
    {
      id: "metas",
      se: "naMetas",
      alvo: ["metas"],
      titulo: "Suas metas",
      texto:
        "Cada meta mostra quanto falta e quanto guardar por mês para chegar no prazo. A reserva de emergência é calculada com base nos seus gastos dos últimos 6 meses.",
    },
    {
      id: "patrimonio",
      se: "naInvestimentos",
      alvo: ["patrimonio"],
      titulo: "Seu patrimônio",
      texto:
        "O total investido, a divisão por classe e quanto já rendeu. Na renda fixa, atualize o saldo de vez em quando para o app calcular o rendimento.",
    },
  ],

  configuracoes: [
    {
      id: "inicio",
      titulo: "Configurações",
      texto:
        "Aqui você monta a sua Família, para organizar as finanças da casa junto com outras pessoas, e escolhe se quer o ninho do Renato no Início.",
    },
    {
      id: "familia",
      alvo: ["familia"],
      titulo: "A Família",
      texto:
        "Crie a Família e convide alguém pelo link. Quem participa passa a escolher no menu entre as próprias finanças e as da Família.",
    },
    {
      id: "jogo",
      alvo: ["jogo"],
      titulo: "O ninho do Renato",
      texto:
        "Desligue aqui se preferir o Início sem o ninho. O barro que você já juntou fica guardado para quando quiser religar.",
    },
  ],
};
