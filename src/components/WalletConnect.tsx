import { useState } from "react";
import { Button } from "./ui/button";
import { ChainIcon } from "./ChainIcon";
import { Wallet, ChevronDown, LogOut, Copy, Check, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface WalletState {
  isConnected: boolean;
  address: string;
  chain: "tron" | "ethereum" | "bsc";
}

interface WalletConnectProps {
  onConnect?: (wallet: WalletState) => void;
  onDisconnect?: () => void;
  className?: string;
}

export const WalletConnect = ({ onConnect, onDisconnect, className }: WalletConnectProps) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showWalletMenu, setShowWalletMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [wallet, setWallet] = useState<WalletState | null>(null);

  const truncateAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const handleConnectTron = async () => {
    // Mock TronLink connection - in production use TronWeb
    const mockAddress = "TXYZabc123...xyz789";
    const newWallet: WalletState = {
      isConnected: true,
      address: "TXYZabc123def456ghi789jkl012mno345xyz789",
      chain: "tron"
    };
    setWallet(newWallet);
    setShowDropdown(false);
    onConnect?.(newWallet);
  };

  const handleConnectEVM = async () => {
    // Mock MetaMask connection - in production use Wagmi/Web3Modal
    const newWallet: WalletState = {
      isConnected: true,
      address: "0x742d35Cc6634C0532925a3b844Bc9e7595f8a2d1",
      chain: "ethereum"
    };
    setWallet(newWallet);
    setShowDropdown(false);
    onConnect?.(newWallet);
  };

  const handleDisconnect = () => {
    setWallet(null);
    setShowWalletMenu(false);
    onDisconnect?.();
  };

  const handleCopyAddress = () => {
    if (wallet) {
      navigator.clipboard.writeText(wallet.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getExplorerUrl = (chain: string, address: string) => {
    switch (chain) {
      case "tron":
        return `https://tronscan.org/#/address/${address}`;
      case "ethereum":
        return `https://etherscan.io/address/${address}`;
      case "bsc":
        return `https://bscscan.com/address/${address}`;
      default:
        return "#";
    }
  };

  if (wallet?.isConnected) {
    return (
      <div className={cn("relative", className)}>
        <button
          onClick={() => setShowWalletMenu(!showWalletMenu)}
          className="flex items-center gap-2 bg-secondary/50 backdrop-blur-md border border-border rounded-lg px-4 py-2 hover:bg-secondary/70 transition-colors"
        >
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <ChainIcon chain={wallet.chain} className="w-4 h-4" />
          <span className="text-sm font-medium">{truncateAddress(wallet.address)}</span>
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </button>

        {showWalletMenu && (
          <div className="absolute top-full right-0 mt-2 w-64 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-50">
            <div className="p-4 border-b border-border">
              <div className="flex items-center gap-2 mb-2">
                <ChainIcon chain={wallet.chain} />
                <span className="font-medium capitalize">{wallet.chain}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="font-mono">{truncateAddress(wallet.address)}</span>
                <button onClick={handleCopyAddress} className="hover:text-foreground transition-colors">
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </button>
                <a
                  href={getExplorerUrl(wallet.chain, wallet.address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              className="w-full flex items-center gap-2 px-4 py-3 hover:bg-secondary transition-colors text-destructive"
            >
              <LogOut className="w-4 h-4" />
              <span>Disconnect</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      <Button
        variant="gradient"
        onClick={() => setShowDropdown(!showDropdown)}
        className="gap-2"
      >
        <Wallet className="w-4 h-4" />
        Connect Wallet
        <ChevronDown className="w-4 h-4" />
      </Button>

      {showDropdown && (
        <div className="absolute top-full right-0 mt-2 w-72 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-50">
          <div className="p-3 border-b border-border">
            <span className="text-sm text-muted-foreground">Select Wallet</span>
          </div>
          
          <button
            onClick={handleConnectTron}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FF0013]/10 flex items-center justify-center">
              <ChainIcon chain="tron" className="w-6 h-6" />
            </div>
            <div className="text-left">
              <div className="font-medium">TronLink</div>
              <div className="text-xs text-muted-foreground">Connect TRON Wallet</div>
            </div>
          </button>

          <button
            onClick={handleConnectEVM}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-[#F6851B]/10 flex items-center justify-center">
              <svg className="w-6 h-6" viewBox="0 0 40 40" fill="none">
                <path d="M37.5 20.5L20 3L2.5 20.5L20 13L37.5 20.5Z" fill="#E17726"/>
                <path d="M20 13L2.5 20.5L20 37L37.5 20.5L20 13Z" fill="#E27625"/>
                <path d="M20 23L10 18.5L20 37L30 18.5L20 23Z" fill="#D5BFB2"/>
              </svg>
            </div>
            <div className="text-left">
              <div className="font-medium">MetaMask</div>
              <div className="text-xs text-muted-foreground">Connect Ethereum / BSC</div>
            </div>
          </button>

          <button
            onClick={handleConnectEVM}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors border-t border-border"
          >
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-primary" />
            </div>
            <div className="text-left">
              <div className="font-medium">WalletConnect</div>
              <div className="text-xs text-muted-foreground">Scan with mobile wallet</div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
