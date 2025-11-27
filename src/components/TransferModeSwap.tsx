import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { ChainIcon } from "./ChainIcon";
import { TokenIcon } from "./TokenIcon";
import { QRCodeDisplay } from "./QRCodeDisplay";
import { useLanguage } from "@/hooks/useLanguage";
import { useBridgeEstimate } from "@/hooks/useBridgeEstimate";
import { api } from "@/lib/api";
import { ArrowDown, ChevronDown, Info, Clock, Percent, Loader2, RefreshCw, AlertTriangle, CheckCircle } from "lucide-react";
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
        userWalletAddress: PLATFORM_DEPOSIT_ADDRESS, // Using platform address as placeholder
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

  if (orderCreated) {
    return (
      <div className={cn("space-y-6", className)}>
        {/* Success Header */}
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-2">{t('orderReady')}</h3>
          <p className="text-sm text-muted-foreground">{t('transferInstructions')}</p>
        </div>

        {/* Transfer Amount */}
        <div className="bg-secondary/50 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">{t('transferAmount')}</span>
            <span className="text-sm font-mono text-muted-foreground">#{orderId?.slice(0, 8)}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-3xl font-bold text-primary">{amount}</span>
            <div className="flex items-center gap-2 bg-secondary rounded-lg px-3 py-2">
              <TokenIcon token="usdt" />
              <span className="font-medium">USDT</span>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">TRC20</span>
            </div>
          </div>
        </div>

        {/* QR Code */}
        <QRCodeDisplay
          address={PLATFORM_DEPOSIT_ADDRESS}
          chain="TRON"
          token="USDT (TRC20)"
        />

        {/* Expected Output */}
        <div className="bg-secondary/50 rounded-xl p-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-muted-foreground">{t('youWillReceive')}</span>
            <span className="font-medium">{estimatedOutput} {destination === "ethereum" ? "USDC" : "USDT"}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t('toAddress')}</span>
            <span className="font-mono text-xs truncate max-w-[180px]">{destinationAddress}</span>
          </div>
        </div>

        {/* New Order Button */}
        <Button variant="outline" className="w-full" onClick={handleReset}>
          {t('createNewOrder')}
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Amount Input */}
      <div className="bg-secondary/50 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted-foreground">{t('transferAmount')}</span>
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
      <div className="flex justify-center -my-1">
        <div className="w-10 h-10 rounded-xl bg-secondary border border-border flex items-center justify-center">
          <ArrowDown className="w-5 h-5 text-muted-foreground" />
        </div>
      </div>

      {/* Output */}
      <div className="bg-secondary/50 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted-foreground">{t('youWillReceive')}</span>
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

      {/* Destination Address */}
      <div className="bg-secondary/50 rounded-xl p-4">
        <label className="text-sm text-muted-foreground mb-2 block">{t('receiveAddress')}</label>
        <input
          type="text"
          value={destinationAddress}
          onChange={(e) => setDestinationAddress(e.target.value)}
          placeholder={destination === "ethereum" ? "0x..." : "0x..."}
          className="w-full bg-transparent text-sm font-mono outline-none placeholder:text-muted-foreground/50"
        />
      </div>

      {/* Fees */}
      <div className="space-y-2 px-1">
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
          <span className="text-muted-foreground">{t('totalFee')}</span>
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

      {/* Create Order Button */}
      <Button
        variant="gradient"
        size="xl"
        className="w-full"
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
