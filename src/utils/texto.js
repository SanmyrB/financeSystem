// Pedaços de texto que várias telas montam do mesmo jeito.

// ["Ana", "Bia", "Caio"] -> "Ana, Bia e Caio"
export const juntarNomes = (nomes) =>
  nomes.length < 2
    ? (nomes[0] ?? "")
    : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;

// (3, "compra", "compras") -> "3 compras"
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// "dezembro de 2026" -> "Dezembro de 2026"
export const maiuscula = (texto) =>
  texto.charAt(0).toUpperCase() + texto.slice(1);

// Nome do cadastro do login. services/perfil.js (salvarNome) o mantém igual
// ao da tabela perfis, então a tela lê daqui sem ir ao banco.
export const nomeDaSessao = (session) =>
  String(session?.user?.user_metadata?.Complete_Name ?? "").trim();

// "Ana Maria Souza" -> "Ana"
export const primeiroNome = (nome) => nome.split(/\s+/)[0];

// O nome da pessoa: o da tabela perfis ou, sem ele, o do cadastro do login
export const nomeDoPerfil = (perfil, usuario) =>
  perfil?.nome ?? usuario?.user_metadata?.Complete_Name ?? "";

// "Água Fria" -> "agua fria": para buscar sem ligar para acento e maiúscula
export const semAcento = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Nome para comparar: sem acento, sem maiúscula e com os espaços juntados.
// "Luz e Água " e "luz e agua" são o mesmo nome.
export const normalizar = (texto) =>
  semAcento(texto).replace(/\s+/g, " ").trim();
