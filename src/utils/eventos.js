// Avisos entre partes do app que não se conhecem: quem muda algo avisa, e
// quem mostra escuta e lê de novo.
export const EVENTOS = {
  // Trocou o espaço em uso (Eu ou Família); detail: o id do espaço
  espacoAtivo: "espaco-ativo",
  // Criou, entrou, saiu ou renomeou a Família
  familiaMudou: "familia-mudou",
  // "Ver tutorial" no menu: abre o tutorial da página aberta
  verTutorial: "ver-tutorial",
};

export const avisarEvento = (nome, detail) =>
  window.dispatchEvent(new CustomEvent(nome, { detail }));

// Devolve a função que para de escutar
export function ouvirEvento(nome, ouvir) {
  window.addEventListener(nome, ouvir);
  return () => window.removeEventListener(nome, ouvir);
}
