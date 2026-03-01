import { useState, useEffect } from "react";
import { useAccount, useConnect, useDisconnect, useBalance } from "wagmi";
import { Button } from "./ui/button";
import { ChainIcon } from "./ChainIcon";
import { useTronLink } from "@/hooks/useTronLink";
import { useLanguage } from "@/hooks/useLanguage";
import { Wallet, ChevronDown, LogOut, Copy, Check, ExternalLink, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type WalletType = "tron" | "evm" | null;

interface WalletConnectProps {
  onWalletChange?: (wallet: { type: WalletType; address: string | null; chain: string }) => void;
  className?: string;
}

export const WalletConnect = ({ onWalletChange, className }: WalletConnectProps) => {
  const { t } = useLanguage();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showWalletMenu, setShowWalletMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeWallet, setActiveWallet] = useState<WalletType>(null);

  // EVM wallet hooks
  const { address: evmAddress, isConnected: evmConnected, chain } = useAccount();
  const { connect, connectors, isPending: evmConnecting } = useConnect();
  const { disconnect: evmDisconnect } = useDisconnect();
  const { data: evmBalance } = useBalance({ address: evmAddress });

  // TRON wallet hook
  const tronWallet = useTronLink();

  // Determine which wallet is active
  const isConnected = (activeWallet === "tron" && tronWallet.isConnected) || 
                      (activeWallet === "evm" && evmConnected);
  
  const currentAddress = activeWallet === "tron" ? tronWallet.address : evmAddress;
  const currentChain = activeWallet === "tron" ? "tron" : 
                       chain?.id === 56 ? "bsc" : "ethereum";

  // Notify parent of wallet changes
  useEffect(() => {
    onWalletChange?.({
      type: activeWallet,
      address: currentAddress || null,
      chain: currentChain,
    });
  }, [activeWallet, currentAddress, currentChain, onWalletChange]);

  const truncateAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const handleConnectTron = async () => {
    const success = await tronWallet.connect();
    if (success) {
      setActiveWallet("tron");
      setShowDropdown(false);
    }
  };

  const handleConnectEVM = async (connectorIndex: number) => {
    const connector = connectors[connectorIndex];
    if (connector) {
      connect({ connector });
      setActiveWallet("evm");
      setShowDropdown(false);
    }
  };

  const handleDisconnect = () => {
    if (activeWallet === "tron") {
      tronWallet.disconnect();
    } else {
      evmDisconnect();
    }
    setActiveWallet(null);
    setShowWalletMenu(false);
  };

  const handleCopyAddress = () => {
    if (currentAddress) {
      navigator.clipboard.writeText(currentAddress);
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

  const getBalance = () => {
    if (activeWallet === "tron") {
      const trxBalance = tronWallet.balance ? `${tronWallet.balance} TRX` : "0 TRX";
      const usdtBalance = tronWallet.usdtBalance ? `${tronWallet.usdtBalance} USDT` : "0 USDT";
      return `${usdtBalance} / ${trxBalance}`;
    }
    if (evmBalance) {
      const formatted = (Number(evmBalance.value) / Math.pow(10, evmBalance.decimals)).toFixed(4);
      return `${formatted} ${evmBalance.symbol}`;
    }
    return "0";
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.wallet-dropdown')) {
        setShowDropdown(false);
        setShowWalletMenu(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  if (isConnected && currentAddress) {
    return (
      <div className={cn("relative wallet-dropdown", className)}>
        <button
          onClick={(e) => { e.stopPropagation(); setShowWalletMenu(!showWalletMenu); }}
          className="flex items-center gap-2 bg-secondary/50 backdrop-blur-md border border-border rounded-lg px-4 py-2 hover:bg-secondary/70 transition-colors"
        >
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <ChainIcon chain={currentChain as any} className="w-4 h-4" />
          <span className="text-sm font-medium">{truncateAddress(currentAddress)}</span>
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </button>

        {showWalletMenu && (
          <div className="absolute top-full right-0 mt-2 w-72 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-50">
            <div className="p-4 border-b border-border">
              <div className="flex items-center gap-2 mb-2">
                <ChainIcon chain={currentChain as any} />
                <span className="font-medium capitalize">{currentChain}</span>
                <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                  {activeWallet === "tron" ? "TronLink" : "MetaMask"}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                <span className="font-mono">{truncateAddress(currentAddress)}</span>
                <button onClick={handleCopyAddress} className="hover:text-foreground transition-colors">
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </button>
                <a
                  href={getExplorerUrl(currentChain, currentAddress)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
              <div className="text-sm">
                <span className="text-muted-foreground">{t('balance')}: </span>
                <span className="font-medium">{getBalance()}</span>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              className="w-full flex items-center gap-2 px-4 py-3 hover:bg-secondary transition-colors text-destructive"
            >
              <LogOut className="w-4 h-4" />
              <span>{t('disconnect')}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  const isConnecting = tronWallet.isConnecting || evmConnecting;

  return (
    <div className={cn("relative wallet-dropdown", className)}>
      <Button
        variant="gradient"
        onClick={(e) => { e.stopPropagation(); setShowDropdown(!showDropdown); }}
        disabled={isConnecting}
        className="gap-2"
      >
        {isConnecting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            {t('connecting')}
          </>
        ) : (
          <>
            <Wallet className="w-4 h-4" />
            {t('connectWallet')}
            <ChevronDown className="w-4 h-4" />
          </>
        )}
      </Button>

      {showDropdown && (
        <div className="absolute top-full right-0 mt-2 w-80 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-50">
          <div className="p-3 border-b border-border">
            <span className="text-sm text-muted-foreground">{t('selectWallet')}</span>
          </div>
          
          {/* TronLink */}
          <button
            onClick={handleConnectTron}
            disabled={tronWallet.isConnecting}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors disabled:opacity-50"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FF0013]/10 flex items-center justify-center">
              <ChainIcon chain="tron" className="w-6 h-6" />
            </div>
            <div className="text-left flex-1">
              <div className="font-medium">TronLink</div>
              <div className="text-xs text-muted-foreground">
                {tronWallet.isInstalled ? t('connectTronWallet') : t('installTronLink')}
              </div>
            </div>
            {tronWallet.isConnecting && <Loader2 className="w-4 h-4 animate-spin" />}
          </button>

          {/* MetaMask / Injected */}
          {connectors.map((connector, index) => (
            <button
              key={connector.uid}
              onClick={() => handleConnectEVM(index)}
              disabled={evmConnecting}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors disabled:opacity-50 border-t border-border"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F6851B]/10 flex items-center justify-center">
                {connector.name === 'WalletConnect' ? (
                  <Wallet className="w-5 h-5 text-primary" />
                ) : (
                  <svg className="w-6 h-6" viewBox="0 0 40 40" fill="none">
                    <path d="M37.5 20.5L20 3L2.5 20.5L20 13L37.5 20.5Z" fill="#E17726"/>
                    <path d="M20 13L2.5 20.5L20 37L37.5 20.5L20 13Z" fill="#E27625"/>
                    <path d="M20 23L10 18.5L20 37L30 18.5L20 23Z" fill="#D5BFB2"/>
                  </svg>
                )}
              </div>
              <div className="text-left flex-1">
                <div className="font-medium">{connector.name}</div>
                <div className="text-xs text-muted-foreground">
                  {connector.name === 'WalletConnect' ? t('scanWithMobile') : t('connectEthBsc')}
                </div>
              </div>
            </button>
          ))}

          {/* Error message */}
          {tronWallet.error && (
            <div className="px-4 py-2 bg-destructive/10 text-destructive text-xs">
              {tronWallet.error}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
