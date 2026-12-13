import { supabase } from "./connectionLogin";
import { escopoAgora, escopoAtivo } from "./espacoAtivo";

// ---------------------------------------------------------------------
// Cache das leituras, para trocar de página sem refazer tudo nem mostrar
// os esqueletos de novo.
//
// - Só na memória (um Map): nada vai para o localStorage, e recarregar a
//   página apaga tudo.
// - Chave: usuário + espaço em uso + nome da leitura + argumentos (que
//   levam o mês). Um espaço nunca vê o cache do outro, nem uma conta o de
//   outra.
// - Por até FRESCO_MS a leitura devolve o que já tem, sem consultar. Depois
//   disso a página ainda mostra o que tem na hora (comCache(...).agora) e a
//   consulta refeita atualiza quando chegar: o que a outra pessoa da Família
//   lançar em outro aparelho aparece.
// - Cada leitura diz de quais tabelas depende; cada gravação, de quais
//   mexeu (gravacao(...)). Ao gravar, sai do cache tudo o que dependia delas.
// - Sair da conta ou trocar de usuário apaga tudo.
// ---------------------------------------------------------------------

export const FRESCO_MS = 30_000;

// Para gravações que mexem em muita coisa (configuração inicial, Família)
export const TUDO = "*";

const entradas = new Map(); // chave -> { tabelas, dados, temDados, em, buscando }

const chaveDe = (escopo, nome, args) =>
  JSON.stringify([escopo.usuario, escopo.espaco, nome, ...args]);

function lembrar(chave, tabelas, ler) {
  let entrada = entradas.get(chave);
  if (entrada?.buscando) return entrada.buscando; // já está a caminho
  const agora = Date.now();
  if (entrada?.temDados && agora - entrada.em < FRESCO_MS) {
    return Promise.resolve(entrada.dados);
  }
  if (!entrada) {
    entrada = { tabelas: new Set(tabelas), temDados: false };
    entradas.set(chave, entrada);
  }
  const atual = entrada;
  const busca = ler().then(
    (dados) => {
      // Se uma gravação tirou a entrada enquanto a consulta ia, o resultado
      // (de antes da gravação) não volta para o cache
      if (entradas.get(chave) === atual) {
        atual.dados = dados;
        atual.temDados = true;
        atual.em = agora;
      }
      return dados;
    },
    (erro) => {
      // Erro não fica guardado: a próxima leitura tenta de novo
      if (!atual.temDados && entradas.get(chave) === atual) {
        entradas.delete(chave);
      }
      throw erro;
    },
  );
  atual.buscando = busca;
  const terminou = () => {
    if (atual.buscando === busca) atual.buscando = null;
  };
  busca.then(terminou, terminou);
  return busca;
}

// Leitura com cache. ler(espaco, ...args) faz a consulta; recebe o espaço
// já resolvido, o mesmo da chave.
//   buscar(...args): promessa com os dados (do cache, se ainda frescos)
//   buscar.agora(...args): os dados que já estão no cache, ou undefined
export function comCache(nome, tabelas, ler) {
  const buscar = async (...args) => {
    const escopo = await escopoAtivo();
    return lembrar(chaveDe(escopo, nome, args), tabelas, () =>
      ler(escopo.espaco, ...args),
    );
  };
  buscar.agora = (...args) => {
    const escopo = escopoAgora();
    if (!escopo || escopo.usuario !== usuarioDaSessao) return undefined;
    const entrada = entradas.get(chaveDe(escopo, nome, args));
    return entrada?.temDados ? entrada.dados : undefined;
  };
  buscar.tabelas = tabelas;
  return buscar;
}

// Gravação: ao terminar (mesmo com erro, que pode ter gravado uma parte),
// tira do cache o que dependia das tabelas. tabelas: lista ou TUDO.
export function gravacao(tabelas, gravar) {
  const fn = async (...args) => {
    try {
      return await gravar(...args);
    } finally {
      invalidar(tabelas);
    }
  };
  fn.invalida = tabelas;
  return fn;
}

export function invalidar(tabelas) {
  if (tabelas === TUDO) return limparCache();
  for (const [chave, entrada] of entradas) {
    if (tabelas.some((t) => entrada.tabelas.has(t))) entradas.delete(chave);
  }
}

export function limparCache() {
  entradas.clear();
}

// Quantas leituras estão guardadas (para os testes conferirem a limpeza)
export const tamanhoDoCache = () => entradas.size;

// Saiu da conta ou entrou outra pessoa: nada do cache fica para trás.
// (O primeiro aviso, ao abrir o app, só diz quem é: a memória está vazia.)
let usuarioDaSessao = null;
supabase.auth.onAuthStateChange((evento, sessao) => {
  const usuario = sessao?.user?.id ?? null;
  const trocou = usuarioDaSessao !== null && usuario !== usuarioDaSessao;
  if (evento === "SIGNED_OUT" || trocou) limparCache();
  usuarioDaSessao = usuario;
});
