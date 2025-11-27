import { ChainIcon } from "./ChainIcon";
import { TokenIcon } from "./TokenIcon";
import { useLanguage } from "@/hooks/useLanguage";
import { ArrowRight, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface RouteVisualizationProps {
  route: "ethereum" | "bsc";
  className?: string;
}

export const RouteVisualization = ({ route, className }: RouteVisualizationProps) => {
  const { t } = useLanguage();
  
  const steps = route === "ethereum" 
    ? [
        { chain: "tron" as const, token: "usdt" as const, labelKey: "tron" as const },
        { chain: "ethereum" as const, token: "usdt" as const, labelKey: "bridge" as const },
        { chain: "ethereum" as const, token: "usdc" as const, label: "Swap" },
      ]
    : [
        { chain: "tron" as const, token: "usdt" as const, labelKey: "tron" as const },
        { chain: "bsc" as const, token: "usdt" as const, labelKey: "bsc" as const },
      ];

  return (
    <div className={cn("glass rounded-xl p-6", className)}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-muted-foreground">{t('bridge')}</span>
        <div className="flex items-center gap-1 text-primary text-sm">
          <Zap className="w-4 h-4" />
          <span>cBridge</span>
        </div>
      </div>
      
      <div className="flex items-center justify-between gap-2">
        {steps.map((step, index) => (
          <div key={index} className="flex items-center gap-2">
            <div className="flex flex-col items-center gap-2">
              <div className="relative">
                <div className="w-14 h-14 rounded-full bg-secondary flex items-center justify-center border border-border">
                  <ChainIcon chain={step.chain} className="w-8 h-8" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-card border border-border flex items-center justify-center">
                  <TokenIcon token={step.token} className="w-4 h-4" />
                </div>
              </div>
              <span className="text-xs text-muted-foreground">
                {'labelKey' in step ? t(step.labelKey) : step.label}
              </span>
            </div>
            
            {index < steps.length - 1 && (
              <div className="flex items-center gap-1 px-2">
                <div className="w-2 h-2 rounded-full bg-primary/50 animate-flow" />
                <div className="w-2 h-2 rounded-full bg-primary/50 animate-flow" style={{ animationDelay: "0.2s" }} />
                <div className="w-2 h-2 rounded-full bg-primary/50 animate-flow" style={{ animationDelay: "0.4s" }} />
                <ArrowRight className="w-4 h-4 text-primary" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
