import { useState } from "react";
import { Header } from "@/components/Header";
import { SwapCard } from "@/components/SwapCard";
import { MobileSwapMode } from "@/components/MobileSwapMode";
import { TransferModeSwap } from "@/components/TransferModeSwap";
import { useLanguage } from "@/hooks/useLanguage";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

type WalletInfo = { type: "tron" | "evm" | null; address: string | null; chain: string };
type SwapMode = "dapp" | "transfer";

const MobileSwap = () => {
  const { t } = useLanguage();
  const [wallet, setWallet] = useState<WalletInfo>({ type: null, address: null, chain: "" });
  const [mode, setMode] = useState<SwapMode>("dapp");

  return (
    <div className="min-h-screen bg-background">
      <Header onWalletChange={setWallet} />
      
      <main className="container mx-auto px-4 pt-20 pb-8">
        {/* Back Link - Mobile Only */}
        <Link 
          to="/" 
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4 md:hidden"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('backToHome')}
        </Link>

        {/* Title */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold mb-2">{t('mobileSwapTitle')}</h1>
          <p className="text-sm text-muted-foreground">{t('mobileSwapSubtitle')}</p>
        </div>

        {/* Mode Selector */}
        <MobileSwapMode selectedMode={mode} onModeChange={setMode} />

        {/* Swap Interface */}
        <div className={mode === "dapp" ? "" : "glass rounded-2xl p-4 md:p-6 shadow-[var(--shadow-card)]"}>
          {mode === "dapp" ? (
            <SwapCard walletAddress={wallet.address} />
          ) : (
            <TransferModeSwap />
          )}
        </div>

        {/* Instructions */}
        <div className="mt-6 space-y-4">
          {mode === "dapp" ? (
            <div className="bg-secondary/30 rounded-xl p-4">
              <h3 className="font-medium mb-2">{t('dappInstructionsTitle')}</h3>
              <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
                <li>{t('dappInstruction1')}</li>
                <li>{t('dappInstruction2')}</li>
                <li>{t('dappInstruction3')}</li>
                <li>{t('dappInstruction4')}</li>
              </ol>
            </div>
          ) : (
            <div className="bg-secondary/30 rounded-xl p-4">
              <h3 className="font-medium mb-2">{t('transferInstructionsTitle')}</h3>
              <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
                <li>{t('transferInstruction1')}</li>
                <li>{t('transferInstruction2')}</li>
                <li>{t('transferInstruction3')}</li>
                <li>{t('transferInstruction4')}</li>
              </ol>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default MobileSwap;
