import { useEffect, useState } from "react";
import { ninhoDeHoje, registrarOlhadaDeHoje } from "../services/ninho";
import {
  BARRO_POR_NINHO,
  DIAS_POR_SEMANA,
  etapaDoNinho,
} from "../utils/ninho";

// O ninho do Renato, no Início. Abrir o Início já é a olhada do dia
// (regras em utils/ninho.js). Os desenhos são provisórios, até a
// identidade visual do A Par.

const BARRO = "#b5713f";
const BARRO_SOMBRA = "#945a30";
const BARRO_LUZ = "#cf8d58";
const BARRO_ESCURO = "#a8653a";
const PORTA = "#3a2318";
const CASCA = "#7a4e30";
const CASCA_SOMBRA = "#5b3a24";
const FOLHA = "#6f9a4a";
const FOLHA_ESCURA = "#557a38";
const PALHA = "#d9b867";
const CONTORNO = "#b8a27a";

const FRASE = {
  galho: "O Renato chegou e escolheu um galho.",
  novo: "O Renato começou um ninho novo.",
  base: "A base de barro já está no galho.",
  paredes: "As paredes do ninho estão subindo.",
  pronto: "Ninho pronto! Na próxima olhada, o Renato começa outro.",
};

function Galho() {
  return (
    <g>
      <path
        d="M6 117 C50 113 110 111 194 105 L194 117 C120 122 60 125 6 129 Z"
        fill={CASCA}
      />
      <path
        d="M6 125 C60 122 120 119 194 114 L194 117 C120 122 60 125 6 129 Z"
        fill={CASCA_SOMBRA}
        stroke="none"
      />
      <path d="M152 109 C158 98 165 90 177 82" stroke={CASCA} strokeWidth="4" />
      <path d="M40 125 C34 132 30 138 23 144" stroke={CASCA} strokeWidth="3.5" />
      <path
        d="M177 82 C181 72 190 67 197 69 C193 77 185 82 177 82 Z"
        fill={FOLHA}
      />
      <path
        d="M177 82 C171 74 171 65 175 59 C181 65 181 74 177 82 Z"
        fill={FOLHA_ESCURA}
      />
      <path
        d="M23 144 C15 141 11 135 13 129 C21 131 25 138 23 144 Z"
        fill={FOLHA}
      />
    </g>
  );
}

function Contorno({ d }) {
  return <path d={d} stroke={CONTORNO} strokeWidth="1.5" strokeDasharray="5 5" />;
}

function Base() {
  return (
    <g>
      <path
        d="M56 113 C56 106 74 102 100 102 C126 102 144 105 144 109 L144 113 C130 118 72 119 56 117 Z"
        fill={BARRO}
      />
      <circle cx="76" cy="101" r="5" fill={BARRO} />
      <circle cx="92" cy="99" r="5.5" fill={BARRO_ESCURO} />
      <circle cx="110" cy="99" r="5" fill={BARRO} />
      <circle cx="126" cy="101" r="4.5" fill={BARRO_ESCURO} />
    </g>
  );
}

function Paredes() {
  return (
    <g>
      <path
        d="M54 113 C50 96 56 82 68 76 L132 76 C144 82 150 96 146 110 C130 117 72 118 54 113 Z"
        fill={BARRO}
      />
      <path
        d="M120 77 L132 76 C144 82 150 96 146 110 C140 112 134 113 128 114 C134 100 130 86 120 77 Z"
        fill={BARRO_SOMBRA}
        stroke="none"
      />
      <ellipse cx="100" cy="76" rx="32" ry="6" fill={BARRO_LUZ} />
      <ellipse cx="100" cy="77" rx="25" ry="3.5" fill={CASCA_SOMBRA} stroke="none" />
    </g>
  );
}

function Pronto() {
  return (
    <g>
      <path
        d="M54 113 C46 80 66 44 100 42 C134 44 154 80 146 110 C130 117 72 118 54 113 Z"
        fill={BARRO}
      />
      <path
        d="M112 44 C134 50 152 80 146 110 C138 113 130 114 122 115 C136 90 132 62 112 44 Z"
        fill={BARRO_SOMBRA}
        stroke="none"
      />
      <path d="M64 72 C70 59 80 51 92 47" stroke={BARRO_LUZ} strokeWidth="4" />
      <path d="M72 113 C70 97 74 85 84 81 C94 83 98 97 96 114 Z" fill={PORTA} />
    </g>
  );
}

const CUPULA = "M54 113 C48 82 68 46 100 44 C132 46 152 82 146 109";

function Desenho({ etapa, descricao }) {
  return (
    <svg
      viewBox="0 0 200 150"
      role="img"
      aria-label={descricao}
      className="h-24 w-32 shrink-0 text-grafite sm:h-28 sm:w-36"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Galho />
      {etapa === "galho" && <Contorno d={CUPULA} />}
      {etapa === "base" && (
        <>
          <Contorno d={CUPULA} />
          <Base />
        </>
      )}
      {etapa === "paredes" && (
        <>
          <Contorno d="M68 76 C76 56 88 46 100 45 C112 46 124 56 132 76" />
          <Paredes />
        </>
      )}
      {etapa === "pronto" && <Pronto />}
      <path
        d="M84 112 l10 -5 M104 110 l8 3 M120 108 l-6 -4"
        stroke={PALHA}
        strokeWidth="1.2"
      />
    </svg>
  );
}

function DiasDaSemana({ dias }) {
  const feitos = Math.min(dias, DIAS_POR_SEMANA);
  return (
    <span className="flex items-center gap-1" aria-hidden>
      {Array.from({ length: DIAS_POR_SEMANA }, (_, i) => (
        <span
          key={i}
          className={`size-2.5 rounded-full border border-ardosia ${
            i < feitos ? "bg-ardosia" : ""
          }`}
        />
      ))}
    </span>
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

  return (
    <section
      data-tour="ninho"
      aria-labelledby="titulo-ninho"
      className="flex min-w-0 items-center gap-4 rounded-2xl bg-cartao p-4 shadow-sm sm:gap-6 sm:p-6"
    >
      <Desenho etapa={etapa} descricao={frase} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <h2 id="titulo-ninho" className="text-sm font-semibold text-grafite">
            O ninho do Renato
          </h2>
          <p className="text-sm text-grafite">{frase}</p>
        </div>

        <div className="flex flex-col gap-1">
          <div
            className="h-1.5 max-w-xs rounded-full bg-nevoa"
            role="progressbar"
            aria-label="Bolinhas de barro neste ninho"
            aria-valuemin={0}
            aria-valuemax={BARRO_POR_NINHO}
            aria-valuenow={bolinhas}
          >
            <div
              className="h-1.5 rounded-full bg-ardosia"
              style={{ width: `${(bolinhas / BARRO_POR_NINHO) * 100}%` }}
            />
          </div>
          <p className="text-xs text-muda">
            {bolinhas} de {BARRO_POR_NINHO} bolinhas de barro
            {prontos > 0 &&
              ` · ${prontos} ${prontos === 1 ? "ninho pronto" : "ninhos prontos"}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muda">
          <span className="flex items-center gap-2">
            <DiasDaSemana dias={diasNaSemana} />
            {contou
              ? `Semana contada: ${diasNaSemana} dias`
              : `Esta semana: ${diasNaSemana} de ${DIAS_POR_SEMANA} dias`}
          </span>
          {ninho.seguidas > 0 && (
            <strong className="font-semibold text-grafite">
              {ninho.seguidas}{" "}
              {ninho.seguidas === 1 ? "semana seguida" : "semanas seguidas"}
            </strong>
          )}
        </div>

        <p className="text-xs text-muda">
          Cada dia em que você abre o Início vira uma bolinha de barro. Com{" "}
          {DIAS_POR_SEMANA} dias diferentes até domingo, às 15h, a semana
          entra na sequência.
        </p>
      </div>
    </section>
  );
}
