export default function Esqueleto({ className = "h-5 w-24" }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block max-w-full animate-pulse rounded-md bg-gray-200 align-middle ${className}`}
    />
  );
}
