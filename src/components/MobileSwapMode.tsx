import { useState } from "react";
import { Wallet, QrCode, ArrowRight } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/useLanguage";

type SwapMode = "dapp" | "transfer";

interface MobileSwapModeProps {
  selectedMode: SwapMode;
  onModeChange: (mode: SwapMode) => void;
}

export const MobileSwapMode = ({ selectedMode, onModeChange }: MobileSwapModeProps) => {
  const { t } = useLanguage();

  const modes = [
    {
      id: "dapp" as SwapMode,
      icon: Wallet,
      title: t('dappBrowserMode'),
      description: t('dappBrowserDesc'),
    },
    {
      id: "transfer" as SwapMode,
      icon: QrCode,
      title: t('transferMode'),
      description: t('transferModeDesc'),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 mb-6">
      {modes.map((mode) => (
        <button
          key={mode.id}
          onClick={() => onModeChange(mode.id)}
          className={cn(
            "flex flex-col items-center p-4 rounded-xl border-2 transition-all",
            selectedMode === mode.id
              ? "border-primary bg-primary/5"
              : "border-border bg-secondary/30 hover:border-primary/50"
          )}
        >
          <mode.icon className={cn(
            "w-8 h-8 mb-2",
            selectedMode === mode.id ? "text-primary" : "text-muted-foreground"
          )} />
          <span className={cn(
            "text-sm font-medium text-center",
            selectedMode === mode.id ? "text-primary" : "text-foreground"
          )}>
            {mode.title}
          </span>
          <span className="text-xs text-muted-foreground text-center mt-1 line-clamp-2">
            {mode.description}
          </span>
        </button>
      ))}
    </div>
  );
};
