// Rótulo, o campo (children) e uma dica opcional embaixo. O campo usa a
// classe "campo" (theme/tailwind.css) ou o Seletor.
export default function Campo({ label, dica, className = "", children }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className="text-sm font-medium text-grafite">{label}</span>
      {children}
      {dica && <span className="text-xs text-muda">{dica}</span>}
    </div>
  );
}
