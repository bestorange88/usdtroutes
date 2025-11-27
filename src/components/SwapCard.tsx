import { useState } from "react";
import { Button } from "./ui/button";
import { ChainIcon } from "./ChainIcon";
import { TokenIcon } from "./TokenIcon";
import { RouteVisualization } from "./RouteVisualization";
import { ArrowDown, ChevronDown, Wallet, Info, Clock, Percent } from "lucide-react";
import { cn } from "@/lib/utils";

type DestinationChain = "ethereum" | "bsc";

export const SwapCard = () => {
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState<DestinationChain>("ethereum");
  const [showChainSelect, setShowChainSelect] = useState(false);

  const estimatedOutput = amount ? (parseFloat(amount) * 0.997).toFixed(2) : "0.00";
  const fee = amount ? (parseFloat(amount) * 0.003).toFixed(4) : "0.00";

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="glass rounded-2xl p-6 shadow-[var(--shadow-card)]">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold">Cross-Chain Swap</h2>
          <Button variant="ghost" size="icon" className="text-muted-foreground">
            <Info className="w-5 h-5" />
          </Button>
        </div>

        {/* From Section */}
        <div className="bg-secondary/50 rounded-xl p-4 mb-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">From</span>
            <span className="text-sm text-muted-foreground">Balance: 10,000.00</span>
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
            <span className="text-sm text-muted-foreground">To</span>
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
                      <div className="font-medium">Ethereum</div>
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
                      <div className="font-medium">BNB Chain</div>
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

        {/* Info Row */}
        <div className="space-y-2 mb-6">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Percent className="w-4 h-4" />
              <span>Total Fee</span>
            </div>
            <span className="text-foreground">{fee} USDT (~0.3%)</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="w-4 h-4" />
              <span>Est. Time</span>
            </div>
            <span className="text-foreground">{destination === "ethereum" ? "~5 min" : "~2 min"}</span>
          </div>
        </div>

        {/* CTA Button */}
        <Button variant="gradient" size="xl" className="w-full">
          <Wallet className="w-5 h-5" />
          Connect Wallet
        </Button>
      </div>
    </div>
  );
};
