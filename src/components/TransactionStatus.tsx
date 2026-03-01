import { CheckCircle2, Clock, Loader2, XCircle, ExternalLink, ArrowRight } from "lucide-react";
import { ChainIcon } from "./ChainIcon";
import { TokenIcon } from "./TokenIcon";
import { Button } from "./ui/button";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";

export type TransactionStep = "pending" | "processing" | "completed" | "failed";

interface Step {
  id: string;
  label: string;
  chain: "tron" | "ethereum" | "bsc";
  status: TransactionStep;
  txHash?: string;
  timestamp?: string;
}

interface TransactionStatusProps {
  steps: Step[];
  fromToken: string;
  toToken: string;
  amount: string;
  estimatedOutput: string;
  onClose?: () => void;
  className?: string;
}

const stepIcons = {
  pending: Clock,
  processing: Loader2,
  completed: CheckCircle2,
  failed: XCircle,
};

const stepColors = {
  pending: "text-muted-foreground",
  processing: "text-primary",
  completed: "text-green-500",
  failed: "text-destructive",
};

export const TransactionStatus = ({
  steps,
  fromToken,
  toToken,
  amount,
  estimatedOutput,
  onClose,
  className,
}: TransactionStatusProps) => {
  const { t } = useLanguage();

  const getExplorerUrl = (chain: string, txHash: string) => {
    switch (chain) {
      case "tron":
        return `https://tronscan.org/#/transaction/${txHash}`;
      case "ethereum":
        return `https://etherscan.io/tx/${txHash}`;
      case "bsc":
        return `https://bscscan.com/tx/${txHash}`;
      default:
        return "#";
    }
  };

  const allCompleted = steps.every(s => s.status === "completed");
  const hasFailed = steps.some(s => s.status === "failed");

  return (
    <div className={cn("glass rounded-2xl p-6 shadow-[var(--shadow-card)]", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">{t('transactionStatus')}</h3>
        {(allCompleted || hasFailed) && (
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('close')}
          </Button>
        )}
      </div>

      {/* Amount Summary */}
      <div className="flex items-center justify-center gap-4 mb-6 p-4 bg-secondary/30 rounded-xl">
        <div className="flex items-center gap-2">
          <TokenIcon token="usdt" className="w-8 h-8" />
          <div>
            <div className="text-lg font-semibold">{amount}</div>
            <div className="text-xs text-muted-foreground">{fromToken}</div>
          </div>
        </div>
        <ArrowRight className="w-5 h-5 text-muted-foreground" />
        <div className="flex items-center gap-2">
          <TokenIcon token={toToken.toLowerCase().includes("usdc") ? "usdc" : "usdt"} className="w-8 h-8" />
          <div>
            <div className="text-lg font-semibold">{estimatedOutput}</div>
            <div className="text-xs text-muted-foreground">{toToken}</div>
          </div>
        </div>
      </div>

      {/* Steps */}
      <div className="space-y-1">
        {steps.map((step, index) => {
          const Icon = stepIcons[step.status];
          const isLast = index === steps.length - 1;

          return (
            <div key={step.id}>
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-secondary/30 transition-colors">
                <div className={cn(
                  "mt-0.5 p-1.5 rounded-lg",
                  step.status === "completed" ? "bg-green-500/10" :
                  step.status === "failed" ? "bg-destructive/10" :
                  step.status === "processing" ? "bg-primary/10" : "bg-secondary"
                )}>
                  <Icon className={cn(
                    "w-4 h-4",
                    stepColors[step.status],
                    step.status === "processing" && "animate-spin"
                  )} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{step.label}</span>
                    <ChainIcon chain={step.chain} className="w-4 h-4" />
                  </div>
                  
                  {step.txHash && (
                    <a
                      href={getExplorerUrl(step.chain, step.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"
                    >
                      {t('viewOnExplorer')}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  {step.timestamp && (
                    <div className="text-xs text-muted-foreground mt-1">
                      {step.timestamp}
                    </div>
                  )}
                </div>

                <div className={cn(
                  "text-xs px-2 py-1 rounded-full",
                  step.status === "completed" ? "bg-green-500/10 text-green-500" :
                  step.status === "failed" ? "bg-destructive/10 text-destructive" :
                  step.status === "processing" ? "bg-primary/10 text-primary" :
                  "bg-secondary text-muted-foreground"
                )}>
                  {step.status === "processing" ? t('processingStatus') :
                   step.status === "completed" ? t('done') :
                   step.status === "failed" ? t('failed') : t('pending')}
                </div>
              </div>

              {!isLast && (
                <div className="ml-[22px] h-4 w-px bg-border" />
              )}
            </div>
          );
        })}
      </div>

      {/* Success Message */}
      {allCompleted && (
        <div className="mt-4 p-4 bg-green-500/10 border border-green-500/20 rounded-xl">
          <div className="flex items-center gap-2 text-green-500 font-medium mb-1">
            <CheckCircle2 className="w-5 h-5" />
            {t('transactionCompleted')}
          </div>
          <p className="text-sm text-muted-foreground">
            {t('transactionCompletedDesc')}
          </p>
        </div>
      )}

      {/* Failed Message */}
      {hasFailed && (
        <div className="mt-4 p-4 bg-destructive/10 border border-destructive/20 rounded-xl">
          <div className="flex items-center gap-2 text-destructive font-medium mb-1">
            <XCircle className="w-5 h-5" />
            {t('transactionFailed')}
          </div>
          <p className="text-sm text-muted-foreground mb-3">
            {t('transactionFailedDesc')}
          </p>
          <Button variant="outline" size="sm">
            {t('contactSupport')}
          </Button>
        </div>
      )}
    </div>
  );
};

