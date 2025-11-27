import { useState } from "react";
import { Header } from "@/components/Header";
import { useLanguage } from "@/hooks/useLanguage";
import { useWalletOrders } from "@/hooks/useOrderTracking";
import { ChainIcon } from "@/components/ChainIcon";
import { TokenIcon } from "@/components/TokenIcon";
import { Button } from "@/components/ui/button";
import { 
  Clock, CheckCircle2, XCircle, Loader2, ArrowRight, 
  ExternalLink, RefreshCw, Wallet, AlertTriangle 
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Order } from "@/lib/api";

type WalletInfo = { type: "tron" | "evm" | null; address: string | null; chain: string };

const statusConfig: Record<string, { icon: typeof Clock; color: string; bg: string; spin?: boolean }> = {
  pending: { icon: Clock, color: "text-yellow-500", bg: "bg-yellow-500/10" },
  deposited: { icon: Loader2, color: "text-blue-500", bg: "bg-blue-500/10", spin: true },
  bridging: { icon: Loader2, color: "text-primary", bg: "bg-primary/10", spin: true },
  swapping: { icon: Loader2, color: "text-primary", bg: "bg-primary/10", spin: true },
  completed: { icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10" },
  failed: { icon: XCircle, color: "text-destructive", bg: "bg-destructive/10" },
  refunded: { icon: AlertTriangle, color: "text-orange-500", bg: "bg-orange-500/10" },
};

const getExplorerUrl = (chain: string, txHash: string) => {
  switch (chain) {
    case "tron": return `https://tronscan.org/#/transaction/${txHash}`;
    case "ethereum": return `https://etherscan.io/tx/${txHash}`;
    case "bsc": return `https://bscscan.com/tx/${txHash}`;
    default: return "#";
  }
};

const OrderCard = ({ order }: { order: Order }) => {
  const { t } = useLanguage();
  const config = statusConfig[order.status as keyof typeof statusConfig] || statusConfig.pending;
  const StatusIcon = config.icon;

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  const truncateHash = (hash: string) => `${hash.slice(0, 8)}...${hash.slice(-6)}`;

  return (
    <div className="glass rounded-xl p-4 hover:bg-secondary/30 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={cn("p-2 rounded-lg", config.bg)}>
            <StatusIcon className={cn("w-5 h-5", config.color, config.spin && "animate-spin")} />
          </div>
          <div>
            <div className="font-medium">{order.amount} USDT</div>
            <div className="text-xs text-muted-foreground">{formatDate(order.createdAt)}</div>
          </div>
        </div>
        <div className={cn(
          "text-xs px-2 py-1 rounded-full capitalize",
          config.bg, config.color
        )}>
          {order.status}
        </div>
      </div>

      <div className="flex items-center gap-2 mb-3">
        <div className="flex items-center gap-1">
          <ChainIcon chain="tron" className="w-4 h-4" />
          <TokenIcon token="usdt" className="w-4 h-4" />
          <span className="text-sm">TRC20</span>
        </div>
        <ArrowRight className="w-4 h-4 text-muted-foreground" />
        <div className="flex items-center gap-1">
          <ChainIcon chain={order.destinationChain as any} className="w-4 h-4" />
          <TokenIcon token={order.destinationToken.toLowerCase().includes("usdc") ? "usdc" : "usdt"} className="w-4 h-4" />
          <span className="text-sm">{order.destinationToken}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mb-3">
        <div>
          <span>{t('destination')}: </span>
          <span className="font-mono">{truncateHash(order.destinationAddress)}</span>
        </div>
        {order.estimatedOutput && (
          <div>
            <span>Output: </span>
            <span>{order.estimatedOutput} {order.destinationToken}</span>
          </div>
        )}
      </div>

      {/* Transaction hashes */}
      <div className="flex flex-wrap gap-2">
        {order.depositTxHash && (
          <a
            href={getExplorerUrl("tron", order.depositTxHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary hover:underline flex items-center gap-1"
          >
            Deposit <ExternalLink className="w-3 h-3" />
          </a>
        )}
        {order.bridgeTxHash && (
          <a
            href={getExplorerUrl("tron", order.bridgeTxHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary hover:underline flex items-center gap-1"
          >
            Bridge <ExternalLink className="w-3 h-3" />
          </a>
        )}
        {order.finalTxHash && (
          <a
            href={getExplorerUrl(order.destinationChain, order.finalTxHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary hover:underline flex items-center gap-1"
          >
            Final <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {order.errorMessage && (
        <div className="mt-2 text-xs text-destructive bg-destructive/10 rounded p-2">
          {order.errorMessage}
        </div>
      )}
    </div>
  );
};

export default function History() {
  const { t } = useLanguage();
  const [wallet, setWallet] = useState<WalletInfo>({ type: null, address: null, chain: "" });
  const { orders, isLoading, error, refetch } = useWalletOrders(wallet.address);

  return (
    <div className="min-h-screen bg-background">
      <Header onWalletChange={setWallet} />
      
      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">{t('history')}</h1>
          {wallet.address && (
            <Button variant="ghost" size="sm" onClick={refetch} disabled={isLoading}>
              <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
            </Button>
          )}
        </div>

        {!wallet.address ? (
          <div className="glass rounded-2xl p-12 text-center">
            <Wallet className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">{t('connectWallet')}</h3>
            <p className="text-muted-foreground text-sm">
              Connect your wallet to view your transaction history
            </p>
          </div>
        ) : isLoading && orders.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="glass rounded-2xl p-6 text-center text-destructive">
            <XCircle className="w-8 h-8 mx-auto mb-2" />
            <p>{error}</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="glass rounded-2xl p-12 text-center">
            <Clock className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">No Transactions Yet</h3>
            <p className="text-muted-foreground text-sm">
              Your cross-chain transactions will appear here
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
