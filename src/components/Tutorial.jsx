import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Button from "./button";

// Motor dos tutoriais: escurece a tela e destaca, um de cada vez, os
// elementos marcados com data-tour="...". Os passos de cada página ficam em
// utils/tutoriais.js; quem decide quando abrir é TutorialDaPagina.jsx.

const FOLGA = 8; // entre o elemento e a borda do destaque
const DISTANCIA = 12; // entre o destaque e o balão
const MARGEM = 16; // distância mínima das bordas da tela
const ESPERA_MS = 3000; // tempo para a página desenhar o elemento
const SOMBRA = "rgb(0 0 0 / 0.55)";

function visivel(el) {
  const r = el.getBoundingClientRect();
  return (
    r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth
  );
}

function acharAlvo(alvos) {
  for (const nome of alvos) {
    const el = [...document.querySelectorAll(`[data-tour="${nome}"]`)].find(
      visivel,
    );
    if (el) return el;
  }
  return null;
}

// Traz o elemento para a tela. Se ele e o balão cabem juntos, o elemento
// sobe para o alto da tela e o balão fica logo abaixo, sem cobrir nada.
function rolarAte(el, alturaBalao) {
  const r = el.getBoundingClientRect();
  const H = window.innerHeight;
  const topo = MARGEM + FOLGA;
  const sobra = DISTANCIA + alturaBalao + MARGEM + FOLGA;
  const inteiro = r.top >= topo && r.bottom <= H - topo;
  if (inteiro && (H - r.bottom >= sobra || r.top >= sobra)) return;

  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)")
    .matches
    ? "auto"
    : "smooth";
  if (topo + r.height + sobra <= H) {
    // O destino da rolagem é calculado na chamada: a margem pode voltar logo
    const margem = el.style.scrollMarginTop;
    el.style.scrollMarginTop = `${topo}px`;
    el.scrollIntoView({ block: "start", behavior });
    el.style.scrollMarginTop = margem;
  } else {
    el.scrollIntoView({
      block: r.height > H * 0.6 ? "start" : "center",
      behavior,
    });
  }
}

const limitar = (v, min, max) => Math.max(min, Math.min(v, max));

// Posição do balão (largura l, altura a) em volta do destaque d
function posicionarBalao(d, l, a, lado) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  if (!d) return { top: (H - a) / 2, left: (W - l) / 2 };

  const x = limitar(d.left + d.width / 2 - l / 2, MARGEM, W - l - MARGEM);
  const y = limitar(d.top + d.height / 2 - a / 2, MARGEM, H - a - MARGEM);
  const baixo = d.top + d.height;
  const direita = d.left + d.width;
  const opcoes = {
    abaixo: H - baixo - DISTANCIA >= a + MARGEM && {
      top: baixo + DISTANCIA,
      left: x,
    },
    acima: d.top - DISTANCIA >= a + MARGEM && {
      top: d.top - DISTANCIA - a,
      left: x,
    },
    direita: W - direita - DISTANCIA >= l + MARGEM && {
      top: y,
      left: direita + DISTANCIA,
    },
    esquerda: d.left - DISTANCIA >= l + MARGEM && {
      top: y,
      left: d.left - DISTANCIA - l,
    },
  };
  const ordem =
    lado === "direita"
      ? ["direita", "abaixo", "acima", "esquerda"]
      : ["abaixo", "acima", "direita", "esquerda"];
  for (const o of ordem) if (opcoes[o]) return opcoes[o];
  // Elemento maior que a tela: o balão fica no pé da tela, por cima dele
  return { top: H - a - MARGEM, left: (W - l) / 2 };
}

export default function Tutorial({ passos, onFechar }) {
  const [atual, setAtual] = useState(passos[0].id);
  // { destaque, balao }: posições na tela (null até a primeira medida)
  const [tela, setTela] = useState(null);
  const balao = useRef(null);
  const principal = useRef(null);

  const indice = Math.max(
    0,
    passos.findIndex((p) => p.id === atual),
  );
  const passo = passos[indice];
  const ultimo = indice === passos.length - 1;

  function ir(delta) {
    const proximo = passos[indice + delta];
    if (proximo) setAtual(proximo.id);
  }

  // Enquanto o tour está aberto, o resto do app não recebe clique nem foco
  useEffect(() => {
    const raiz = document.getElementById("root");
    if (!raiz) return;
    raiz.inert = true;
    return () => {
      raiz.inert = false;
    };
  }, []);

  useEffect(() => {
    principal.current?.focus({ preventScroll: true });
  }, [passo]);

  // Acompanha o elemento a cada quadro: a página pode rolar, mudar de
  // tamanho ou terminar de carregar com o tour aberto
  useEffect(() => {
    let inicio = performance.now();
    let el = null;
    let rolou = false;
    let ultima = "";
    let quadro;

    function medir(agora) {
      if (passo.alvo && !el?.isConnected) {
        if (el) inicio = agora; // o elemento foi desenhado de novo
        el = agora - inicio < ESPERA_MS ? acharAlvo(passo.alvo) : null;
      }
      const caixa = balao.current;
      if (el && !rolou) {
        rolou = true;
        rolarAte(el, caixa.offsetHeight);
      }

      const r = el?.getBoundingClientRect();
      const destaque = r
        ? {
            top: r.top - FOLGA,
            left: r.left - FOLGA,
            width: r.width + 2 * FOLGA,
            height: r.height + 2 * FOLGA,
          }
        : null;
      const novo = {
        destaque,
        balao: posicionarBalao(
          destaque,
          caixa.offsetWidth,
          caixa.offsetHeight,
          passo.lado,
        ),
      };
      const chave = JSON.stringify(novo);
      if (chave !== ultima) {
        ultima = chave;
        setTela(novo);
      }
      quadro = requestAnimationFrame(medir);
    }

    quadro = requestAnimationFrame(medir);
    return () => cancelAnimationFrame(quadro);
  }, [passo]);

  function tecla(e) {
    if (e.key === "Escape") onFechar();
    else if (e.key === "ArrowRight" && !ultimo) ir(1);
    else if (e.key === "ArrowLeft") ir(-1);
  }

  return createPortal(
    // Cobre a tela toda: o clique fora do balão não chega ao app
    <div className="fixed inset-0 z-[70]" tabIndex={-1} onKeyDown={tecla}>
      {tela?.destaque ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl ring-2 ring-celeste"
          style={{ ...tela.destaque, boxShadow: `0 0 0 9999px ${SOMBRA}` }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0"
          style={{ background: SOMBRA }}
        />
      )}

      <div
        ref={balao}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-titulo"
        aria-describedby="tutorial-texto"
        className="fixed w-[min(22rem,calc(100vw-2rem))] rounded-2xl bg-cartao p-5 shadow-xl"
        style={{ ...tela?.balao, opacity: tela ? 1 : 0 }}
      >
        <p className="text-xs text-muda">
          Passo {indice + 1} de {passos.length}
        </p>
        <h2 id="tutorial-titulo" className="mt-1 text-lg font-medium text-ardosia">
          {passo.titulo}
        </h2>
        <div id="tutorial-texto" className="mt-2 text-sm text-grafite">
          <p>{passo.texto}</p>
          {passo.lista && (
            <ul className="mt-2 space-y-1">
              {passo.lista.map(([nome, descricao]) => (
                <li key={nome}>
                  <strong className="font-semibold">{nome}</strong>:{" "}
                  {descricao}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          {ultimo ? (
            <span />
          ) : (
            <button
              type="button"
              onClick={onFechar}
              className="rounded text-sm text-muda hover:text-ardosia hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celeste"
            >
              Pular
            </button>
          )}
          <div className="flex gap-2">
            {indice > 0 && (
              <Button
                variante="fantasma"
                className="!w-auto"
                onClick={() => ir(-1)}
              >
                Voltar
              </Button>
            )}
            <Button
              ref={principal}
              className="!w-auto"
              onClick={ultimo ? onFechar : () => ir(1)}
            >
              {indice === 0 ? "Começar" : ultimo ? "Concluir" : "Próximo"}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
