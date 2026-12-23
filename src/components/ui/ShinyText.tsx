/* Texto con un destello que lo cruza (.glint en index.css): una copia blanca, visible solo en la franja.
   Recortado a los costados: al pasar, la franja llegaba al doble del ancho del texto. */
export default function ShinyText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <span className={`relative inline-block overflow-x-clip text-[#8a8a94] ${className}`}>
      {text}
      <span className={`glint ${className}`} aria-hidden="true">
        <span className="block text-white">{text}</span>
      </span>
    </span>
  );
}
