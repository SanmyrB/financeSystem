import { ChevronDown } from "lucide-react";

// Select com a mesma cara dos inputs do projeto (sem a seta nativa do navegador).
export default function Seletor({ className = "", children, ...props }) {
  return (
    <div className={`relative min-w-0 ${className}`}>
      <select
        {...props}
        className="h-11 w-full cursor-pointer appearance-none truncate rounded-lg border border-gray-200 bg-superficie pl-3.5 pr-9 text-grafite transition hover:border-ardosia focus:outline-none focus:ring-4 focus:ring-celeste/60 disabled:cursor-not-allowed disabled:opacity-50"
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
