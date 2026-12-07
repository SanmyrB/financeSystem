// Lê o extrato em PDF no navegador. O arquivo não sai do computador:
// só o resultado (os movimentos) é gravado quando a pessoa conclui.
// O pdf.js é carregado só aqui, quando alguém escolhe um arquivo.
import { itensDaPagina, lerExtrato } from "../utils/extrato";

const LIMITE_MB = 10;

export async function lerExtratoPdf(arquivo) {
  if (!/\.pdf$/i.test(arquivo.name) && arquivo.type !== "application/pdf")
    throw new Error("Escolha um arquivo PDF.");
  if (arquivo.size > LIMITE_MB * 1024 * 1024)
    throw new Error(`O arquivo passa de ${LIMITE_MB} MB.`);

  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  // No pdf.js 6 quem libera a memória é a tarefa de carregamento
  // (o documento não tem mais destroy())
  const tarefa = pdfjs.getDocument({
    data: new Uint8Array(await arquivo.arrayBuffer()),
    isEvalSupported: false,
  });
  let doc;
  try {
    doc = await tarefa.promise;
  } catch (err) {
    tarefa.destroy();
    if (err?.name === "PasswordException")
      throw new Error(
        "Este PDF tem senha. Baixe o extrato sem senha no app do banco.",
        { cause: err },
      );
    throw new Error("Não foi possível abrir este PDF.", { cause: err });
  }

  try {
    const paginas = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pagina = await doc.getPage(n);
      const altura = pagina.getViewport({ scale: 1 }).height;
      paginas.push(itensDaPagina(await pagina.getTextContent(), altura));
    }
    return { ...lerExtrato(paginas), arquivo: arquivo.name };
  } finally {
    tarefa.destroy();
  }
}
