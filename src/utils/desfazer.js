import { avisar } from "./avisos";

// Aviso de algo que acabou de ir para a Lixeira (supabase/lixeira.sql), com
// o botão que traz de volta: restaurar() tira da Lixeira e recarregar() relê
// a tela. rotulo e feito trocam o texto do botão e o do aviso depois dele.
export function avisarComDesfazer(
  texto,
  restaurar,
  recarregar,
  { rotulo = "Desfazer", feito = "Exclusão desfeita" } = {},
) {
  avisar(texto, {
    acao: {
      rotulo,
      executar: async () => {
        await restaurar();
        avisar(feito);
        recarregar();
      },
    },
  });
}
