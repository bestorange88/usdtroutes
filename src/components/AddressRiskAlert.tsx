import { AlertTriangle, Shield, ShieldX, ShieldCheck, ExternalLink, X } from "lucide-react";
import { Button } from "./ui/button";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";
import type { TranslationKey } from "@/lib/i18n";

export type RiskLevel = "safe" | "low" | "medium" | "high" | "blocked";

interface RiskInfo {
  level: RiskLevel;
  score: number;
  reasons: string[];
  source: string;
  lastChecked: string;
}

interface AddressRiskAlertProps {
  address: string;
  riskInfo: RiskInfo;
  onDismiss?: () => void;
  onProceed?: () => void;
  className?: string;
}

const riskConfig: Record<RiskLevel, {
  icon: typeof ShieldCheck;
  color: string;
  bgColor: string;
  borderColor: string;
  titleKey: TranslationKey;
  allowProceed: boolean;
}> = {
  safe: {
    icon: ShieldCheck,
    color: "text-green-500",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/30",
    titleKey: "addressVerified",
    allowProceed: true,
  },
  low: {
    icon: Shield,
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
    borderColor: "border-blue-500/30",
    titleKey: "lowRisk",
    allowProceed: true,
  },
  medium: {
    icon: AlertTriangle,
    color: "text-yellow-500",
    bgColor: "bg-yellow-500/10",
    borderColor: "border-yellow-500/30",
    titleKey: "mediumRisk",
    allowProceed: true,
  },
  high: {
    icon: ShieldX,
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/30",
    titleKey: "highRisk",
    allowProceed: false,
  },
  blocked: {
    icon: ShieldX,
    color: "text-destructive",
    bgColor: "bg-destructive/10",
    borderColor: "border-destructive/30",
    titleKey: "addressBlockedTitle",
    allowProceed: false,
  },
};

export const AddressRiskAlert = ({
  address,
  riskInfo,
  onDismiss,
  onProceed,
  className,
}: AddressRiskAlertProps) => {
  const { t } = useLanguage();
  const config = riskConfig[riskInfo.level];
  const Icon = config.icon;

  const truncateAddress = (addr: string) => {
    if (addr.length <= 16) return addr;
    return `${addr.slice(0, 8)}...${addr.slice(-6)}`;
  };

  return (
    <div
      className={cn(
        "rounded-xl border p-4",
        config.bgColor,
        config.borderColor,
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className={cn("p-2 rounded-lg", config.bgColor)}>
          <Icon className={cn("w-5 h-5", config.color)} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <h4 className={cn("font-semibold", config.color)}>{t(config.titleKey)}</h4>
            {onDismiss && riskInfo.level !== "blocked" && (
              <button
                onClick={onDismiss}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="text-sm text-muted-foreground mb-2">
            {t('destination')}: <span className="font-mono">{truncateAddress(address)}</span>
          </p>

          {riskInfo.level !== "safe" && (
            <>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs text-muted-foreground">{t('riskScore')}:</span>
                <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full transition-all",
                      riskInfo.score < 30 ? "bg-green-500" :
                      riskInfo.score < 60 ? "bg-yellow-500" :
                      riskInfo.score < 80 ? "bg-orange-500" : "bg-destructive"
                    )}
                    style={{ width: `${riskInfo.score}%` }}
                  />
                </div>
                <span className="text-xs font-medium">{riskInfo.score}/100</span>
              </div>

              {riskInfo.reasons.length > 0 && (
                <ul className="space-y-1 mb-3">
                  {riskInfo.reasons.map((reason, index) => (
                    <li key={index} className="text-xs text-muted-foreground flex items-start gap-1">
                      <span className="text-muted-foreground/50">•</span>
                      {reason}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{t('source')}: {riskInfo.source}</span>
            <span>{t('checked')}: {riskInfo.lastChecked === "Just now" ? t('justNow') : riskInfo.lastChecked}</span>
          </div>

          {riskInfo.level === "blocked" && (
            <div className="mt-3 p-3 bg-destructive/5 rounded-lg border border-destructive/20">
              <p className="text-sm text-destructive font-medium mb-1">
                ⚠️ {t('transactionBlocked')}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('transactionBlockedDesc')}
              </p>
            </div>
          )}

          {riskInfo.level === "high" && (
            <div className="mt-3 p-3 bg-orange-500/5 rounded-lg border border-orange-500/20">
              <p className="text-sm text-orange-500 font-medium mb-1">
                ⚠️ {t('highRiskWarning')}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('highRiskDesc')}
              </p>
            </div>
          )}

          <div className="flex items-center gap-2 mt-3">
            {config.allowProceed && riskInfo.level !== "safe" && onProceed && (
              <Button
                variant="outline"
                size="sm"
                onClick={onProceed}
                className="text-xs"
              >
                {t('iUnderstandProceed')}
              </Button>
            )}
            <a
              href="#"
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              {t('viewFullReport')}
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

// Hook to check address risk - mock implementation
export const useAddressRiskCheck = () => {
  const checkAddress = async (address: string): Promise<RiskInfo> => {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Mock risk detection logic
    // In production, call Chainalysis / TRM Labs API
    const mockBlockedAddresses = [
      "0x000000000000000000000000000000000000dead",
      "TDeadAddress000000000000000000000000",
    ];

    const mockHighRiskAddresses = [
      "0x1234567890123456789012345678901234567890",
    ];

    if (mockBlockedAddresses.some(a => address.toLowerCase().includes(a.toLowerCase()))) {
      return {
        level: "blocked",
        score: 100,
        reasons: [
          "Address is on OFAC sanctions list",
          "Associated with known illicit activity",
        ],
        source: "Chainalysis",
        lastChecked: "Just now",
      };
    }

    if (mockHighRiskAddresses.some(a => address.toLowerCase().includes(a.toLowerCase()))) {
      return {
        level: "high",
        score: 85,
        reasons: [
          "Multiple interactions with flagged addresses",
          "Unusual transaction patterns detected",
        ],
        source: "TRM Labs",
        lastChecked: "Just now",
      };
    }

    // Random medium/low risk for demo
    const random = Math.random();
    if (random < 0.1) {
      return {
        level: "medium",
        score: 45,
        reasons: ["Some interactions with low-trust addresses"],
        source: "Chainalysis",
        lastChecked: "Just now",
      };
    }

    return {
      level: "safe",
      score: 5,
      reasons: [],
      source: "Chainalysis",
      lastChecked: "Just now",
    };
  };

  return { checkAddress };
};
