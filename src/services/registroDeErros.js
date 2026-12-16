import { supabase } from "./connectionLogin";
import { montarRegistro } from "../utils/registroDeErros";
import { quandoErroInesperado } from "../utils/erros";

// ---------------------------------------------------------------------
// Registro de erros: manda para a função registrar_erro do banco
// (supabase/registro-de-erros.sql) os erros que o app não esperava, para
// o dono do app saber antes de alguém reclamar.
//
// - Nunca lança erro nem trava a tela: se não conseguir registrar, deixa
//   para lá.
// - Só registra com alguém logado (a função recusa visitantes).
// - O mesmo erro na mesma página em menos de 1 minuto não é enviado de
//   novo (devolve o mesmo número).
// - No npm run dev não envia nada: o erro já aparece no console. Para
//   testar o envio, use npm run build e npm run preview.
// - Não passa pelo cache (services/cache.js): não é dado do espaço, e
//   ninguém lê esta tabela pelo app.
// ---------------------------------------------------------------------

const JANELA_MS = 60_000;
const recentes = new Map(); // assinatura -> { em, codigo: Promise<number | null> }
let ultimo = null; // { codigo, em: Date }

// Último erro registrado nesta aba, para o "Relatar um problema"
export const ultimoErroRegistrado = () => ultimo;

// Devolve uma promessa com o número do erro no banco (ou null).
// origem: "tela" | "janela" | "promessa" | "acao"
// extras: { arquivo, componentes } (ver utils/registroDeErros.js)
export function registrarErro(erro, origem = "acao", extras = {}) {
  let registro;
  try {
    registro = montarRegistro(erro, {
      origem,
      ...extras,
      pagina: window.location.pathname,
      userAgent: navigator.userAgent,
      origemDoSite: window.location.origin,
    });
  } catch {
    return Promise.resolve(null);
  }
  if (!registro) return Promise.resolve(null);

  if (import.meta.env.DEV) {
    console.info("[registro de erros] no npm run dev não vai para o banco:", registro.p_mensagem);
    return Promise.resolve(null);
  }

  const assinatura = `${registro.p_mensagem}|${registro.p_pagina}`;
  const agora = Date.now();
  const anterior = recentes.get(assinatura);
  if (anterior && agora - anterior.em < JANELA_MS) return anterior.codigo;

  if (recentes.size > 50) recentes.clear();
  const codigo = enviar(registro);
  recentes.set(assinatura, { em: agora, codigo });
  return codigo;
}

async function enviar(registro) {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data?.session) return null;
    const { data: codigo, error } = await supabase.rpc("registrar_erro", registro);
    if (error || codigo == null) return null;
    ultimo = { codigo, em: new Date() };
    return codigo;
  } catch {
    return null;
  }
}

// Ligado uma vez em main.jsx: erros soltos na página, promessas recusadas
// sem tratamento e as mensagens genéricas de utils/erros.js. As telas que
// quebram ao desenhar chegam por components/LimiteDeErro.jsx.
export function instalarRegistroDeErros() {
  window.addEventListener("error", (evento) => {
    registrarErro(evento.error ?? evento.message, "janela", {
      arquivo: evento.filename,
    });
  });
  window.addEventListener("unhandledrejection", (evento) => {
    registrarErro(evento.reason, "promessa");
  });
  quandoErroInesperado((erro) => registrarErro(erro, "acao"));
}

// Só para os testes
export function limparRegistroDeErros() {
  recentes.clear();
  ultimo = null;
}
