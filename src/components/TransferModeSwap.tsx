import { useState } from "react";
import { Button } from "./ui/button";
import { ChainIcon } from "./ChainIcon";
import { TokenIcon } from "./TokenIcon";
import { QRCodeDisplay } from "./QRCodeDisplay";
import { OrderStatusTracker } from "./OrderStatusTracker";
import { useLanguage } from "@/hooks/useLanguage";
import { useBridgeEstimate } from "@/hooks/useBridgeEstimate";
import { api } from "@/lib/api";
import { ArrowDown, ChevronDown, Clock, Percent, Loader2, RefreshCw, CheckCircle, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type DestinationChain = "ethereum" | "bsc";

// Platform deposit address for receiving USDT
const PLATFORM_DEPOSIT_ADDRESS = "TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj";

interface TransferModeSwapProps {
  className?: string;
}

export const TransferModeSwap = ({ className }: TransferModeSwapProps) => {
  const { t } = useLanguage();
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState<DestinationChain>("ethereum");
  const [showChainSelect, setShowChainSelect] = useState(false);
  const [destinationAddress, setDestinationAddress] = useState("");
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [orderCreated, setOrderCreated] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);

  const { fees, isLoading: isEstimating, refetch: refetchEstimate } = useBridgeEstimate(
    amount,
    'tron',
    destination,
    'USDT'
  );

  const platformFee = fees.platformFee.toFixed(4);
  const bridgeFee = fees.bridgeFee.toFixed(4);
  const estimatedOutput = fees.netAmount.toFixed(2);
  const totalFee = fees.totalFee.toFixed(4);

  const canCreateOrder = amount && parseFloat(amount) > 0 && destinationAddress;

  const validateDestinationAddress = (address: string): boolean => {
    if (destination === "ethereum") {
      return /^0x[a-fA-F0-9]{40}$/.test(address);
    } else if (destination === "bsc") {
      return /^0x[a-fA-F0-9]{40}$/.test(address);
    }
    return false;
  };

  const handleCreateOrder = async () => {
    if (!canCreateOrder) return;

    if (!validateDestinationAddress(destinationAddress)) {
      toast.error(t('invalidAddress'));
      return;
    }

    setIsCreatingOrder(true);

    try {
      const result = await api.createOrder({
        userWalletAddress: destinationAddress, // Use the user's destination wallet address for order tracking
        destinationChain: destination,
        destinationAddress,
        amount: parseFloat(amount),
        destinationToken: destination === "ethereum" ? "USDC" : "USDT",
      });

      if (result.success && result.order) {
        setOrderId(result.order.id);
        setOrderCreated(true);
        toast.success(t('orderCreated'), { description: t('transferToComplete') });
      } else {
        toast.error(t('orderFailed'), { description: result.error });
      }
    } catch (error: any) {
      toast.error(t('orderFailed'), { description: error.message });
    } finally {
      setIsCreatingOrder(false);
    }
  };

  const handleReset = () => {
    setOrderCreated(false);
    setOrderId(null);
    setAmount("");
    setDestinationAddress("");
  };

  const [showStatus, setShowStatus] = useState(true);

  if (orderCreated && orderId) {
    return (
      <div className={cn("space-y-4", className)}>
        {/* Success Header */}
        <div className="text-center">
          <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
            <CheckCircle className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
          </div>
          <h3 className="text-base sm:text-lg font-semibold mb-1">{t('orderReady')}</h3>
          <p className="text-xs sm:text-sm text-muted-foreground">{t('transferInstructions')}</p>
        </div>

        {/* Transfer Amount */}
        <div className="bg-secondary/50 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm text-muted-foreground">{t('transferAmount')}</span>
            <span className="text-xs font-mono text-muted-foreground">#{orderId.slice(0, 8)}</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <span className="text-2xl sm:text-3xl font-bold text-primary">{amount}</span>
            <div className="flex items-center gap-1.5 sm:gap-2 bg-secondary rounded-lg px-2 sm:px-3 py-1.5 sm:py-2">
              <TokenIcon token="usdt" className="w-5 h-5 sm:w-6 sm:h-6" />
              <span className="text-sm sm:text-base font-medium">USDT</span>
              <span className="text-[10px] sm:text-xs text-muted-foreground bg-muted px-1.5 sm:px-2 py-0.5 rounded">TRC20</span>
            </div>
          </div>
        </div>

        {/* QR Code */}
        <QRCodeDisplay
          address={PLATFORM_DEPOSIT_ADDRESS}
          chain="TRON"
          token="USDT (TRC20)"
        />

        {/* Real-time Status Tracker */}
        <div className="space-y-2">
          <button
            onClick={() => setShowStatus(!showStatus)}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-full justify-between"
          >
            <span>{t('orderStatus')}</span>
            {showStatus ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
          {showStatus && <OrderStatusTracker orderId={orderId} />}
        </div>

        {/* Expected Output */}
        <div className="bg-secondary/50 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
            <span className="text-muted-foreground">{t('youWillReceive')}</span>
            <span className="font-medium">{estimatedOutput} {destination === "ethereum" ? "USDC" : "USDT"}</span>
          </div>
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-muted-foreground">{t('toAddress')}</span>
            <span className="font-mono text-[10px] sm:text-xs truncate max-w-[140px] sm:max-w-[180px]">{destinationAddress}</span>
          </div>
        </div>

        {/* New Order Button */}
        <Button variant="outline" className="w-full text-sm sm:text-base" onClick={handleReset}>
          {t('createNewOrder')}
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3 sm:space-y-4", className)}>
      {/* Amount Input */}
      <div className="bg-secondary/50 rounded-lg sm:rounded-xl p-3 sm:p-4">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <span className="text-xs sm:text-sm text-muted-foreground">{t('transferAmount')}</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="flex-1 bg-transparent text-2xl sm:text-3xl font-medium outline-none placeholder:text-muted-foreground/50 min-w-0"
          />
          <div className="flex items-center gap-1.5 sm:gap-2 bg-secondary rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 flex-shrink-0">
            <TokenIcon token="usdt" className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-sm sm:text-base font-medium">USDT</span>
            <div className="hidden xs:flex items-center gap-1 text-[10px] sm:text-xs text-muted-foreground bg-muted px-1.5 sm:px-2 py-0.5 rounded">
              <ChainIcon chain="tron" className="w-3 h-3" />
              TRC20
            </div>
          </div>
        </div>
      </div>

      {/* Arrow */}
      <div className="flex justify-center -my-0.5 sm:-my-1">
        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowDown className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
        </div>
      </div>

      {/* Output */}
      <div className="bg-secondary/50 rounded-lg sm:rounded-xl p-3 sm:p-4">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <span className="text-xs sm:text-sm text-muted-foreground">{t('youWillReceive')}</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex-1 text-2xl sm:text-3xl font-medium text-foreground/80 min-w-0 truncate">
            {estimatedOutput}
          </div>
          <div className="relative flex-shrink-0">
            <button
              onClick={() => setShowChainSelect(!showChainSelect)}
              className="flex items-center gap-1.5 sm:gap-2 bg-secondary rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 hover:bg-secondary/80 transition-colors"
            >
              <TokenIcon token={destination === "ethereum" ? "usdc" : "usdt"} className="w-5 h-5 sm:w-6 sm:h-6" />
              <span className="text-sm sm:text-base font-medium">{destination === "ethereum" ? "USDC" : "USDT"}</span>
              <div className="hidden xs:flex items-center gap-1 text-[10px] sm:text-xs text-muted-foreground bg-muted px-1.5 sm:px-2 py-0.5 rounded">
                <ChainIcon chain={destination} className="w-3 h-3" />
                {destination === "ethereum" ? "ERC20" : "BEP20"}
              </div>
              <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
            </button>

            {showChainSelect && (
              <div className="absolute top-full right-0 mt-2 w-48 sm:w-full bg-card border border-border rounded-lg sm:rounded-xl shadow-lg overflow-hidden z-20">
                <button
                  onClick={() => { setDestination("ethereum"); setShowChainSelect(false); }}
                  className={cn(
                    "w-full flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 hover:bg-secondary transition-colors",
                    destination === "ethereum" && "bg-secondary"
                  )}
                >
                  <ChainIcon chain="ethereum" className="w-5 h-5 sm:w-6 sm:h-6" />
                  <div className="text-left">
                    <div className="text-sm sm:text-base font-medium">{t('ethereum')}</div>
                    <div className="text-[10px] sm:text-xs text-muted-foreground">USDC (ERC20)</div>
                  </div>
                </button>
                <button
                  onClick={() => { setDestination("bsc"); setShowChainSelect(false); }}
                  className={cn(
                    "w-full flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 hover:bg-secondary transition-colors",
                    destination === "bsc" && "bg-secondary"
                  )}
                >
                  <ChainIcon chain="bsc" className="w-5 h-5 sm:w-6 sm:h-6" />
                  <div className="text-left">
                    <div className="text-sm sm:text-base font-medium">{t('bsc')}</div>
                    <div className="text-[10px] sm:text-xs text-muted-foreground">USDT (BEP20)</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Destination Address */}
      <div className="bg-secondary/50 rounded-lg sm:rounded-xl p-3 sm:p-4">
        <label className="text-xs sm:text-sm text-muted-foreground mb-1.5 sm:mb-2 block">{t('receiveAddress')}</label>
        <input
          type="text"
          value={destinationAddress}
          onChange={(e) => setDestinationAddress(e.target.value)}
          placeholder={destination === "ethereum" ? "0x..." : "0x..."}
          className="w-full bg-transparent text-xs sm:text-sm font-mono outline-none placeholder:text-muted-foreground/50"
        />
      </div>

      {/* Fees */}
      <div className="space-y-1.5 sm:space-y-2 px-1">
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground">
            <Percent className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{t('platformFee')}</span>
          </div>
          <span className="text-foreground">{platformFee} USDT (3%)</span>
        </div>
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground">
            <Percent className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{t('bridgeFee')}</span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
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
        <div className="flex items-center justify-between text-xs sm:text-sm border-t border-border pt-1.5 sm:pt-2">
          <span className="text-muted-foreground">{t('totalFee')}</span>
          <span className="text-foreground font-medium">{totalFee} USDT</span>
        </div>
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground">
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{t('estTime')}</span>
          </div>
          <span className="text-foreground">~{destination === "ethereum" ? "5" : "2"} {t('minutes')}</span>
        </div>
      </div>

      {/* Create Order Button */}
      <Button
        variant="gradient"
        size="xl"
        className="w-full text-sm sm:text-base"
        disabled={!canCreateOrder || isCreatingOrder}
        onClick={handleCreateOrder}
      >
        {isCreatingOrder ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {t('creatingOrder')}
          </>
        ) : (
          t('createOrderAndGetAddress')
        )}
      </Button>
    </div>
  );
};
