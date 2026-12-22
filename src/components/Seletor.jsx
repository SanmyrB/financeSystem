import { ChevronDown } from "lucide-react";

// Select com a mesma cara dos inputs do projeto (classe "campo"), com a seta
// desenhada no lugar da nativa do navegador e a borda que acende no hover.
export default function Seletor({ className = "", children, ...props }) {
  return (
    <div className={`relative min-w-0 ${className}`}>
      <select
        {...props}
        className="campo cursor-pointer appearance-none truncate pr-9 transition hover:border-ardosia disabled:cursor-not-allowed"
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muda"
      />
    </div>
  );
}
