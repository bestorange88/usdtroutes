import { Shield, Zap, RefreshCw, Layers } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import type { TranslationKey } from "@/lib/i18n";

interface Feature {
  icon: typeof Zap;
  titleKey: TranslationKey;
  descKey: TranslationKey;
}

const features: Feature[] = [
  {
    icon: Zap,
    titleKey: "lightningFast",
    descKey: "lightningFastDesc",
  },
  {
    icon: Shield,
    titleKey: "secureAudited",
    descKey: "secureAuditedDesc",
  },
  {
    icon: RefreshCw,
    titleKey: "bestRates",
    descKey: "bestRatesDesc",
  },
  {
    icon: Layers,
    titleKey: "multiChain",
    descKey: "multiChainDesc",
  },
];

export const Features = () => {
  const { t } = useLanguage();

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
      {features.map((feature) => (
        <div
          key={feature.titleKey}
          className="group p-4 rounded-xl bg-secondary/30 hover:bg-secondary/50 transition-all duration-300 border border-transparent hover:border-border"
        >
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3 group-hover:bg-primary/20 transition-colors">
            <feature.icon className="w-5 h-5 text-primary" />
          </div>
          <h3 className="font-medium mb-1">{t(feature.titleKey)}</h3>
          <p className="text-sm text-muted-foreground">{t(feature.descKey)}</p>
        </div>
      ))}
    </div>
  );
};
