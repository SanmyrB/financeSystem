// ---------------------------------------------------------------------
// Gravuras em traço fino, como prancha de naturalista (dez/2026). Sem cor
// nova: o traço é a cor do texto em volta (currentColor, marrom no tema
// claro e amarelo no escuro) e a aguada é o latte bem claro.
//
// As peças são <g> para montar dentro de um <svg fill="none"
// stroke="currentColor">; Capim, CasalDeJoaoDeBarro e PranchaDaEntrada já
// vêm com o <svg>. Folha e Flor (do ipê) só entram nas peças daqui.
// São enfeite: quem usa marca o <svg> com aria-hidden (ou dá um rótulo).
// ---------------------------------------------------------------------

// Aguada: o "pincel" claro que preenche o desenho
export const AGUADA = "fill-latte-forte/55 dark:fill-ardosia/15";

// Folíolo de ipê: amêndoa com a nervura do meio
function Foliolo(props) {
  return (
    <g {...props}>
      <path
        d="M0 0 C 7 -5.5, 19 -5.5, 28 0 C 19 5.5, 7 5.5, 0 0 Z"
        strokeWidth="1.1"
      />
      <path
        d="M3 0 L 25 0 M9 0 l4 -2.6 M15 0 l4 -2.4 M9 0 l4 2.6 M15 0 l4 2.4"
        strokeWidth=".7"
      />
    </g>
  );
}

// Folha palmada do ipê (5 folíolos)
function Folha(props) {
  return (
    <g {...props}>
      {[-150, -118, -86, -54, -22].map((r) => (
        <Foliolo key={r} transform={`rotate(${r})`} />
      ))}
    </g>
  );
}

// Flor de ipê (trombeta), com aguada
function Flor(props) {
  return (
    <g {...props}>
      <path
        className={AGUADA}
        d="M0 0 C 5 -2, 9 -7, 16 -9 C 19 -14, 27 -13, 26 -7 C 31 -4, 29 3, 23 3 C 16 6, 7 3, 0 0 Z"
        strokeWidth="1"
      />
      <path
        d="M2 0 C 8 -1, 14 -3, 19 -4 M19 -4 l3 -4 M19 -4 l5 0 M19 -4 l3 4"
        strokeWidth=".7"
      />
    </g>
  );
}

// O Renato, o joão-de-barro, de perfil (olha para a esquerda). Mede 64 x 38;
// para olhar para a direita, use scale(-1 1) no transform.
export function Passaro(props) {
  return (
    <g {...props}>
      <g strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M14 8 C 14 3, 22 1, 26 5 C 29 8, 28 13, 24 15"
          strokeWidth="1.3"
        />
        <path d="M14 8 L 5 10.5 L 14 11.5" strokeWidth="1.2" />
        <circle
          cx="19.5"
          cy="7"
          r="1.3"
          fill="currentColor"
          stroke="none"
        />
        <path
          d="M14 11.5 C 12 17, 14 25, 22 29 C 30 32, 40 31, 47 27"
          strokeWidth="1.3"
        />
        <path
          d="M24 15 C 32 13, 42 15, 50 20 L 63 25 L 61 29.5 L 47 27"
          strokeWidth="1.3"
        />
        <path
          d="M27 17 C 35 17, 43 20, 48 24 C 40 25, 32 23, 27 17 Z"
          strokeWidth="1"
        />
        <path
          d="M31 19 L 41 22.5 M35 18.4 L 44 21.6 M17 16 l3 1 M16 20 l3 1 M18 24 l3 1"
          strokeWidth=".7"
        />
        <path
          d="M29 30.5 L 28 37 M35 31 L 35 37 M25 37 h6 M32 37 h6"
          strokeWidth="1"
        />
      </g>
    </g>
  );
}

// Capim em traço fino (pé do menu lateral)
export function Capim({ className = "" }) {
  return (
    <svg
      viewBox="0 0 150 150"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
    >
      <g strokeWidth="1">
        <path d="M22 150 C 24 115, 20 80, 30 40" />
        <path d="M40 150 C 40 120, 44 90, 40 56" />
        <path d="M58 150 C 60 128, 66 104, 78 80" />
        <path d="M100 150 C 101 126, 98 104, 106 70" />
        <path d="M116 150 C 117 132, 122 116, 130 98" />
      </g>
      <g strokeWidth=".8">
        <path d="M30 40 l-5 -7 M30 40 l5 -8 M31 50 l-6 -6 M31 50 l6 -6 M29 60 l-6 -5 M29 60 l6 -6 M27 70 l-5 -5 M27 70 l5 -6" />
        <path d="M40 56 l-5 -7 M40 56 l5 -7 M41 66 l-5 -6 M41 66 l6 -5 M42 76 l-5 -5 M42 76 l5 -5" />
        <path d="M106 70 l-5 -7 M106 70 l5 -8 M104 80 l-6 -6 M104 80 l6 -5 M102 90 l-5 -6 M102 90 l5 -5 M101 100 l-5 -5" />
        <path d="M78 80 C 84 70, 90 66, 96 64 M62 120 C 54 108, 48 100, 44 96 M120 124 C 128 116, 134 112, 140 112" />
      </g>
    </svg>
  );
}

// Galho comprido, em dois traços com a casca em hachura, saindo da
// esquerda e subindo para a direita (o mesmo do ninho)
export function Galho(props) {
  return (
    <g {...props}>
      <path
        d="M10 170 C 90 163, 180 158, 270 150 S 400 134, 470 116"
        strokeWidth="1.5"
      />
      <path
        d="M10 178 C 90 171, 180 166, 270 158 S 400 141, 470 122"
        strokeWidth="1.2"
      />
      <path d="M470 116 C 476 113, 480 116, 470 122" strokeWidth="1.2" />
      <path
        d="M30 170 l6 7 M62 167 l6 7 M94 165 l6 7 M128 162 l6 7 M234 154 l6 7 M268 151 l6 7 M302 147 l6 7 M336 142 l6 7 M372 136 l5 7 M408 128 l5 7 M440 122 l5 6"
        strokeWidth=".7"
      />
      {/* ramo que sobe, com folhas e flores de ipê, e um que desce */}
      <path d="M392 133 C 400 112, 412 92, 432 74" strokeWidth="1.1" />
      <path d="M412 104 C 420 100, 430 100, 440 104" strokeWidth=".9" />
      <path d="M84 167 C 76 180, 66 190, 52 196" strokeWidth="1" />
      <Folha transform="translate(432 74) scale(1.05)" />
      <Folha transform="translate(52 196) rotate(150) scale(.9)" />
      <Flor transform="translate(440 104) rotate(-20) scale(1.3)" />
      <Flor transform="translate(436 98) rotate(-62) scale(1.1)" />
      <Folha transform="translate(410 108) rotate(-30) scale(.75)" />
    </g>
  );
}

// O casal de joões-de-barro dos dois lados do ninho pronto
// (Configurações › Família)
export function CasalDeJoaoDeBarro({ className = "" }) {
  return (
    <svg
      viewBox="0 28 330 102"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M0 116 C 80 112, 170 110, 250 104 S 310 96, 330 92"
        strokeWidth="1.5"
      />
      <path
        d="M0 123 C 80 119, 170 117, 250 111 S 310 102, 330 98"
        strokeWidth="1.2"
      />
      <path
        d="M18 116 l5 6 M46 115 l5 6 M74 114 l5 6 M232 106 l5 6 M262 102 l5 6 M292 97 l5 6"
        strokeWidth=".7"
      />
      {/* ninho de barro pronto, com a entrada */}
      <path
        className={AGUADA}
        d="M118 113 C 110 70, 134 38, 166 36 C 198 38, 220 70, 212 110 C 182 115, 148 115, 118 113 Z"
        strokeWidth="1.2"
      />
      <path
        d="M124 100 C 150 92, 182 92, 208 98 M122 86 C 148 76, 184 76, 210 84 M126 72 C 150 60, 182 60, 206 70 M136 57 C 154 48, 178 48, 196 56"
        strokeWidth=".7"
      />
      <path
        d="M178 104 C 172 92, 172 74, 184 70 C 194 72, 196 92, 192 104 Z"
        fill="currentColor"
        fillOpacity=".85"
        strokeWidth="1"
      />
      <path
        d="M130 108 l6 -2 M150 110 l7 -1 M196 108 l6 -1"
        strokeWidth=".8"
      />
      <Passaro transform="translate(104 73) scale(-1.1 1.1)" />
      <Passaro transform="translate(226 64) scale(1.05)" />
      <Folha transform="translate(312 92) rotate(-60) scale(.8)" />
      <Flor transform="translate(300 94) rotate(-40)" />
    </svg>
  );
}

// Prancha da entrada: galho de ipê, o ninho pronto e o Renato, com uma
// linha de anotação (telas de login e cadastro)
export function PranchaDaEntrada({ className = "" }) {
  return (
    <svg
      viewBox="0 40 520 205"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M0 190 C 90 183, 180 176, 270 166 S 400 146, 510 120"
        strokeWidth="1.6"
      />
      <path
        d="M0 198 C 90 191, 180 184, 270 174 S 400 153, 510 126"
        strokeWidth="1.3"
      />
      <path d="M510 120 C 517 118, 520 122, 510 126" strokeWidth="1.2" />
      <path
        d="M20 190 l6 7 M54 187 l6 7 M88 184 l6 7 M300 163 l6 7 M334 157 l6 7 M368 151 l5 7 M404 143 l5 7 M440 136 l5 6 M474 129 l5 6"
        strokeWidth=".7"
      />
      <path d="M420 141 C 428 118, 440 98, 462 80" strokeWidth="1.2" />
      <path d="M442 112 C 452 106, 464 106, 474 110" strokeWidth="1" />
      {/* ninho pronto, com a entrada */}
      <path
        className={AGUADA}
        d="M150 184 C 140 128, 172 86, 212 84 C 252 86, 282 128, 272 180 C 232 186, 190 186, 150 184 Z"
        strokeWidth="1.3"
      />
      <path
        d="M158 168 C 190 158, 232 158, 266 166 M156 150 C 188 138, 236 138, 270 148 M160 132 C 190 118, 234 118, 266 128 M172 112 C 196 100, 228 100, 252 110 M188 96 C 204 90, 222 90, 236 96"
        strokeWidth=".7"
      />
      <path
        d="M228 174 C 220 158, 220 134, 236 128 C 250 130, 254 156, 248 174 Z"
        fill="currentColor"
        fillOpacity=".85"
        strokeWidth="1"
      />
      <Folha transform="translate(462 80) scale(1.2)" />
      <Flor transform="translate(474 110) rotate(-20) scale(1.4)" />
      <Flor transform="translate(468 104) rotate(-64) scale(1.2)" />
      <Passaro transform="translate(300 116) scale(1.45)" />
      {/* anotação de prancha */}
      <circle cx="166" cy="172" r="2.4" fill="currentColor" stroke="none" />
      <path d="M166 172 L 190 232 L 398 232" strokeWidth=".8" />
      <text
        x="196"
        y="226"
        fill="currentColor"
        stroke="none"
        className="font-sans italic"
        fontSize="13.5"
      >
        ninho de barro · joão-de-barro
      </text>
    </svg>
  );
}
