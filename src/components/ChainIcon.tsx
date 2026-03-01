import { cn } from "@/lib/utils";

interface ChainIconProps {
  chain: "tron" | "ethereum" | "bsc";
  className?: string;
}

export const ChainIcon = ({ chain, className }: ChainIconProps) => {
  const icons = {
    tron: (
      <svg viewBox="0 0 32 32" className={cn("w-6 h-6", className)}>
        <circle cx="16" cy="16" r="16" className="fill-tron" />
        <path
          d="M21.932 9.913L7.5 7.257l7.595 19.112 10.583-12.894-3.746-3.562zm-.232 1.17l2.208 2.099-6.038 1.093 3.83-3.192zm-5.142 3.617l-6.818-1.024 6.524-3.143.294 4.167zm.683 1.024l-.013.014-2.42 4.156.168-5.013 2.265.843zm-.323 1.057l-2.24 3.852-1.4 2.406L8.618 9.42l8.3 7.361z"
          className="fill-background"
        />
      </svg>
    ),
    ethereum: (
      <svg viewBox="0 0 32 32" className={cn("w-6 h-6", className)}>
        <circle cx="16" cy="16" r="16" className="fill-ethereum" />
        <path d="M16 6l-6.5 10.5L16 20l6.5-3.5L16 6z" className="fill-background/80" />
        <path d="M16 6v14l6.5-3.5L16 6z" className="fill-background" />
        <path d="M16 21.5l-6.5-4L16 26l6.5-8.5-6.5 4z" className="fill-background/80" />
        <path d="M16 21.5V26l6.5-8.5-6.5 4z" className="fill-background" />
      </svg>
    ),
    bsc: (
      <svg viewBox="0 0 32 32" className={cn("w-6 h-6", className)}>
        <circle cx="16" cy="16" r="16" className="fill-bsc" />
        <path
          d="M16 6l2.5 2.5-5.5 5.5L16 16.5l3-2.5 2.5 2.5L16 22l-5.5-5.5L16 11l-2.5-2.5L16 6zm-6 10l2.5-2.5 2.5 2.5-2.5 2.5L10 16zm12 0l-2.5-2.5-2.5 2.5 2.5 2.5L22 16zM16 22l2.5 2.5L16 27l-2.5-2.5L16 22z"
          className="fill-background"
        />
      </svg>
    ),
  };

  return icons[chain];
};
