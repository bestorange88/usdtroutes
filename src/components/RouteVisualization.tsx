import { ChainIcon } from "./ChainIcon";
import { TokenIcon } from "./TokenIcon";
import { useLanguage } from "@/hooks/useLanguage";
import { ArrowRight, Zap, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RouteHop } from "@/lib/cbridge";

interface RouteVisualizationProps {
  route: "ethereum" | "bsc";
  routeHops?: RouteHop[];
  estimatedTime?: number;
  intermediaryChain?: string | null;
  className?: string;
}

// Map hop types to display info
const getHopDisplay = (hop: RouteHop) => {
  const chainMap: Record<string, "tron" | "ethereum" | "bsc"> = {
    tron: "tron",
    ethereum: "ethereum",
    bsc: "bsc",
  };
  
  const tokenMap: Record<string, "usdt" | "usdc"> = {
    USDT: "usdt",
    USDC: "usdc",
  };

  return {
    chain: chainMap[hop.toChain] || "ethereum",
    token: tokenMap[hop.toToken] || "usdt",
    label: hop.type === 'deposit' ? 'Deposit' :
           hop.type === 'cbridge' ? 'Bridge' :
           hop.type === 'swap' ? 'Swap' :
           'Transfer',
  };
};

// Default static routes when no dynamic route provided
const getDefaultSteps = (route: "ethereum" | "bsc") => {
  return route === "ethereum" 
    ? [
        { chain: "tron" as const, token: "usdt" as const, label: "TRON" },
        { chain: "bsc" as const, token: "usdt" as const, label: "BSC (Bridge)" },
        { chain: "ethereum" as const, token: "usdt" as const, label: "Bridge" },
        { chain: "ethereum" as const, token: "usdc" as const, label: "Swap" },
      ]
    : [
        { chain: "tron" as const, token: "usdt" as const, label: "TRON" },
        { chain: "bsc" as const, token: "usdt" as const, label: "BSC" },
      ];
};

export const RouteVisualization = ({ 
  route, 
  routeHops, 
  estimatedTime,
  intermediaryChain,
  className 
}: RouteVisualizationProps) => {
  const { t } = useLanguage();
  
  // Use dynamic route hops if provided, otherwise use default
  const steps = routeHops && routeHops.length > 0
    ? routeHops.map(hop => getHopDisplay(hop))
    : getDefaultSteps(route);

  // Determine bridge provider text
  const bridgeProvider = routeHops?.some(h => h.type === 'cbridge') 
    ? 'cBridge' 
    : intermediaryChain 
      ? 'Platform + cBridge' 
      : 'Platform';

  return (
    <div className={cn("glass rounded-xl p-4 md:p-6", className)}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-muted-foreground">{t('bridge')}</span>
        <div className="flex items-center gap-3">
          {estimatedTime && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>~{estimatedTime} {t('minutes')}</span>
            </div>
          )}
          <div className="flex items-center gap-1 text-primary text-sm">
            <Zap className="w-4 h-4" />
            <span>{bridgeProvider}</span>
          </div>
        </div>
      </div>
      
      {/* Show intermediary chain badge if applicable */}
      {intermediaryChain && (
        <div className="mb-3 flex items-center gap-2">
          <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full">
            via {intermediaryChain.toUpperCase()}
          </span>
        </div>
      )}
      
      <div className="flex items-center justify-between gap-1 md:gap-2 overflow-x-auto pb-2">
        {steps.map((step, index) => (
          <div key={index} className="flex items-center gap-1 md:gap-2 flex-shrink-0">
            <div className="flex flex-col items-center gap-1 md:gap-2">
              <div className="relative">
                <div className="w-10 h-10 md:w-14 md:h-14 rounded-full bg-secondary flex items-center justify-center border border-border">
                  <ChainIcon chain={step.chain} className="w-6 h-6 md:w-8 md:h-8" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-5 h-5 md:w-6 md:h-6 rounded-full bg-card border border-border flex items-center justify-center">
                  <TokenIcon token={step.token} className="w-3 h-3 md:w-4 md:h-4" />
                </div>
              </div>
              <span className="text-[10px] md:text-xs text-muted-foreground text-center max-w-[60px] truncate">
                {step.label}
              </span>
            </div>
            
            {index < steps.length - 1 && (
              <div className="flex items-center gap-0.5 md:gap-1 px-1">
                <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-primary/50 animate-flow" />
                <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-primary/50 animate-flow" style={{ animationDelay: "0.2s" }} />
                <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-primary/50 animate-flow" style={{ animationDelay: "0.4s" }} />
                <ArrowRight className="w-3 h-3 md:w-4 md:h-4 text-primary" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
