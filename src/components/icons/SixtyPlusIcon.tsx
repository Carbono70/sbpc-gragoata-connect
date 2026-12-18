import type { SVGProps } from "react";

type Props = Omit<SVGProps<SVGSVGElement>, "size"> & {
  size?: number;
  strokeWidth?: number;
};

/**
 * Selo "60+" para identificar pessoa idosa (Estatuto do Idoso).
 * API compatível com ícones lucide. Usa currentColor para acompanhar o realce.
 */
export function SixtyPlusIcon({
  size = 24,
  strokeWidth = 2,
  ...rest
}: Props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      <circle cx="12" cy="12" r="10" />
      <text
        x="12"
        y="12"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        stroke="none"
        fontFamily="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
        fontWeight="800"
        fontSize="9"
        letterSpacing="-0.5"
      >
        60+
      </text>
    </svg>
  );
}

export default SixtyPlusIcon;
