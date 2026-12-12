import Input from "./input";

// Campo dos 6 números do app autenticador: teclado numérico no celular e
// preenchimento automático do código, quando o aparelho oferece
export default function CampoCodigo({ label = "Código do app autenticador", ...props }) {
  return (
    <Input
      label={label}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={7}
      placeholder="123456"
      {...props}
    />
  );
}
