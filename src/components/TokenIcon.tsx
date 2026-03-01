import { cn } from "@/lib/utils";

interface TokenIconProps {
  token: "usdt" | "usdc";
  className?: string;
}

export const TokenIcon = ({ token, className }: TokenIconProps) => {
  if (token === "usdt") {
    return (
      <svg viewBox="0 0 32 32" className={cn("w-6 h-6", className)}>
        <circle cx="16" cy="16" r="16" fill="#26A17B" />
        <path
          d="M17.922 17.383v-.002c-.11.008-.677.042-1.942.042-1.01 0-1.721-.03-1.971-.042v.003c-3.888-.171-6.79-.848-6.79-1.658 0-.809 2.902-1.486 6.79-1.66v2.644c.254.018.982.061 1.988.061 1.207 0 1.812-.05 1.925-.06v-2.643c3.88.173 6.775.85 6.775 1.658 0 .81-2.895 1.485-6.775 1.657m0-3.59v-2.366h5.414V7.819H8.595v3.608h5.414v2.365c-4.4.202-7.709 1.074-7.709 2.118 0 1.044 3.309 1.915 7.709 2.118v7.582h3.913v-7.584c4.393-.202 7.694-1.073 7.694-2.116 0-1.043-3.301-1.914-7.694-2.117"
          fill="#fff"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" className={cn("w-6 h-6", className)}>
      <circle cx="16" cy="16" r="16" fill="#2775CA" />
      <path
        d="M16 6C10.48 6 6 10.48 6 16s4.48 10 10 10 10-4.48 10-10S21.52 6 16 6zm3.5 14.5c0 1.38-1.12 2.5-2.5 2.5h-2c-1.38 0-2.5-1.12-2.5-2.5v-9c0-1.38 1.12-2.5 2.5-2.5h2c1.38 0 2.5 1.12 2.5 2.5v9z"
        fill="#fff"
      />
      <text x="16" y="18" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="bold">$</text>
    </svg>
  );
};
