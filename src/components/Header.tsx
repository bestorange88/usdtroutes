import { Button } from "./ui/button";
import { Menu, History } from "lucide-react";
import { WalletConnect } from "./WalletConnect";
import { LanguageToggle } from "./LanguageToggle";
import { useLanguage } from "@/hooks/useLanguage";

export const Header = () => {
  const { t } = useLanguage();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 glass">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-lg">R</span>
          </div>
          <span className="font-bold text-xl">Router</span>
        </div>

        <nav className="hidden md:flex items-center gap-6">
          <a href="#" className="text-sm text-foreground hover:text-primary transition-colors">{t('swap')}</a>
          <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('history')}</a>
          <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('docs')}</a>
        </nav>

        <div className="flex items-center gap-3">
          <LanguageToggle className="hidden sm:flex" />
          <Button variant="ghost" size="icon" className="hidden sm:flex text-muted-foreground hover:text-foreground">
            <History className="w-5 h-5" />
          </Button>
          <WalletConnect className="hidden sm:block" />
          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </header>
  );
};
