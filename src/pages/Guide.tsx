import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/hooks/useLanguage";
import { useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Repeat,
  Shield,
  Zap,
  CheckCircle,
  AlertTriangle,
  Info,
  ExternalLink,
  BookOpen,
  HelpCircle,
  FileText,
  Scale,
  Lock,
  Eye,
  EyeOff,
  Wallet,
  Globe,
  RefreshCw,
} from "lucide-react";

type WalletInfo = { type: "tron" | "evm" | null; address: string | null; chain: string };

const Guide = () => {
  const { language } = useLanguage();
  const [wallet, setWallet] = useState<WalletInfo>({ type: null, address: null, chain: "" });

  const content = {
    zh: {
      title: '使用说明',
      subtitle: '了解如何安全使用跨链兑换平台',
      backToHome: '返回首页',
      
      // Feature 1: Cross-chain Swap
      feature1Title: '跨链兑换',
      feature1Subtitle: '将 TRON 链上的 USDT 跨链转移到以太坊或币安链',
      feature1Intro: '跨链兑换是本平台的核心功能，支持将波场（TRON）链上的 TRC20 USDT 安全转移到以太坊（ETH）或币安智能链（BSC）。',
      feature1Steps: [
        '连接您的 TRON 钱包（如 TronLink）',
        '输入您想要兑换的 USDT 数量',
        '选择目标链（以太坊或币安链）和目标代币',
        '输入目标链上的接收地址',
        '确认交易信息，包括费用和预计到账时间',
        '在钱包中确认交易',
        '等待跨链完成，通常需要 5-15 分钟',
      ],
      feature1Fees: '费用说明：平台收取 3% 的手续费 + 跨链桥费用（约 0.1%）',
      feature1Security: '安全保障：所有目标地址都会经过风险检测，高风险地址将被拒绝',
      
      // Feature 2: Flash Swap
      feature2Title: '闪兑',
      feature2Subtitle: '将跨链到账的稳定币快速兑换为原生代币',
      feature2Intro: '闪兑功能允许您在目标链上将稳定币（USDC/USDT）快速兑换为原生代币（ETH/BNB），方便您支付 Gas 费或进行其他操作。',
      feature2Steps: [
        '连接您的 EVM 钱包（如 MetaMask）',
        '选择交易对：以太坊上 USDC→ETH 或 BSC 上 USDT→BNB',
        '输入要兑换的稳定币数量',
        '查看实时汇率和预计收到的代币数量',
        '确认交易并在钱包中签名',
        '等待交易确认，通常只需几十秒',
      ],
      feature2Rates: '汇率来源：通过 DEX 聚合器（1inch/Uniswap/PancakeSwap）获取最优汇率',
      feature2Slippage: '滑点保护：默认 0.5% 滑点，大额交易建议适当调整',
      
      // Feature 3: Enhanced Privacy
      feature3Title: '增强隐私',
      feature3Subtitle: '通过私有交易通道发送 ETH，保护交易隐私',
      feature3Intro: '增强隐私模式通过私有 RPC（如 Flashbots）发送交易，避免交易在公开内存池（mempool）中曝光，从而：',
      feature3Benefits: [
        '防止 MEV 机器人抢跑您的交易',
        '避免大额转账被追踪和分析',
        '保护您的交易策略不被泄露',
        '减少三明治攻击的风险',
      ],
      feature3Steps: [
        '连接您的以太坊钱包',
        '在设置中启用"增强隐私模式"',
        '选择私有 RPC 提供商（推荐使用自动选择）',
        '设置可接受的额外 Gas 费用百分比',
        '在"发送"标签页输入接收地址和金额',
        '确认发送，交易将通过私有通道提交',
      ],
      feature3Note: '注意：增强隐私模式仅用于保护交易隐私，不改变资产性质。',
      
      // How it works
      howItWorksTitle: '技术原理',
      howItWorks1Title: '跨链桥接',
      howItWorks1Desc: '使用 cBridge 等主流跨链桥，通过流动性池实现资产跨链转移。您的 USDT 会先发送到桥合约，然后在目标链上释放等值资产。',
      howItWorks2Title: 'DEX 聚合',
      howItWorks2Desc: '闪兑功能通过 DEX 聚合器（如 1inch、Uniswap V3、PancakeSwap）获取最优报价，智能路由确保您获得最佳兑换汇率。',
      howItWorks3Title: '私有交易',
      howItWorks3Desc: '增强隐私通过 Flashbots 等私有 RPC 直接将交易发送给区块构建者，跳过公开 mempool，保护交易隐私。',
      
      // Security
      securityTitle: '安全须知',
      securityItems: [
        '始终确认目标地址正确，区块链交易不可逆',
        '使用官方钱包并妥善保管私钥和助记词',
        '警惕钓鱼网站，仅访问官方域名',
        '大额交易前建议先进行小额测试',
        '遇到问题请通过官方渠道联系客服',
      ],
      
      // FAQ
      faqTitle: '常见问题',
      faq: [
        {
          q: '跨链兑换需要多长时间？',
          a: '通常需要 5-15 分钟，具体取决于网络拥堵情况和确认区块数。',
        },
        {
          q: '如果交易失败怎么办？',
          a: '如果跨链失败，您的资金会自动退回到原地址，无需担心资金安全。',
        },
        {
          q: '增强隐私模式会增加费用吗？',
          a: '可能会略微增加 Gas 费用（根据您设置的最大增幅），但通常在 10% 以内。',
        },
        {
          q: '支持哪些钱包？',
          a: 'TRON 链支持 TronLink 等钱包；以太坊/BSC 支持 MetaMask、WalletConnect 等主流钱包。',
        },
      ],
    },
    en: {
      title: 'User Guide',
      subtitle: 'Learn how to safely use the cross-chain swap platform',
      backToHome: 'Back to Home',
      
      feature1Title: 'Cross-Chain Swap',
      feature1Subtitle: 'Transfer USDT from TRON to Ethereum or BSC',
      feature1Intro: 'Cross-chain swap is the core feature of this platform, allowing you to securely transfer TRC20 USDT from TRON to Ethereum (ETH) or Binance Smart Chain (BSC).',
      feature1Steps: [
        'Connect your TRON wallet (e.g., TronLink)',
        'Enter the amount of USDT you want to swap',
        'Select target chain (Ethereum or BSC) and target token',
        'Enter the receiving address on the target chain',
        'Confirm transaction details including fees and estimated time',
        'Confirm the transaction in your wallet',
        'Wait for cross-chain completion, usually 5-15 minutes',
      ],
      feature1Fees: 'Fee: Platform charges 3% + bridge fee (~0.1%)',
      feature1Security: 'Security: All destination addresses undergo risk detection; high-risk addresses will be rejected',
      
      feature2Title: 'Flash Swap',
      feature2Subtitle: 'Quickly swap stablecoins to native tokens',
      feature2Intro: 'Flash Swap allows you to quickly convert stablecoins (USDC/USDT) to native tokens (ETH/BNB) on the target chain for gas fees or other operations.',
      feature2Steps: [
        'Connect your EVM wallet (e.g., MetaMask)',
        'Select trading pair: USDC→ETH on Ethereum or USDT→BNB on BSC',
        'Enter the amount of stablecoins to swap',
        'View real-time rates and estimated received amount',
        'Confirm and sign the transaction in your wallet',
        'Wait for confirmation, usually just seconds',
      ],
      feature2Rates: 'Rate Source: Optimal rates via DEX aggregators (1inch/Uniswap/PancakeSwap)',
      feature2Slippage: 'Slippage Protection: Default 0.5%, consider adjusting for large trades',
      
      feature3Title: 'Enhanced Privacy',
      feature3Subtitle: 'Send ETH via private transaction relay to protect privacy',
      feature3Intro: 'Enhanced Privacy mode sends transactions via private RPC (like Flashbots), avoiding public mempool exposure to:',
      feature3Benefits: [
        'Prevent MEV bots from front-running your transactions',
        'Avoid large transfer tracking and analysis',
        'Protect your trading strategies from being exposed',
        'Reduce sandwich attack risks',
      ],
      feature3Steps: [
        'Connect your Ethereum wallet',
        'Enable "Enhanced Privacy Mode" in settings',
        'Select private RPC provider (auto-select recommended)',
        'Set acceptable additional gas fee percentage',
        'Enter recipient address and amount in "Send" tab',
        'Confirm sending, transaction will be submitted via private channel',
      ],
      feature3Note: 'Note: Enhanced Privacy mode is solely for protecting transaction privacy, not changing asset nature.',
      
      howItWorksTitle: 'How It Works',
      howItWorks1Title: 'Cross-Chain Bridge',
      howItWorks1Desc: 'Using mainstream bridges like cBridge, assets are transferred cross-chain via liquidity pools. Your USDT is sent to the bridge contract, then equivalent assets are released on the target chain.',
      howItWorks2Title: 'DEX Aggregation',
      howItWorks2Desc: 'Flash Swap gets optimal quotes via DEX aggregators (1inch, Uniswap V3, PancakeSwap), with smart routing ensuring best exchange rates.',
      howItWorks3Title: 'Private Transactions',
      howItWorks3Desc: 'Enhanced Privacy sends transactions directly to block builders via Flashbots, bypassing public mempool to protect transaction privacy.',
      
      securityTitle: 'Security Tips',
      securityItems: [
        'Always verify destination addresses; blockchain transactions are irreversible',
        'Use official wallets and securely store private keys and seed phrases',
        'Beware of phishing sites; only access official domains',
        'Test with small amounts before large transactions',
        'Contact support through official channels if you encounter issues',
      ],
      
      faqTitle: 'FAQ',
      faq: [
        {
          q: 'How long does cross-chain swap take?',
          a: 'Usually 5-15 minutes, depending on network congestion and confirmation blocks.',
        },
        {
          q: 'What if the transaction fails?',
          a: 'If cross-chain fails, your funds will be automatically refunded to the original address.',
        },
        {
          q: 'Does Enhanced Privacy mode cost more?',
          a: 'May slightly increase gas fees (based on your max increase setting), usually within 10%.',
        },
        {
          q: 'Which wallets are supported?',
          a: 'TRON: TronLink etc. Ethereum/BSC: MetaMask, WalletConnect and other major wallets.',
        },
      ],
    },
  };

  const t = content[language];

  return (
    <div className="min-h-screen bg-background">
      <Header onWalletChange={setWallet} />
      
      <main className="pt-20 pb-8 px-4">
        <div className="container mx-auto max-w-4xl">
          {/* Back Link */}
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            {t.backToHome}
          </Link>

          {/* Title */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 mb-2">
              <BookOpen className="w-6 h-6 text-primary" />
              <h1 className="text-2xl font-bold">{t.title}</h1>
            </div>
            <p className="text-muted-foreground text-sm">{t.subtitle}</p>
          </div>

          {/* Feature 1: Cross-Chain Swap */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Repeat className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <CardTitle>{t.feature1Title}</CardTitle>
                  <CardDescription>{t.feature1Subtitle}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t.feature1Intro}</p>
              
              <div className="space-y-2">
                <h4 className="font-medium text-sm flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  使用步骤 / Steps
                </h4>
                <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground pl-2">
                  {t.feature1Steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-2 text-sm">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                  <span className="text-muted-foreground">{t.feature1Fees}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Shield className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  <span className="text-muted-foreground">{t.feature1Security}</span>
                </div>
              </div>

              <Button asChild variant="outline" size="sm">
                <Link to="/mobile-swap" className="gap-2">
                  开始使用 / Start <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Feature 2: Flash Swap */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-yellow-500/10 rounded-lg">
                  <Zap className="w-6 h-6 text-yellow-500" />
                </div>
                <div>
                  <CardTitle>{t.feature2Title}</CardTitle>
                  <CardDescription>{t.feature2Subtitle}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t.feature2Intro}</p>
              
              <div className="space-y-2">
                <h4 className="font-medium text-sm flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  使用步骤 / Steps
                </h4>
                <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground pl-2">
                  {t.feature2Steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-2 text-sm">
                <div className="flex items-start gap-2">
                  <RefreshCw className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                  <span className="text-muted-foreground">{t.feature2Rates}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Shield className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
                  <span className="text-muted-foreground">{t.feature2Slippage}</span>
                </div>
              </div>

              <Button asChild variant="outline" size="sm">
                <Link to="/flash-swap" className="gap-2">
                  开始使用 / Start <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Feature 3: Enhanced Privacy */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-500/10 rounded-lg">
                  <Lock className="w-6 h-6 text-purple-500" />
                </div>
                <div>
                  <CardTitle>{t.feature3Title}</CardTitle>
                  <CardDescription>{t.feature3Subtitle}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t.feature3Intro}</p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {t.feature3Benefits.map((benefit, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <EyeOff className="w-4 h-4 text-purple-500 shrink-0" />
                    <span className="text-muted-foreground">{benefit}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="font-medium text-sm flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  使用步骤 / Steps
                </h4>
                <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground pl-2">
                  {t.feature3Steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <Alert className="border-purple-500/20 bg-purple-500/5">
                <Info className="h-4 w-4 text-purple-500" />
                <AlertDescription className="text-sm">
                  {t.feature3Note}
                </AlertDescription>
              </Alert>

              <Button asChild variant="outline" size="sm">
                <Link to="/privacy" className="gap-2">
                  开始使用 / Start <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* How It Works */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5" />
                {t.howItWorksTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div className="p-4 rounded-lg bg-muted/50">
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-primary" />
                    {t.howItWorks1Title}
                  </h4>
                  <p className="text-sm text-muted-foreground">{t.howItWorks1Desc}</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-yellow-500" />
                    {t.howItWorks2Title}
                  </h4>
                  <p className="text-sm text-muted-foreground">{t.howItWorks2Desc}</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-purple-500" />
                    {t.howItWorks3Title}
                  </h4>
                  <p className="text-sm text-muted-foreground">{t.howItWorks3Desc}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Security Tips */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-green-500" />
                {t.securityTitle}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {t.securityItems.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5 shrink-0" />
                    <span className="text-muted-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* FAQ */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5" />
                {t.faqTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {t.faq.map((item, i) => (
                <div key={i} className="pb-4 border-b border-border last:border-0 last:pb-0">
                  <h4 className="font-medium text-sm mb-1">{item.q}</h4>
                  <p className="text-sm text-muted-foreground">{item.a}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Link to Disclaimer */}
          <div className="text-center">
            <Button asChild variant="link">
              <Link to="/disclaimer" className="gap-2">
                <FileText className="w-4 h-4" />
                查看免责声明 / View Disclaimer
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Guide;
