import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTrigger } from "./ui/sheet";
import { Menu, History, Smartphone, Home, Zap, Shield, BookOpen } from "lucide-react";
import { WalletConnect } from "./WalletConnect";
import { LanguageToggle } from "./LanguageToggle";
import { useLanguage } from "@/hooks/useLanguage";

type WalletInfo = { type: "tron" | "evm" | null; address: string | null; chain: string };

interface HeaderProps {
  onWalletChange?: (wallet: WalletInfo) => void;
}

export const Header = ({ onWalletChange }: HeaderProps) => {
  const { t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 glass">
      <div className="container mx-auto px-3 sm:px-4 h-14 sm:h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-base sm:text-lg">R</span>
            </div>
            <span className="font-bold text-lg sm:text-xl">Router</span>
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-6">
          <Link to="/" className="text-sm text-foreground hover:text-primary transition-colors">{t('home')}</Link>
          <Link to="/mobile" className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
            <Smartphone className="w-4 h-4" />
            {t('swap')}
          </Link>
          <Link to="/flash-swap" className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
            <Zap className="w-4 h-4" />
            {t('flashSwap')}
          </Link>
          <Link to="/privacy" className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
            <Shield className="w-4 h-4" />
            {t('privacy')}
          </Link>
          <Link to="/history" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('history')}</Link>
          <Link to="/guide" className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
            <BookOpen className="w-4 h-4" />
            {t('guide')}
          </Link>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageToggle className="hidden sm:flex" />
          <Link to="/history">
            <Button variant="ghost" size="icon" className="hidden sm:flex text-muted-foreground hover:text-foreground">
              <History className="w-5 h-5" />
            </Button>
          </Link>
          <WalletConnect onWalletChange={onWalletChange} className="hidden sm:block" />
          
          {/* Mobile Menu */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu className="w-5 h-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 p-0 bg-background border-border">
              <div className="flex flex-col h-full">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-border">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                      <span className="text-primary-foreground font-bold text-sm">R</span>
                    </div>
                    <span className="font-bold">Router</span>
                  </div>
                </div>

                {/* Navigation Links */}
                <nav className="flex-1 p-4 space-y-1">
                  <Link 
                    to="/" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <Home className="w-5 h-5 text-primary" />
                    <span className="font-medium">{t('home')}</span>
                  </Link>
                  <Link 
                    to="/mobile" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <Smartphone className="w-5 h-5 text-muted-foreground" />
                    <span>{t('swap')}</span>
                  </Link>
                  <Link 
                    to="/flash-swap" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <Zap className="w-5 h-5 text-muted-foreground" />
                    <span>{t('flashSwap')}</span>
                  </Link>
                  <Link 
                    to="/privacy" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <Shield className="w-5 h-5 text-muted-foreground" />
                    <span>{t('privacy')}</span>
                  </Link>
                  <Link 
                    to="/history" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <History className="w-5 h-5 text-muted-foreground" />
                    <span>{t('history')}</span>
                  </Link>
                  <Link 
                    to="/guide" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <BookOpen className="w-5 h-5 text-muted-foreground" />
                    <span>{t('guide')}</span>
                  </Link>
                </nav>

                {/* Bottom Section */}
                <div className="p-4 border-t border-border space-y-3">
                  <LanguageToggle className="w-full justify-center" />
                  <WalletConnect onWalletChange={onWalletChange} className="w-full" />
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};
