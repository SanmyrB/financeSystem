import { useMemo } from "react";
import { nomeDoMembro, nomesDosMembros } from "../utils/membros";

// As pessoas da Família como as telas da Família usam:
// - eu: o meu id;
// - nomeDe(id): "Você", o nome curto, ou quemSaiu para quem não está mais
//   na Família (cada tela tem o seu texto: "", "Alguém", "Alguém que saiu");
// - chave: muda quando alguém entra ou sai. Vai nas dependências de quem
//   precisa ler de novo, porque a conta e as regras mudam com as pessoas.
// membros: [{ id, nome, eu }] (services/familia.js, buscarFamilia).
export default function useMembros(membros, quemSaiu) {
  return useMemo(() => {
    const nomes = nomesDosMembros(membros);
    return {
      eu: membros.find((m) => m.eu)?.id,
      nomeDe: (id) => nomeDoMembro(nomes, id, quemSaiu),
      chave: membros.map((m) => m.id).join(","),
    };
  }, [membros, quemSaiu]);
}
