import { useState } from "react";
import { Button } from "./ui/button";
import { ChainIcon } from "./ChainIcon";
import { TokenIcon } from "./TokenIcon";
import { RouteVisualization } from "./RouteVisualization";
import { DestinationAddress } from "./DestinationAddress";
import { TransactionStatus } from "./TransactionStatus";
import { useLanguage } from "@/hooks/useLanguage";
import { useOrderTracking } from "@/hooks/useOrderTracking";
import { api } from "@/lib/api";
import { ArrowDown, ChevronDown, Wallet, Info, Clock, Percent, AlertTriangle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { RiskLevel } from "./AddressRiskAlert";

type DestinationChain = "ethereum" | "bsc";

interface SwapCardProps {
  walletAddress?: string | null;
}

export const SwapCard = ({ walletAddress }: SwapCardProps) => {
  const { t } = useLanguage();
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState<DestinationChain>("ethereum");
  const [showChainSelect, setShowChainSelect] = useState(false);
  const [destinationAddress, setDestinationAddress] = useState("");
  const [addressRisk, setAddressRisk] = useState<{ level: RiskLevel; canProceed: boolean } | null>(null);
  const [isSwapping, setIsSwapping] = useState(false);
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);

  const { order, steps } = useOrderTracking(currentOrderId);

  // Fee calculations
  const platformFeeRate = 0.03; // 3% platform fee
  const bridgeFeeRate = 0.003; // 0.3% bridge/swap fee
  const platformFee = amount ? (parseFloat(amount) * platformFeeRate).toFixed(4) : "0.00";
  const bridgeFee = amount ? (parseFloat(amount) * bridgeFeeRate).toFixed(4) : "0.00";
  const totalFeeRate = platformFeeRate + bridgeFeeRate;
  const estimatedOutput = amount ? (parseFloat(amount) * (1 - totalFeeRate)).toFixed(2) : "0.00";

  const handleRiskCheck = (level: RiskLevel, canProceed: boolean) => {
    setAddressRisk({ level, canProceed });
  };

  const canSwap = walletAddress && amount && parseFloat(amount) > 0 && destinationAddress && addressRisk?.canProceed !== false;

  const handleSwap = async () => {
    if (!canSwap || !walletAddress) {
      if (!walletAddress) {
        toast.error(t('walletRequired'));
      }
      return;
    }
    
    setIsSwapping(true);
    
    const result = await api.createOrder({
      userWalletAddress: walletAddress,
      destinationChain: destination,
      destinationAddress,
      amount: parseFloat(amount),
      destinationToken: destination === "ethereum" ? "USDC" : "USDT",
    });
    
    if (result.success && result.order) {
      setCurrentOrderId(result.order.id);
      toast.success(t('orderCreated'), { description: t('orderCreatedDesc') });
    } else {
      toast.error(t('orderFailed'), { description: result.error });
    }
    
    setIsSwapping(false);
  };

  const handleCloseStatus = () => {
    setCurrentOrderId(null);
    setAmount("");
    setDestinationAddress("");
    setAddressRisk(null);
  };

  // Show transaction status if there's an active order
  if (currentOrderId && order) {
    const transactionSteps = steps.map(step => ({
      id: step.id,
      label: step.stepName,
      chain: step.chain as "tron" | "ethereum" | "bsc",
      status: step.status === "completed" ? "completed" as const : 
              step.status === "failed" ? "failed" as const :
              step.status === "processing" ? "processing" as const : "pending" as const,
      txHash: step.txHash,
      timestamp: step.completedAt ? new Date(step.completedAt).toLocaleString() : undefined,
    }));

    return (
      <div className="w-full max-w-lg mx-auto">
        <TransactionStatus
          steps={transactionSteps}
          fromToken="USDT (TRC20)"
          toToken={`${order.destinationToken} (${destination === "ethereum" ? "ERC20" : "BEP20"})`}
          amount={order.amount.toString()}
          estimatedOutput={order.estimatedOutput?.toString() || estimatedOutput}
          onClose={handleCloseStatus}
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="glass rounded-2xl p-6 shadow-[var(--shadow-card)]">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold">{t('crossChainSwap')}</h2>
          <Button variant="ghost" size="icon" className="text-muted-foreground">
            <Info className="w-5 h-5" />
          </Button>
        </div>

        {/* From Section */}
        <div className="bg-secondary/50 rounded-xl p-4 mb-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">{t('from')}</span>
            <span className="text-sm text-muted-foreground">{t('balanceLabel')}: 10,000.00</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="flex-1 bg-transparent text-3xl font-medium outline-none placeholder:text-muted-foreground/50"
            />
            <div className="flex items-center gap-2 bg-secondary rounded-lg px-3 py-2">
              <TokenIcon token="usdt" />
              <span className="font-medium">USDT</span>
              <div className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                <ChainIcon chain="tron" className="w-3 h-3" />
                TRC20
              </div>
            </div>
          </div>
        </div>

        {/* Arrow */}
        <div className="flex justify-center -my-3 relative z-10">
          <div className="w-10 h-10 rounded-xl bg-secondary border border-border flex items-center justify-center">
            <ArrowDown className="w-5 h-5 text-muted-foreground" />
          </div>
        </div>

        {/* To Section */}
        <div className="bg-secondary/50 rounded-xl p-4 mt-2 mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">{t('to')}</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 text-3xl font-medium text-foreground/80">
              {estimatedOutput}
            </div>
            <div className="relative">
              <button
                onClick={() => setShowChainSelect(!showChainSelect)}
                className="flex items-center gap-2 bg-secondary rounded-lg px-3 py-2 hover:bg-secondary/80 transition-colors"
              >
                <TokenIcon token={destination === "ethereum" ? "usdc" : "usdt"} />
                <span className="font-medium">{destination === "ethereum" ? "USDC" : "USDT"}</span>
                <div className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                  <ChainIcon chain={destination} className="w-3 h-3" />
                  {destination === "ethereum" ? "ERC20" : "BEP20"}
                </div>
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              </button>

              {showChainSelect && (
                <div className="absolute top-full right-0 mt-2 w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden z-20">
                  <button
                    onClick={() => { setDestination("ethereum"); setShowChainSelect(false); }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors",
                      destination === "ethereum" && "bg-secondary"
                    )}
                  >
                    <ChainIcon chain="ethereum" />
                    <div className="text-left">
                      <div className="font-medium">{t('ethereum')}</div>
                      <div className="text-xs text-muted-foreground">USDC (ERC20)</div>
                    </div>
                  </button>
                  <button
                    onClick={() => { setDestination("bsc"); setShowChainSelect(false); }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors",
                      destination === "bsc" && "bg-secondary"
                    )}
                  >
                    <ChainIcon chain="bsc" />
                    <div className="text-left">
                      <div className="font-medium">{t('bsc')}</div>
                      <div className="text-xs text-muted-foreground">USDT (BEP20)</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Route Visualization */}
        <RouteVisualization route={destination} className="mb-4" />

        {/* Destination Address */}
        <DestinationAddress
          chain={destination}
          value={destinationAddress}
          onChange={setDestinationAddress}
          onRiskCheck={handleRiskCheck}
          className="mb-4"
        />

        {/* Info Row */}
        <div className="space-y-2 mb-6">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Percent className="w-4 h-4" />
              <span>{t('platformFee')}</span>
            </div>
            <span className="text-foreground">{platformFee} USDT (3%)</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Percent className="w-4 h-4" />
              <span>{t('bridgeFee')}</span>
            </div>
            <span className="text-foreground">{bridgeFee} USDT (0.3%)</span>
          </div>
          <div className="flex items-center justify-between text-sm border-t border-border pt-2">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Percent className="w-4 h-4" />
              <span>{t('totalFee')}</span>
            </div>
            <span className="text-foreground font-medium">{(parseFloat(platformFee) + parseFloat(bridgeFee)).toFixed(4)} USDT (3.3%)</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="w-4 h-4" />
              <span>{t('estTime')}</span>
            </div>
            <span className="text-foreground">~{destination === "ethereum" ? "5" : "2"} {t('minutes')}</span>
          </div>
        </div>

        {/* Risk Warning */}
        {addressRisk?.level === "blocked" && (
          <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>{t('transactionBlockedDesc')}</span>
          </div>
        )}

        {/* CTA Button */}
        <Button 
          variant="gradient" 
          size="xl" 
          className="w-full"
          disabled={!canSwap || isSwapping}
          onClick={handleSwap}
        >
          {isSwapping ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              {t('processing')}
            </>
          ) : addressRisk?.level === "blocked" ? (
            <>
              <AlertTriangle className="w-5 h-5" />
              {t('addressBlocked')}
            </>
          ) : !destinationAddress ? (
            <>
              <Wallet className="w-5 h-5" />
              {t('enterDestination')}
            </>
          ) : (
            <>
              <Wallet className="w-5 h-5" />
              {t('startSwap')}
            </>
          )}
        </Button>
      </div>
    </div>
  );
};
