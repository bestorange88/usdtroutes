import { useState, useEffect } from "react";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { AddressRiskAlert, useAddressRiskCheck, type RiskLevel } from "./AddressRiskAlert";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";

interface DestinationAddressProps {
  chain: "ethereum" | "bsc";
  value: string;
  onChange: (value: string) => void;
  onRiskCheck?: (level: RiskLevel, canProceed: boolean) => void;
  className?: string;
}

export const DestinationAddress = ({
  chain,
  value,
  onChange,
  onRiskCheck,
  className,
}: DestinationAddressProps) => {
  const { t } = useLanguage();
  const [isChecking, setIsChecking] = useState(false);
  const [riskInfo, setRiskInfo] = useState<any>(null);
  const [dismissed, setDismissed] = useState(false);
  const { checkAddress } = useAddressRiskCheck();

  const isValidAddress = (address: string) => {
    if (!address) return false;
    // Basic EVM address validation
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  };

  useEffect(() => {
    const checkRisk = async () => {
      if (!isValidAddress(value)) {
        setRiskInfo(null);
        return;
      }

      setIsChecking(true);
      setDismissed(false);

      try {
        const result = await checkAddress(value);
        setRiskInfo(result);
        
        const canProceed = result.level === "safe" || result.level === "low" || result.level === "medium";
        onRiskCheck?.(result.level, canProceed);
      } catch (error) {
        console.error("Risk check failed:", error);
      } finally {
        setIsChecking(false);
      }
    };

    const debounce = setTimeout(checkRisk, 500);
    return () => clearTimeout(debounce);
  }, [value]);

  const getStatusIcon = () => {
    if (isChecking) {
      return <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />;
    }
    if (!value || !isValidAddress(value)) {
      return null;
    }
    if (riskInfo) {
      if (riskInfo.level === "safe" || riskInfo.level === "low") {
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      }
      if (riskInfo.level === "medium") {
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      }
      return <AlertTriangle className="w-4 h-4 text-destructive" />;
    }
    return null;
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div className="space-y-2">
        <Label htmlFor="destination" className="text-sm text-muted-foreground">
          {t('destinationAddress')} ({chain === "ethereum" ? t('ethereum') : t('bsc')})
        </Label>
        <div className="relative">
          <Input
            id="destination"
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="0x..."
            className={cn(
              "font-mono text-sm pr-10",
              riskInfo?.level === "blocked" && "border-destructive focus-visible:ring-destructive",
              riskInfo?.level === "high" && "border-orange-500 focus-visible:ring-orange-500"
            )}
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {getStatusIcon()}
          </div>
        </div>
        
        {value && !isValidAddress(value) && (
          <p className="text-xs text-destructive">{t('invalidAddress')}</p>
        )}
      </div>

      {riskInfo && !dismissed && riskInfo.level !== "safe" && (
        <AddressRiskAlert
          address={value}
          riskInfo={riskInfo}
          onDismiss={riskInfo.level !== "blocked" && riskInfo.level !== "high" ? () => setDismissed(true) : undefined}
          onProceed={riskInfo.level === "medium" || riskInfo.level === "low" ? () => setDismissed(true) : undefined}
        />
      )}

      {riskInfo?.level === "safe" && !isChecking && (
        <div className="flex items-center gap-2 text-xs text-green-500">
          <CheckCircle2 className="w-3 h-3" />
          {t('noRiskDetected')}
        </div>
      )}
    </div>
  );
};
