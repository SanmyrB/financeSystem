import { escopoAgora, escopoAtivo } from "./espacoAtivo";
import { aoMudarDeSessao, usuarioDaSessao } from "./sessao";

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
    if (!escopo || escopo.usuario !== usuarioDaSessao()) return undefined;
    const entrada = entradas.get(chaveDe(escopo, nome, args));
    return entrada?.temDados ? entrada.dados : undefined;
  };
  buscar.tabelas = tabelas;
  return buscar;
}

// Leitura feita do resultado de outra, sem consulta própria: usa o cache
// dela e devolve transformar(dados, ...args).
export function derivada(leitura, transformar) {
  const buscar = async (...args) => transformar(await leitura(...args), ...args);
  buscar.agora = (...args) => {
    const dados = leitura.agora(...args);
    return dados === undefined ? undefined : transformar(dados, ...args);
  };
  buscar.tabelas = leitura.tabelas;
  return buscar;
}

// Leitura que não vai ao banco: devolve sempre valor, também no .agora.
// Hook não pode ser condicional, mas a leitura passada a useLeitura pode:
// quando a de verdade não se aplica (sem Família, espaço pessoal), a tela
// passa uma destas. leituraFixa(undefined) fica como "ainda sem dados".
export function leituraFixa(valor) {
  const ler = async () => valor;
  ler.agora = () => valor;
  ler.tabelas = [];
  return ler;
}

// Leitura que nunca termina: a tela fica no esqueleto (enquanto ainda não
// se sabe de onde ler, services/fontesDoMes.js)
export function leituraQueEspera() {
  return new Promise(() => {});
}
leituraQueEspera.agora = () => undefined;
leituraQueEspera.tabelas = [];

// Várias leituras com os mesmos argumentos, juntas: combinar([a, b, ...]).
// .agora só devolve algo quando todas já estão no cache.
export function juntas(leituras, combinar) {
  const buscar = async (...args) =>
    combinar(await Promise.all(leituras.map((l) => l(...args))));
  buscar.agora = (...args) => {
    const lidas = leituras.map((l) => l.agora(...args));
    return lidas.includes(undefined) ? undefined : combinar(lidas);
  };
  buscar.tabelas = [...new Set(leituras.flatMap((l) => l.tabelas))];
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
aoMudarDeSessao((evento, usuario, anterior) => {
  const trocou = anterior !== null && usuario !== anterior;
  if (evento === "SIGNED_OUT" || trocou) limparCache();
});
