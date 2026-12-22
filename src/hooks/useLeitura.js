import { useEffect, useState } from "react";

// ---------------------------------------------------------------------
// Dados de uma leitura com cache (services/cache.js) para a tela:
// - o que já está no cache aparece na hora (ler.agora), sem esqueleto;
// - argumentos novos (outro mês) mostram o que o cache tiver deles, ou o
//   esqueleto até chegar;
// - versao nova (depois de salvar) busca de novo sem esqueleto;
// - erro: os dados de outros argumentos não ficam na tela; dados volta a
//   vazio e erro traz o erro (para mensagemDoErro).
//
// ler: comCache, derivada ou juntas. args: texto e número (vão para a
// chave como JSON). vazio: o que devolver sem dados (de preferência uma
// constante, para não mudar a cada desenho).
// Devolve { dados, esperando, erro }.
// ---------------------------------------------------------------------
export default function useLeitura(ler, args, { versao = 0, vazio } = {}) {
  const chave = JSON.stringify(args);
  const [estado, setEstado] = useState(() => doCache(ler, chave));
  if (estado.ler !== ler || estado.chave !== chave) setEstado(doCache(ler, chave));

  useEffect(() => {
    let ativo = true;
    ler(...JSON.parse(chave)).then(
      (dados) => ativo && setEstado({ ler, chave, dados, erro: null, chegou: true }),
      (erro) => {
        console.error(erro);
        if (!ativo) return;
        setEstado((e) => ({
          ler,
          chave,
          dados: e.ler === ler && e.chave === chave ? e.dados : undefined,
          erro,
          chegou: true,
        }));
      },
    );
    return () => {
      ativo = false;
    };
  }, [ler, chave, versao]);

  return {
    dados: estado.dados ?? vazio,
    esperando: !estado.chegou,
    erro: estado.erro,
  };
}

function doCache(ler, chave) {
  const dados = ler.agora?.(...JSON.parse(chave));
  return { ler, chave, dados, erro: null, chegou: dados !== undefined };
}
