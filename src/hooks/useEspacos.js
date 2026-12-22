import { useCallback, useEffect, useState } from "react";
import {
  conferirEspacoAtivo,
  espacoAtivo,
  espacoIndividual,
  escolherEspaco,
} from "../services/espacoAtivo";
import { buscarFamilia } from "../services/familia";
import { EVENTOS, ouvirEvento } from "../utils/eventos";

// Espaços da pessoa: o individual ("Eu"), a Família (se houver) e qual
// está em uso. Atualiza sozinho quando a Família muda (criar, entrar,
// sair, renomear) ou quando o espaço em uso é trocado.
// { carregando, erro, individual, familia, ativo, naFamilia, escolher }
// erro: o da última leitura (os espaços lidos antes continuam valendo)
export default function useEspacos() {
  const [estado, setEstado] = useState({
    carregando: true,
    erro: null,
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
      // Saiu da Família que estava em uso (em outro aparelho, por exemplo):
      // a troca para o individual avisa EVENTOS.espacoAtivo, que recarrega
      if (await conferirEspacoAtivo(familia ? [familia.id] : [])) return;
      setEstado({ carregando: false, erro: null, individual, familia, ativo });
    } catch (err) {
      console.error(err);
      setEstado((e) => ({ ...e, carregando: false, erro: err }));
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    const recarregar = () => ativo && carregar();
    recarregar();
    const pararFamilia = ouvirEvento(EVENTOS.familiaMudou, recarregar);
    const pararEspaco = ouvirEvento(EVENTOS.espacoAtivo, recarregar);
    return () => {
      ativo = false;
      pararFamilia();
      pararEspaco();
    };
  }, [carregar]);

  return {
    ...estado,
    naFamilia: !!estado.familia && estado.ativo === estado.familia.id,
    escolher: escolherEspaco,
  };
}
