import { useCallback, useEffect, useState } from "react";
import {
  espacoAtivo,
  espacoIndividual,
  escolherEspaco,
} from "../services/espacoAtivo";
import { buscarFamilia } from "../services/familia";

// Espaços da pessoa: o individual ("Eu"), a Família (se houver) e qual
// está em uso. Atualiza sozinho quando a Família muda (criar, entrar,
// sair, renomear) ou quando o espaço em uso é trocado.
// { carregando, individual, familia, ativo, naFamilia, escolher }
export default function useEspacos() {
  const [estado, setEstado] = useState({
    carregando: true,
    individual: null,
    familia: null,
    ativo: null,
  });

  const carregar = useCallback(async () => {
    try {
      const [individual, familia, ativo] = await Promise.all([
        espacoIndividual(),
        buscarFamilia(),
        espacoAtivo(),
      ]);
      // Saiu da Família que estava em uso (em outro aparelho, por exemplo)
      if (ativo !== individual && ativo !== familia?.id) {
        await escolherEspaco(individual);
        return;
      }
      setEstado({ carregando: false, individual, familia, ativo });
    } catch (err) {
      console.error(err);
      setEstado((e) => ({ ...e, carregando: false }));
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    const recarregar = () => ativo && carregar();
    recarregar();
    window.addEventListener("familia-mudou", recarregar);
    window.addEventListener("espaco-ativo", recarregar);
    return () => {
      ativo = false;
      window.removeEventListener("familia-mudou", recarregar);
      window.removeEventListener("espaco-ativo", recarregar);
    };
  }, [carregar]);

  return {
    ...estado,
    naFamilia: !!estado.familia && estado.ativo === estado.familia.id,
    escolher: escolherEspaco,
  };
}
