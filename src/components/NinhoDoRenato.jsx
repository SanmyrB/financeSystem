import { useEffect, useState } from "react";
import { ninhoDeHoje, registrarOlhadaDeHoje } from "../services/ninho";
import {
  BARRO_POR_NINHO,
  DIAS_POR_SEMANA,
  etapaDoNinho,
} from "../utils/ninho";
import { plural } from "../utils/texto";
import { AGUADA, Galho, Passaro } from "./Gravuras";

// O ninho do Renato, no Início. Abrir o Início já é a olhada do dia
// (regras em utils/ninho.js). Desenho em gravura de prancha (dez/2026):
// traço fino, a aguada no barro já feito e o pontilhado do que falta.

const FRASE = {
  galho: "O Renato chegou e escolheu um galho.",
  novo: "O Renato começou um ninho novo.",
  base: "A base de barro já está no galho.",
  paredes: "As paredes do ninho estão subindo.",
  pronto: "Ninho pronto! Na próxima olhada, o Renato começa outro.",
};

// Rótulo da anotação de prancha (a linha fina que sai do ninho)
const ANOTACAO = {
  galho: "o galho escolhido",
  base: "a base de barro",
  paredes: "as paredes",
  pronto: "o ninho pronto",
};

// O que vem depois, na legenda. As bolinhas em que cada etapa começa são
// as de ETAPAS, em utils/ninho.js
const PROXIMO = {
  galho: "a base começa na bolinha 3",
  base: "as paredes começam na bolinha 13",
  paredes: `o ninho fica pronto na bolinha ${BARRO_POR_NINHO}`,
};

// Formas do ninho (no mesmo desenho do galho)
const CUPULA =
  "M150 162 C 138 110, 170 66, 213 63 C 256 66, 288 110, 276 154";
const BASE = "M150 162 C 156 140, 268 136, 276 154 C 240 163, 186 164, 150 162 Z";
const PAREDES =
  "M150 162 C 145.8 143.8, 146 126, 152 112 C 185 102, 245 101, 274 110 C 282 122, 280.2 138.6, 276 154 C 240 163, 186 164, 150 162 Z";
const BOCA = "M152 112 C 185 120, 245 120, 274 110";
const INTEIRO = `${CUPULA} C 240 163, 186 164, 150 162 Z`;

function Pontilhado({ d }) {
  return <path d={d} strokeWidth="1" strokeDasharray="1.5 6" />;
}

function PortaPontilhada() {
  return (
    <ellipse
      cx="226"
      cy="122"
      rx="15"
      ry="19"
      strokeWidth="1"
      strokeDasharray="1.5 6"
    />
  );
}

// Hachura do barro: risquinhos na base
function HachuraDaBase() {
  return (
    <path
      d="M164 156 l7 -2 M180 152 l8 -1 M198 150 l8 0 M216 149 l8 0 M234 150 l8 1 M252 152 l7 2 M172 160 l7 -1 M192 158 l8 0 M212 157 l8 0 M232 158 l8 1"
      strokeWidth=".8"
    />
  );
}

function Ninho({ etapa }) {
  if (etapa === "galho")
    return (
      <>
        <Pontilhado d={`${CUPULA} C 240 163, 186 164, 150 162`} />
        <PortaPontilhada />
      </>
    );
  if (etapa === "base")
    return (
      <>
        <path className={AGUADA} d={BASE} strokeWidth="1.2" />
        <HachuraDaBase />
        <Pontilhado d={CUPULA} />
        <PortaPontilhada />
      </>
    );
  if (etapa === "paredes")
    return (
      <>
        <path className={AGUADA} d={PAREDES} strokeWidth="1.2" />
        <path d={BOCA} strokeWidth=".9" />
        <path
          d="M156 150 C 190 143, 240 143, 272 148 M154 136 C 190 128, 240 128, 276 134 M153 122 C 190 114, 240 114, 276 120"
          strokeWidth=".7"
        />
        <Pontilhado d="M152 112 C 160 80, 186 64, 213 63 C 240 64, 266 80, 274 110" />
      </>
    );
  return (
    <>
      <path className={AGUADA} d={INTEIRO} strokeWidth="1.2" />
      <path
        d="M158 150 C 190 143, 240 143, 272 148 M154 134 C 190 125, 240 125, 276 132 M156 116 C 186 106, 240 106, 274 114 M166 98 C 190 88, 236 88, 262 96 M180 80 C 198 72, 228 72, 246 78"
        strokeWidth=".7"
      />
      <path
        d="M212 140 C 206 128, 206 108, 220 103 C 232 106, 236 126, 230 140 Z"
        fill="currentColor"
        fillOpacity=".85"
        strokeWidth="1"
      />
    </>
  );
}

function Desenho({ etapa, bolinhas, descricao }) {
  // A anotação sai do barro (ou do galho, quando ainda não há barro)
  const ponto = etapa === "galho" ? [213, 160] : [246, 155];
  const rotulo =
    etapa === "pronto"
      ? ANOTACAO.pronto
      : `${ANOTACAO[etapa]} · ${bolinhas} de ${BARRO_POR_NINHO} bolinhas`;
  return (
    <svg
      viewBox="20 44 480 170"
      role="img"
      aria-label={descricao}
      className="h-auto w-full text-ardosia"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Galho />
      <Ninho etapa={etapa} />
      <Passaro transform="translate(296 96) scale(1.35)" />
      <circle
        cx={ponto[0]}
        cy={ponto[1]}
        r="2.2"
        fill="currentColor"
        stroke="none"
      />
      <path
        d={`M${ponto[0]} ${ponto[1]} L 262 194 L 484 194`}
        strokeWidth=".8"
      />
      <text
        x="268"
        y="188"
        fill="currentColor"
        stroke="none"
        className="font-sans italic"
        fontSize="13"
      >
        {rotulo}
      </text>
    </svg>
  );
}

export default function NinhoDoRenato({ session }) {
  // Mostra na hora, a partir da sessão; a gravação roda por trás
  const [ninho, setNinho] = useState(() => ninhoDeHoje(session));
  const usuarioId = session?.user?.id;

  useEffect(() => {
    if (!usuarioId) return;
    let ativo = true;
    // Uma vez por abertura do Início (e por pessoa), não a cada renovação
    // da sessão
    registrarOlhadaDeHoje()
      .then((gravado) => ativo && gravado && setNinho(gravado))
      .catch((err) =>
        console.error("Não foi possível guardar a olhada de hoje:", err),
      );
    return () => {
      ativo = false;
    };
  }, [usuarioId]);

  const { etapa, prontos, bolinhas } = etapaDoNinho(ninho.barro);
  const frase = FRASE[etapa === "galho" && prontos > 0 ? "novo" : etapa];
  const diasNaSemana = ninho.dias.length;
  const contou = diasNaSemana >= DIAS_POR_SEMANA;
  const descricao = `${frase} ${bolinhas} de ${BARRO_POR_NINHO} bolinhas de barro.`;

  return (
    <section
      data-tour="ninho"
      aria-labelledby="titulo-ninho"
      className="flex min-w-0 flex-col"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-ninho" className="text-xl font-medium">
          O ninho do Renato
        </h2>
        {ninho.seguidas > 0 && (
          <span className="text-sm text-muda">
            {plural(ninho.seguidas, "semana seguida", "semanas seguidas")}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 rounded-xl border border-borda/60 bg-cartao px-6 py-5">
        <Desenho etapa={etapa} bolinhas={bolinhas} descricao={descricao} />
        <p className="text-sm italic text-muda">
          <strong className="font-semibold not-italic text-grafite">
            {contou
              ? `Semana contada: ${diasNaSemana} dias.`
              : `${diasNaSemana} de ${DIAS_POR_SEMANA} dias nesta semana.`}
          </strong>{" "}
          {frase}
          {PROXIMO[etapa] &&
            ` O pontilhado é o que falta construir: ${PROXIMO[etapa]}.`}
          {prontos > 0 &&
            ` ${plural(prontos, "ninho pronto", "ninhos prontos")} até aqui.`}
        </p>
        <p className="text-xs text-muda">
          Cada dia em que você abre o Início vira uma bolinha de barro. Com{" "}
          {DIAS_POR_SEMANA} dias diferentes até domingo, às 15h, a semana
          entra na sequência.
        </p>
      </div>
    </section>
  );
}
