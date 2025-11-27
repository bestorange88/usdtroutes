import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Check, Download } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/useLanguage";

interface QRCodeDisplayProps {
  address: string;
  chain: string;
  token: string;
  className?: string;
}

export const QRCodeDisplay = ({ address, chain, token, className }: QRCodeDisplayProps) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleDownloadQR = () => {
    const svg = document.getElementById("deposit-qr-code");
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);
      const pngFile = canvas.toDataURL("image/png");
      const downloadLink = document.createElement("a");
      downloadLink.download = `deposit-${chain}-${token}.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };

    img.src = "data:image/svg+xml;base64," + btoa(svgData);
  };

  return (
    <div className={cn("flex flex-col items-center", className)}>
      {/* QR Code */}
      <div className="bg-white p-4 rounded-2xl shadow-lg mb-4">
        <QRCodeSVG
          id="deposit-qr-code"
          value={address}
          size={200}
          level="H"
          includeMargin
          bgColor="#FFFFFF"
          fgColor="#000000"
        />
      </div>

      {/* Chain & Token Info */}
      <div className="flex items-center gap-2 mb-4">
        <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
          {chain}
        </span>
        <span className="px-3 py-1 bg-secondary text-foreground rounded-full text-sm font-medium">
          {token}
        </span>
      </div>

      {/* Address Display */}
      <div className="w-full bg-secondary/50 rounded-xl p-4 mb-4">
        <p className="text-xs text-muted-foreground mb-2">{t('depositAddress')}</p>
        <p className="text-sm font-mono break-all text-foreground">{address}</p>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 w-full">
        <Button
          variant="outline"
          className="flex-1"
          onClick={handleCopy}
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 mr-2" />
              {t('copied')}
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 mr-2" />
              {t('copyAddress')}
            </>
          )}
        </Button>
        <Button
          variant="outline"
          onClick={handleDownloadQR}
        >
          <Download className="w-4 h-4" />
        </Button>
      </div>

      {/* Warning */}
      <div className="mt-4 p-3 bg-warning/10 border border-warning/20 rounded-lg">
        <p className="text-xs text-warning text-center">
          {t('depositWarning')}
        </p>
      </div>
    </div>
  );
};
