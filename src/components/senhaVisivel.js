// Campo de senha que dá para mostrar (components/CampoSenha.jsx). Num grupo
// de campos (senha nova e a confirmação), cada Input usa
// type={tipoDaSenha(mostrar)} e className={SEM_OLHO}, e uma caixa só,
// CaixaMostrarSenha com "Mostrar senhas", fica embaixo do último.

// Esconde o olho que o Edge põe no campo (theme/tailwind.css): a caixa é o
// jeito de ver a senha em todo navegador
export const SEM_OLHO = "sem-olho";

export const tipoDaSenha = (mostrar) => (mostrar ? "text" : "password");
