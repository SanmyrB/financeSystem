// Nomes das pessoas da Família nas telas e nas contas do saldo.

// membros: [{ id, nome, eu }] (services/familia.js, buscarFamilia).
// Devolve Map id -> { nome, eu }, com o nome curto: o primeiro nome, ou o
// nome inteiro quando dois membros têm o mesmo primeiro nome.
export function nomesDosMembros(membros) {
  const primeiro = (nome) => (nome ?? "").trim().split(/\s+/)[0] || "Sem nome";
  const vezes = new Map();
  for (const m of membros)
    vezes.set(primeiro(m.nome), (vezes.get(primeiro(m.nome)) ?? 0) + 1);
  return new Map(
    membros.map((m) => [
      m.id,
      {
        nome:
          vezes.get(primeiro(m.nome)) > 1
            ? (m.nome ?? "").trim() || "Sem nome"
            : primeiro(m.nome),
        eu: !!m.eu,
      },
    ]),
  );
}

// Quem saiu da Família (o saldo dessa pessoa fica numa linha só,
// utils/divisao.js)
export const AUTOR_SAIU = "saiu";

// "Você", o nome curto, ou quemSaiu para quem não está mais na Família.
// nomes: o Map de nomesDosMembros.
export function nomeDoMembro(nomes, id, quemSaiu = "Quem saiu") {
  const n = nomes.get(id);
  if (!n) return quemSaiu;
  return n.eu ? "Você" : n.nome;
}
