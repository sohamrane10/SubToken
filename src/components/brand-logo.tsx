interface BrandLogoProps {
  className?: string;
  size?: number;
}

export function BrandLogo({ className = "", size = 28 }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="14" fill="#09090B" />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="12.5"
        stroke="#27272A"
        strokeWidth="3"
      />
      <path
        d="M18 22C18 18.6863 20.6863 16 24 16H46V24H26V29H40C43.3137 29 46 31.6863 46 35V42C46 45.3137 43.3137 48 40 48H18V40H38V37H24C20.6863 37 18 34.3137 18 31V22Z"
        fill="#FFFFFF"
      />
      <path d="M36 16H46V24H36V16Z" fill="#3B82F6" />
      <path d="M18 40H28V48H18V40Z" fill="#3B82F6" />
    </svg>
  );
}
