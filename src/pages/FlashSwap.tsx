import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Zap, ArrowRight, Info, RefreshCw, Loader2, ExternalLink, CheckCircle } from "lucide-react";
import { Header } from "@/components/Header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/hooks/useLanguage";
import { TokenIcon } from "@/components/TokenIcon";
import { ChainIcon } from "@/components/ChainIcon";
import { useFlashSwapQuote } from "@/hooks/useFlashSwapQuote";
import { useFlashSwapContract, useTokenBalance } from "@/hooks/useFlashSwapContract";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

type WalletInfo = { type: "tron" | "evm" | null; address: string | null; chain: string };

type SwapPair = {
  id: string;
  chainKey: 'ethereum' | 'bsc';
  fromToken: string;
  toToken: string;
  label: string;
  labelEn: string;
};

const SWAP_PAIRS: SwapPair[] = [
  {
    id: "eth-usdc-eth",
    chainKey: "ethereum",
    fromToken: "USDC",
    toToken: "ETH",
    label: "USDC → ETH (以太坊)",
    labelEn: "USDC → ETH (Ethereum)",
  },
  {
    id: "bsc-usdt-bnb",
    chainKey: "bsc",
    fromToken: "USDT",
    toToken: "BNB",
    label: "USDT → BNB (币安链)",
    labelEn: "USDT → BNB (BSC)",
  },
];

const FlashSwap = () => {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const [wallet, setWallet] = useState<WalletInfo>({ type: null, address: null, chain: "" });
  const [selectedPair, setSelectedPair] = useState<string>(SWAP_PAIRS[0].id);
  const [amount, setAmount] = useState("");
  const [completedTxHash, setCompletedTxHash] = useState<string | null>(null);

  const currentPair = SWAP_PAIRS.find(p => p.id === selectedPair) || SWAP_PAIRS[0];
  
  // Contract hooks
  const { 
    isSwapping, 
    executeSwap, 
    isCorrectChain, 
    switchToChain,
    txHash,
    error: contractError,
  } = useFlashSwapContract();
  
  // Token balance
  const { balance: tokenBalance } = useTokenBalance(currentPair.chainKey);
  
  // Fetch real-time quote
  const { quote, isLoading, error, prices, refetch } = useFlashSwapQuote(
    currentPair.chainKey,
    amount
  );

  // Format output amount from wei
  const formatOutputAmount = () => {
    if (!quote?.toAmount) return '0.00';
    const toAmount = BigInt(quote.toAmount);
    // ETH and BNB both have 18 decimals
    const formatted = Number(toAmount) / 1e18;
    return formatted.toFixed(6);
  };

  // Get exchange rate display
  const getExchangeRate = () => {
    if (!quote?.exchangeRate || quote.exchangeRate === '0') {
      // Use prices as fallback
      if (prices) {
        if (currentPair.chainKey === 'ethereum' && prices['USDC/ETH']) {
          return prices['USDC/ETH'].toFixed(8);
        }
        if (currentPair.chainKey === 'bsc' && prices['USDT/BNB']) {
          return prices['USDT/BNB'].toFixed(8);
        }
      }
      return '—';
    }
    return parseFloat(quote.exchangeRate).toFixed(8);
  };

  const handleSwap = async () => {
    if (!wallet.address || !amount || !quote) {
      toast({
        title: translations[language].connectWalletFirst,
        variant: "destructive",
      });
      return;
    }

    // Check if wallet is on correct chain
    const onCorrectChain = isCorrectChain(currentPair.chainKey);

    if (!onCorrectChain) {
      try {
        await switchToChain(currentPair.chainKey);
        toast({
          title: language === 'zh' ? '已切换网络' : 'Network Switched',
          description: language === 'zh' ? '请再次点击兑换' : 'Please click swap again',
        });
        return;
      } catch (err) {
        toast({
          title: translations[language].wrongNetwork,
          description: translations[language].switchNetwork.replace('{chain}', 
            currentPair.chainKey === 'ethereum' ? 'Ethereum' : 'BSC'
          ),
          variant: "destructive",
        });
        return;
      }
    }

    try {
      // Calculate minimum output with slippage
      const minOutput = formatOutputAmount();
      const minOutputWithSlippage = (parseFloat(minOutput) * 0.995).toFixed(8); // 0.5% slippage

      // Execute real contract swap
      const result = await executeSwap({
        chain: currentPair.chainKey,
        amount: amount,
        minAmountOut: minOutputWithSlippage,
        recipient: wallet.address,
      });

      setCompletedTxHash(result.txHash);
      
      toast({
        title: translations[language].swapSuccess,
        description: `${amount} ${currentPair.fromToken} → ${formatOutputAmount()} ${currentPair.toToken}`,
      });
      
      // Reset form
      setAmount("");
    } catch (err) {
      console.error('Swap error:', err);
      toast({
        title: translations[language].swapFailed,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: "destructive",
      });
    }
  };

  const translations = {
    zh: {
      title: '闪兑',
      subtitle: '将跨链到账的稳定币快速兑换为原生代币',
      selectPair: '选择交易对',
      inputAmount: '输入金额',
      estimatedReceive: '预估收到',
      swapNow: '立即兑换',
      connectWalletFirst: '请先连接钱包',
      insufficientBalance: '余额不足',
      processing: '处理中...',
      howItWorks: '工作原理',
      howItWorksDesc: '闪兑使用链上DEX智能合约，将您刚完成跨链的稳定币（USDC/USDT）快速兑换为原生代币（ETH/BNB）',
      ethSwapDesc: '通过Uniswap V3将USDC兑换为WETH，然后自动unwrap为ETH',
      bscSwapDesc: '通过PancakeSwap将USDT兑换为WBNB，然后自动unwrap为BNB',
      fee: '手续费',
      slippage: '滑点保护',
      exchangeRate: '汇率',
      protocol: '协议',
      refreshQuote: '刷新报价',
      wrongNetwork: '网络错误',
      switchNetwork: '请切换到 {chain} 网络',
      swapSuccess: '兑换成功',
      swapFailed: '兑换失败',
      fetchingQuote: '获取报价中...',
      noQuote: '无法获取报价',
      minAmount: '最小金额: 1',
    },
    en: {
      title: 'Flash Swap',
      subtitle: 'Quickly swap cross-chain stablecoins to native tokens',
      selectPair: 'Select Pair',
      inputAmount: 'Input Amount',
      estimatedReceive: 'Estimated Receive',
      swapNow: 'Swap Now',
      connectWalletFirst: 'Please connect wallet first',
      insufficientBalance: 'Insufficient balance',
      processing: 'Processing...',
      howItWorks: 'How It Works',
      howItWorksDesc: 'Flash Swap uses on-chain DEX smart contracts to quickly swap your cross-chain stablecoins (USDC/USDT) to native tokens (ETH/BNB)',
      ethSwapDesc: 'Swap USDC to WETH via Uniswap V3, then auto-unwrap to ETH',
      bscSwapDesc: 'Swap USDT to WBNB via PancakeSwap, then auto-unwrap to BNB',
      fee: 'Fee',
      slippage: 'Slippage Protection',
      exchangeRate: 'Exchange Rate',
      protocol: 'Protocol',
      refreshQuote: 'Refresh Quote',
      wrongNetwork: 'Wrong Network',
      switchNetwork: 'Please switch to {chain}',
      swapSuccess: 'Swap Successful',
      swapFailed: 'Swap Failed',
      fetchingQuote: 'Fetching quote...',
      noQuote: 'Unable to fetch quote',
      minAmount: 'Min amount: 1',
    },
  };

  const tt = translations[language];

  return (
    <div className="min-h-screen bg-background">
      <Header onWalletChange={setWallet} />
      
      <main className="pt-20 pb-8 px-4">
        <div className="container mx-auto max-w-lg">
          {/* Back Link - Mobile only */}
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4 md:hidden"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('backToHome')}
          </Link>

          {/* Title */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 mb-2">
              <Zap className="w-6 h-6 text-primary" />
              <h1 className="text-2xl font-bold">{tt.title}</h1>
            </div>
            <p className="text-muted-foreground text-sm">{tt.subtitle}</p>
          </div>

          {/* Swap Card */}
          <Card className="border-border/50 bg-card/80 backdrop-blur">
            <CardContent className="p-4 sm:p-6 space-y-4">
              {/* Pair Selection */}
              <div className="space-y-2">
                <Label>{tt.selectPair}</Label>
                <Select value={selectedPair} onValueChange={setSelectedPair}>
                  <SelectTrigger className="h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SWAP_PAIRS.map((pair) => (
                      <SelectItem key={pair.id} value={pair.id}>
                        <div className="flex items-center gap-2">
                          <TokenIcon token={pair.fromToken.toLowerCase() as "usdt" | "usdc"} className="w-5 h-5" />
                          <ArrowRight className="w-4 h-4 text-muted-foreground" />
                          <span className="w-5 h-5 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-xs font-bold text-primary-foreground">
                            {pair.toToken[0]}
                          </span>
                          <span className="ml-2">
                            {language === 'zh' ? pair.label : pair.labelEn}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* From Token Display */}
              <div className="p-4 rounded-xl bg-secondary/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('from')}</span>
                  <div className="flex items-center gap-2">
                    <ChainIcon chain={currentPair.chainKey as "tron" | "ethereum" | "bsc"} className="w-4 h-4" />
                    <span className="text-xs text-muted-foreground">
                      {t(currentPair.chainKey as any)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <TokenIcon token={currentPair.fromToken.toLowerCase() as "usdt" | "usdc"} />
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="text-xl font-semibold bg-transparent border-none p-0 h-auto focus-visible:ring-0"
                    min="1"
                  />
                  <span className="font-medium">{currentPair.fromToken}</span>
                </div>
                <p className="text-xs text-muted-foreground">{tt.minAmount}</p>
              </div>

              {/* Arrow */}
              <div className="flex justify-center">
                <div className="p-2 rounded-full bg-primary/10">
                  <ArrowRight className="w-5 h-5 text-primary rotate-90" />
                </div>
              </div>

              {/* To Token Display */}
              <div className="p-4 rounded-xl bg-secondary/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('to')}</span>
                  <div className="flex items-center gap-2">
                    <ChainIcon chain={currentPair.chainKey as "tron" | "ethereum" | "bsc"} className="w-4 h-4" />
                    <span className="text-xs text-muted-foreground">
                      {t(currentPair.chainKey as any)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {/* Native token icon */}
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-xs font-bold text-primary-foreground">
                    {currentPair.toToken[0]}
                  </div>
                  <div className="flex-1">
                    <div className="text-xl font-semibold">
                      {isLoading ? (
                        <span className="text-muted-foreground flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {tt.fetchingQuote}
                        </span>
                      ) : (
                        formatOutputAmount()
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">{tt.estimatedReceive}</div>
                  </div>
                  <span className="font-medium">{currentPair.toToken}</span>
                </div>
              </div>

              {/* Quote Details */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground px-1">
                  <span>{tt.exchangeRate}</span>
                  <span className="flex items-center gap-2">
                    1 {currentPair.fromToken} = {getExchangeRate()} {currentPair.toToken}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={refetch}
                      disabled={isLoading}
                    >
                      <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground px-1">
                  <span>{tt.protocol}</span>
                  <span>{quote?.protocols?.join(', ') || (currentPair.chainKey === 'ethereum' ? 'Uniswap V3' : 'PancakeSwap')}</span>
                </div>
                <div className="flex justify-between text-muted-foreground px-1">
                  <span>{tt.fee}</span>
                  <span>0.3%</span>
                </div>
                <div className="flex justify-between text-muted-foreground px-1">
                  <span>{tt.slippage}</span>
                  <span>0.5%</span>
                </div>
              </div>

              {/* Error Display */}
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Swap Button */}
              <Button 
                className="w-full h-12 text-base font-semibold"
                disabled={!wallet.address || !amount || parseFloat(amount) < 1 || isSwapping || isLoading}
                onClick={handleSwap}
              >
                {isSwapping ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {tt.processing}
                  </span>
                ) : !wallet.address ? (
                  tt.connectWalletFirst
                ) : (
                  tt.swapNow
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Info Card */}
          <Alert className="mt-4 border-primary/20 bg-primary/5">
            <Info className="h-4 w-4 text-primary" />
            <AlertDescription className="text-sm">
              <strong>{tt.howItWorks}:</strong> {tt.howItWorksDesc}
              <ul className="mt-2 space-y-1 list-disc list-inside text-muted-foreground">
                <li>{tt.ethSwapDesc}</li>
                <li>{tt.bscSwapDesc}</li>
              </ul>
            </AlertDescription>
          </Alert>
        </div>
      </main>
    </div>
  );
};

export default FlashSwap;
