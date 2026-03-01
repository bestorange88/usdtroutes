import { useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { SwapCard } from "@/components/SwapCard";
import { Stats } from "@/components/Stats";
import { Features } from "@/components/Features";
import { useLanguage } from "@/hooks/useLanguage";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Smartphone, ArrowRight } from "lucide-react";

type WalletInfo = { type: "tron" | "evm" | null; address: string | null; chain: string };

const Index = () => {
  const { t } = useLanguage();
  const isMobile = useIsMobile();
  const [wallet, setWallet] = useState<WalletInfo>({ type: null, address: null, chain: "" });

  return (
    <div className="min-h-screen">
      <Header onWalletChange={setWallet} />
      
      <main className="container mx-auto px-4 pt-20 sm:pt-24 pb-12 sm:pb-16">
        {/* Hero Section */}
        <section className="text-center mb-8 sm:mb-12">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold mb-3 sm:mb-4">
            <span className="text-gradient-primary">{t('heroTitle').split(' ')[0]}</span> {t('heroTitle').split(' ').slice(1).join(' ')}
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto mb-6 sm:mb-8 px-2">
            {t('heroSubtitle')}
          </p>
        </section>

        {/* Stats */}
        <section className="mb-8 sm:mb-12">
          <Stats />
        </section>

        {/* Swap Card - Desktop / Mobile CTA */}
        <section className="mb-12 sm:mb-16">
          {isMobile ? (
            /* Mobile: Show CTA to go to mobile swap page */
            <div className="glass rounded-2xl p-6 text-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Smartphone className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{t('mobileSwapTitle')}</h3>
              <p className="text-sm text-muted-foreground mb-6">{t('mobileSwapSubtitle')}</p>
              <Link to="/mobile">
                <Button variant="gradient" size="lg" className="w-full">
                  {t('startSwap')}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          ) : (
            /* Desktop: Show full SwapCard */
            <SwapCard walletAddress={wallet.address} />
          )}
        </section>

        {/* Features */}
        <section>
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-6 sm:mb-8">{t('features')}</h2>
          <Features />
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-6 sm:py-8">
        <div className="container mx-auto px-4 text-center text-xs sm:text-sm text-muted-foreground">
          <p>© 2024 Router Protocol. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
