import { useId, type SVGAttributes } from "react";

type Props = Omit<SVGAttributes<SVGSVGElement>, "children"> & {
  size?: number;
  strokeWidth?: number;
};

/**
 * Símbolo do infinito (∞) associado à neurodiversidade, com traço em degradê
 * arco-íris. API compatível com ícones lucide (size, strokeWidth, className)
 * para funcionar como drop-in em listas de ícones.
 *
 * O gradiente vive dentro do próprio <svg> (com id único via useId) para que
 * `stroke="url(#...)"` funcione de forma confiável em Safari/Firefox mesmo
 * com várias instâncias na mesma página.
 */
export function NeurodivergentInfinityIcon({
  size = 24,
  strokeWidth = 2,
  className,
  style,
  ...rest
}: Props) {
  const gradientId = `nd-rainbow-${useId().replace(/:/g, "")}`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={`url(#${gradientId})`}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden={rest["aria-hidden"] ?? true}
      {...rest}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="24" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e40303" />
          <stop offset="20%" stopColor="#ff8c00" />
          <stop offset="40%" stopColor="#ffed00" />
          <stop offset="60%" stopColor="#008026" />
          <stop offset="80%" stopColor="#004dff" />
          <stop offset="100%" stopColor="#750787" />
        </linearGradient>
      </defs>
      {/* Path do ícone `Infinity` da Lucide */}
      <path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z" />
    </svg>
  );
}

export default NeurodivergentInfinityIcon;
