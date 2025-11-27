import { useRealtimeOrder } from "@/hooks/useRealtimeOrder";
import { useLanguage } from "@/hooks/useLanguage";
import { CheckCircle, Clock, Loader2, XCircle, ArrowRight, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { ChainIcon } from "./ChainIcon";

type ChainType = "tron" | "ethereum" | "bsc";

interface OrderStatusTrackerProps {
  orderId: string;
  className?: string;
}

const statusConfig: Record<string, { icon: typeof Clock; color: string; bg: string; animate?: boolean }> = {
  pending: { icon: Clock, color: "text-muted-foreground", bg: "bg-muted" },
  deposited: { icon: Loader2, color: "text-primary", bg: "bg-primary/10", animate: true },
  bridging: { icon: Loader2, color: "text-primary", bg: "bg-primary/10", animate: true },
  swapping: { icon: Loader2, color: "text-primary", bg: "bg-primary/10", animate: true },
  completed: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10" },
  failed: { icon: XCircle, color: "text-destructive", bg: "bg-destructive/10" },
  refunded: { icon: CheckCircle, color: "text-yellow-500", bg: "bg-yellow-500/10" },
};

const stepStatusConfig: Record<string, { icon: typeof Clock; color: string; bg: string; animate?: boolean }> = {
  pending: { icon: Clock, color: "text-muted-foreground", bg: "bg-muted/50" },
  processing: { icon: Loader2, color: "text-primary", bg: "bg-primary/10", animate: true },
  completed: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10" },
  failed: { icon: XCircle, color: "text-destructive", bg: "bg-destructive/10" },
};

const getExplorerUrl = (chain: string, txHash: string): string => {
  const explorers: Record<string, string> = {
    tron: `https://tronscan.org/#/transaction/${txHash}`,
    ethereum: `https://etherscan.io/tx/${txHash}`,
    bsc: `https://bscscan.com/tx/${txHash}`,
  };
  return explorers[chain] || "#";
};

export const OrderStatusTracker = ({ orderId, className }: OrderStatusTrackerProps) => {
  const { t } = useLanguage();
  const { order, steps, isLoading, error } = useRealtimeOrder(orderId);

  if (isLoading) {
    return (
      <div className={cn("flex items-center justify-center py-8", className)}>
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className={cn("text-center py-8 text-muted-foreground", className)}>
        {error || t('orderNotFound')}
      </div>
    );
  }

  const status = order.status as keyof typeof statusConfig;
  const config = statusConfig[status] || statusConfig.pending;
  const StatusIcon = config.icon;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Current Status */}
      <div className={cn("rounded-xl p-4", config.bg)}>
        <div className="flex items-center gap-3">
          <StatusIcon className={cn("w-6 h-6", config.color, config.animate && "animate-spin")} />
          <div className="flex-1">
            <div className={cn("font-semibold", config.color)}>
              {t(`status_${status}`)}
            </div>
            <div className="text-xs text-muted-foreground">
              {t('orderId')}: {orderId.slice(0, 8)}...
            </div>
          </div>
        </div>
      </div>

      {/* Transaction Summary */}
      <div className="bg-secondary/50 rounded-xl p-3">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <ChainIcon chain={order.sourceChain as ChainType} className="w-4 h-4" />
            <span>{order.amount} {order.sourceToken}</span>
          </div>
          <ArrowRight className="w-4 h-4 text-muted-foreground" />
          <div className="flex items-center gap-2">
            <ChainIcon chain={order.destinationChain as ChainType} className="w-4 h-4" />
            <span>{order.estimatedOutput?.toFixed(2)} {order.destinationToken}</span>
          </div>
        </div>
      </div>

      {/* Steps Progress */}
      <div className="space-y-2">
        <div className="text-sm font-medium text-muted-foreground">{t('progress')}</div>
        <div className="space-y-1">
          {steps.map((step, index) => {
            const stepStatus = step.status as keyof typeof stepStatusConfig;
            const stepConfig = stepStatusConfig[stepStatus] || stepStatusConfig.pending;
            const StepIcon = stepConfig.icon;
            
            return (
              <div
                key={step.id}
                className={cn(
                  "flex items-center gap-3 p-2.5 rounded-lg transition-colors",
                  stepConfig.bg
                )}
              >
                <div className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center",
                  stepConfig.bg
                )}>
                  <StepIcon className={cn(
                    "w-4 h-4",
                    stepConfig.color,
                    stepConfig.animate && "animate-spin"
                  )} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {t(`step_${step.stepName.toLowerCase().replace(/\s+/g, '_')}`) || step.stepName}
                    </span>
                    <ChainIcon chain={step.chain as ChainType} className="w-3 h-3 flex-shrink-0" />
                  </div>
                  {step.txHash && (
                    <a
                      href={getExplorerUrl(step.chain, step.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline flex items-center gap-1"
                    >
                      {step.txHash.slice(0, 8)}...{step.txHash.slice(-6)}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {step.completedAt && (
                  <span className="text-xs text-muted-foreground flex-shrink-0">
                    {new Date(step.completedAt).toLocaleTimeString()}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Error Message */}
      {order.errorMessage && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-3">
          <div className="text-sm text-destructive">{order.errorMessage}</div>
        </div>
      )}

      {/* Final Output */}
      {order.status === 'completed' && order.actualOutput && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-3">
          <div className="text-sm text-green-600">
            {t('received')}: {order.actualOutput} {order.destinationToken}
          </div>
        </div>
      )}
    </div>
  );
};