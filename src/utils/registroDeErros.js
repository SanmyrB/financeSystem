// ---------------------------------------------------------------------
// Registro de erros: o que vai para o banco (supabase/registro-de-erros.sql)
// Funções puras: decidem se um erro vale registrar e limpam o texto antes.
// Quem manda é services/registroDeErros.js.
//
// Nunca vai: e-mail, id, código de link, token, valores digitados pela
// pessoa ou dado financeiro. Vão só a mensagem técnica (limpa), a pilha
// (em que arquivo do app foi), a página sem códigos, o navegador resumido
// ("Chrome 131 no Windows") e a versão do app.
// ---------------------------------------------------------------------

import { semInternet } from "./erros";

// Commit publicado (vite.config.js); "local" no npm run dev e no preview
export const VERSAO_DO_APP = import.meta.env.VITE_VERSAO || "local";

const LIMITES = { mensagem: 500, pilha: 6000, pagina: 200 };

// Erros que não são falha do app ou que o app já trata sozinho
const RUIDO = [
  /ResizeObserver loop/i, // aviso do navegador, sem efeito
  /^Script error\.?$/i, // erro de script de outro site, sem detalhes
  // Publicação nova: main.jsx recarrega a página sozinho
  /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|unable to preload css/i,
  // Sessão vencida: o app já pede para entrar de novo
  /jwt expired|invalid jwt|refresh token|auth session missing|not authenticated/i,
];
const EXTENSAO = /(chrome|moz|safari(-web)?|ms-browser)-extension:\/\//i;

// Tira do texto o que pode identificar alguém ou mostrar dados.
// numeros: também troca números com separador ou longos (para mensagens;
// na pilha, os números são linha e coluna do código e ficam).
export function limparTexto(texto, { numeros = true } = {}) {
  let t = String(texto ?? "");
  t = t.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[e-mail]");
  t = t.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]");
  t = t.replace(/\bey[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}/g, "[token]");
  t = t.replace(/([?&#](?:code|token|access_token|refresh_token|token_hash)=)[^&\s#)]+/gi, "$1[código]");
  if (numeros) {
    // Valor citado pelo banco: Key (nome)=(Mercado) | ... numeric: "12,50"
    t = t.replace(/\)=\([^)]*\)/g, ")=([valor])");
    t = t.replace(/:\s*"[^"]*"/g, ': "[valor]"');
    t = t.replace(/R\$\s*-?[\d.,]+/g, "[valor]");
    t = t.replace(/\d+[.,]\d+([.,]\d+)*/g, "[n]");
    t = t.replace(/\d{5,}/g, "[n]");
  }
  return t;
}

// Página sem nada que identifique: "/convite/AbC123..." -> "/convite/[código]"
export function paginaSemDados(pathname = "") {
  let p = String(pathname || "/");
  try {
    p = decodeURIComponent(p);
  } catch {
    // endereço mal formado: fica como veio
  }
  p = p.replace(/^\/convite\/[^/]+/, "/convite/[código]");
  p = p
    .split("/")
    .map((parte) => (parte.length >= 20 || /^[0-9a-f-]{32,36}$/i.test(parte) ? "[id]" : parte))
    .join("/");
  return p.slice(0, LIMITES.pagina);
}

// "Mozilla/5.0 (Windows NT 10.0...) Chrome/131.0..." -> "Chrome 131 no Windows"
const NAVEGADORES = [
  [/Edg(?:A|iOS)?\/(\d+)/, "Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  [/Version\/(\d+)[\d.]*.*Safari/, "Safari"],
];
const SISTEMAS = [
  [/Windows/, "Windows"],
  [/Android/, "Android"],
  [/iPhone|iPad|iPod/, "iOS"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

export function descreverNavegador(userAgent = "") {
  const ua = String(userAgent);
  const nav = NAVEGADORES.find(([rx]) => rx.test(ua));
  const so = SISTEMAS.find(([rx]) => rx.test(ua));
  const nome = nav ? `${nav[1]} ${ua.match(nav[0])[1]}` : "Navegador desconhecido";
  return so ? `${nome} no ${so[1]}` : nome;
}

// A pilha aponta só para arquivos de outro site (extensão, antivírus que
// injeta script)? Então o erro não é do A Par.
function pilhaDeFora(pilha, origemDoSite) {
  if (EXTENSAO.test(pilha)) return true;
  const enderecos = pilha.match(/https?:\/\/[^\s)]+/g) ?? [];
  return (
    !!origemDoSite &&
    enderecos.length > 0 &&
    !enderecos.some((e) => e.startsWith(origemDoSite))
  );
}

// Texto do erro, seja ele um Error, um erro do Supabase ({ code, message }),
// um texto ou outra coisa. Objetos sem mensagem não são convertidos em
// texto, porque podem carregar dados.
function textoDoErro(erro) {
  if (typeof erro === "string") return erro;
  if (erro && typeof erro.message === "string" && erro.message) {
    const nome = erro.name && erro.name !== "Error" ? `${erro.name}: ` : "";
    return nome + erro.message;
  }
  if (erro == null) return "Erro sem mensagem";
  return `Erro sem mensagem (${typeof erro})`;
}

// O que vai para a função registrar_erro, ou null se não vale registrar.
// contexto: { origem: "tela" | "janela" | "promessa" | "acao",
//   pagina (location.pathname), userAgent, origemDoSite (location.origin),
//   arquivo (script do erro, nos erros da janela), componentes (pilha de
//   componentes do React), versao }
export function montarRegistro(erro, contexto = {}) {
  const {
    origem = "acao",
    pagina,
    userAgent,
    origemDoSite,
    arquivo,
    componentes,
    versao = VERSAO_DO_APP,
  } = contexto;

  const texto = textoDoErro(erro);
  if (erro?.name === "AbortError") return null;
  if (RUIDO.some((rx) => rx.test(texto))) return null;
  if (semInternet(erro) || semInternet({ message: texto })) return null;
  // Erro de um script que não é do site
  if (arquivo && origemDoSite && !arquivo.startsWith(origemDoSite)) return null;

  const pilhaBruta = typeof erro?.stack === "string" ? erro.stack : "";
  if (pilhaBruta && pilhaDeFora(pilhaBruta, origemDoSite)) return null;

  const codigo =
    typeof erro?.code === "string" && /^[\w-]{1,12}$/.test(erro.code)
      ? `[${erro.code}] `
      : "";
  const mensagem = (codigo + limparTexto(texto)).slice(0, LIMITES.mensagem);

  let pilha = pilhaBruta;
  if (componentes) pilha += `\nComponentes:${componentes}`;
  if (origemDoSite) pilha = pilha.split(origemDoSite).join("");
  pilha = limparTexto(pilha, { numeros: false }).trim().slice(0, LIMITES.pilha);

  return {
    p_origem: origem,
    p_mensagem: mensagem,
    p_pilha: pilha || null,
    p_pagina: paginaSemDados(pagina),
    p_navegador: descreverNavegador(userAgent),
    p_versao: versao,
  };
}
