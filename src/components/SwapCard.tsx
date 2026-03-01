import { useState } from "react";
import { Button } from "./ui/button";
import { ChainIcon } from "./ChainIcon";
import { TokenIcon } from "./TokenIcon";
import { RouteVisualization } from "./RouteVisualization";
import { DestinationAddress } from "./DestinationAddress";
import { TransactionStatus } from "./TransactionStatus";
import { useLanguage } from "@/hooks/useLanguage";
import { useOrderTracking } from "@/hooks/useOrderTracking";
import { useBridgeEstimate } from "@/hooks/useBridgeEstimate";
import { useTronLink } from "@/hooks/useTronLink";
import { api } from "@/lib/api";
import { CHAIN_CONFIG, TRON_ROUTER_ADDRESS } from "@/lib/cbridge";
import { ArrowDown, ChevronDown, Wallet, Info, Clock, Percent, AlertTriangle, Loader2, RefreshCw } from "lucide-react";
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
  const [swapStep, setSwapStep] = useState<'idle' | 'approving' | 'transferring' | 'bridging'>('idle');
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);

  const { order, steps } = useOrderTracking(currentOrderId);
  const tronLink = useTronLink();
  
  // Get real-time bridge estimate
  const { fees, isLoading: isEstimating, error: estimateError, refetch: refetchEstimate } = useBridgeEstimate(
    amount,
    'tron',
    destination,
    'USDT'
  );

  // Display values
  const platformFee = fees.platformFee.toFixed(4);
  const bridgeFee = fees.bridgeFee.toFixed(4);
  const estimatedOutput = fees.netAmount.toFixed(2);
  const totalFee = fees.totalFee.toFixed(4);

  const handleRiskCheck = (level: RiskLevel, canProceed: boolean) => {
    setAddressRisk({ level, canProceed });
  };

  // Check USDT balance
  const hasEnoughBalance = tronLink.usdtBalance 
    ? parseFloat(tronLink.usdtBalance) >= parseFloat(amount || '0') 
    : true;

  const canSwap = walletAddress && 
    amount && 
    parseFloat(amount) > 0 && 
    destinationAddress && 
    addressRisk?.canProceed !== false &&
    hasEnoughBalance;

  const handleSwap = async () => {
    if (!canSwap || !walletAddress) {
      if (!walletAddress) {
        toast.error(t('walletRequired'));
      }
      return;
    }

    if (!hasEnoughBalance) {
      toast.error(t('insufficientBalance'));
      return;
    }
    
    setIsSwapping(true);
    setSwapStep('idle');

    try {
      // Step 1: Create order in backend
      const result = await api.createOrder({
        userWalletAddress: walletAddress,
        destinationChain: destination,
        destinationAddress,
        amount: parseFloat(amount),
        destinationToken: destination === "ethereum" ? "USDC" : "USDT",
      });
      
      if (!result.success || !result.order) {
        toast.error(t('orderFailed'), { description: result.error });
        setIsSwapping(false);
        return;
      }

      const orderId = result.order.id;
      setCurrentOrderId(orderId);
      toast.success(t('orderCreated'), { description: t('orderCreatedDesc') });

      // Step 2: Execute on-chain transaction (platform fee + bridge)
      setSwapStep('transferring');
      toast.info(t('confirmTransaction'), { description: t('confirmTransactionDesc') });

      const destinationChainId = CHAIN_CONFIG[destination].chainId;
      
      // Execute cross-chain transfer via the deployed TronRouter contract
      // The TronRouter handles: USDT approval → platform fee deduction → cBridge transfer
      const txResult = await tronLink.executeCrossChainTransfer(
        TRON_ROUTER_ADDRESS,
        parseFloat(amount),
        destinationAddress,
        destinationChainId
      );

      if (txResult) {
        toast.success(t('transactionSubmitted'), { 
          description: t('transactionSubmittedDesc') 
        });
        
        // Update order with deposit tx hash
        // The backend will track bridge status automatically
      }

    } catch (error: any) {
      console.error('Swap error:', error);
      toast.error(t('transactionFailed'), { description: error.message });
    } finally {
      setIsSwapping(false);
      setSwapStep('idle');
    }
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
            <span className={cn(
              "text-sm",
              !hasEnoughBalance && amount ? "text-destructive" : "text-muted-foreground"
            )}>
              {t('balanceLabel')}: {tronLink.usdtBalance || '0.00'} USDT
            </span>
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
        <RouteVisualization 
          route={destination} 
          routeHops={fees.netAmount > 0 ? undefined : undefined}
          estimatedTime={fees.netAmount > 0 ? (destination === "ethereum" ? 8 : 3) : undefined}
          intermediaryChain={destination === "ethereum" ? "bsc" : null}
          className="mb-4" 
        />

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
            <div className="flex items-center gap-2">
              <span className="text-foreground">{bridgeFee} USDT</span>
              {isEstimating && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
              <button 
                onClick={() => refetchEstimate()} 
                className="text-muted-foreground hover:text-foreground transition-colors"
                disabled={isEstimating}
              >
                <RefreshCw className={cn("w-3 h-3", isEstimating && "animate-spin")} />
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between text-sm border-t border-border pt-2">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Percent className="w-4 h-4" />
              <span>{t('totalFee')}</span>
            </div>
            <span className="text-foreground font-medium">{totalFee} USDT</span>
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

        {/* Insufficient Balance Warning */}
        {!hasEnoughBalance && amount && parseFloat(amount) > 0 && (
          <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>{t('insufficientBalance')}</span>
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
              {swapStep === 'transferring' ? t('confirmTransaction') : t('processing')}
            </>
          ) : addressRisk?.level === "blocked" ? (
            <>
              <AlertTriangle className="w-5 h-5" />
              {t('addressBlocked')}
            </>
          ) : !hasEnoughBalance && amount && parseFloat(amount) > 0 ? (
            <>
              <AlertTriangle className="w-5 h-5" />
              {t('insufficientBalance')}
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
