import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLanguage } from "@/hooks/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Shield,
  ArrowLeft,
  Settings,
  Send,
  History,
  Info,
  Lock,
  Eye,
  EyeOff,
  ExternalLink,
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react";

type WalletInfo = { type: "tron" | "evm" | null; address: string | null; chain: string };

interface PrivacySettings {
  enabled: boolean;
  provider: 'auto' | 'flashbots' | 'mev_blocker';
  maxGasIncreasePercent: number;
}

interface PrivacyTransfer {
  id: string;
  createdAt: string;
  recipient: string;
  amountEth: string;
  txHash?: string;
  status: 'pending' | 'sent' | 'confirmed' | 'failed';
  viaPrivateRelay: boolean;
}

const Privacy = () => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [wallet, setWallet] = useState<WalletInfo>({ type: null, address: null, chain: "" });
  const [activeTab, setActiveTab] = useState<'settings' | 'transfer' | 'history'>('settings');
  
  // Settings state
  const [settings, setSettings] = useState<PrivacySettings>({
    enabled: false,
    provider: 'auto',
    maxGasIncreasePercent: 10,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  
  // Transfer state
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);
  
  // History state
  const [transfers, setTransfers] = useState<PrivacyTransfer[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  
  // Relayer info state
  const [relayerInfo, setRelayerInfo] = useState<{ configured: boolean; address?: string; balance?: string } | null>(null);

  const translations = {
    zh: {
      title: '增强隐私',
      subtitle: '通过私有交易通道发送ETH，避免MEV抢跑',
      disclaimer: '增强隐私模式仅用于提升交易安全与隐私，不改变资产性质，也不用于任何非法用途。',
      settingsTab: '设置',
      transferTab: '发送',
      historyTab: '历史',
      enablePrivacy: '启用增强隐私模式',
      enablePrivacyDesc: '通过私有RPC发送交易，避免公开mempool曝光',
      provider: '私有RPC提供商',
      providerAuto: '自动选择',
      providerFlashbots: 'Flashbots Protect',
      providerMevBlocker: 'MEV Blocker',
      maxGasIncrease: '最大Gas增加',
      maxGasIncreaseDesc: '相比普通交易，允许的最大额外Gas费用',
      saveSettings: '保存设置',
      saving: '保存中...',
      settingsSaved: '设置已保存',
      recipientAddress: '接收地址',
      recipientPlaceholder: '0x...',
      amountEth: '金额 (ETH)',
      noteOptional: '备注（可选）',
      sendPrivate: '发送私有交易',
      sending: '发送中...',
      connectWallet: '请先连接钱包',
      invalidAddress: '无效的ETH地址',
      invalidAmount: '请输入有效金额',
      transferSuccess: '交易已提交',
      transferFailed: '交易失败',
      noHistory: '暂无交易记录',
      time: '时间',
      recipient: '接收地址',
      amountCol: '金额',
      status: '状态',
      txHash: '交易哈希',
      private: '私有',
      statusPending: '待处理',
      statusSent: '已发送',
      statusConfirmed: '已确认',
      statusFailed: '失败',
      viewOnExplorer: '在区块浏览器查看',
      howItWorks: '工作原理',
      howItWorksP1: '普通交易会先进入公开的mempool，任何人都可以看到您的交易详情。MEV机器人可能会抢跑您的交易或进行三明治攻击。',
      howItWorksP2: '增强隐私模式通过私有交易中继（如Flashbots）直接将交易发送给区块构建者，跳过公开mempool，从而：',
      benefit1: '防止MEV抢跑攻击',
      benefit2: '避免大额转账被追踪',
      benefit3: '保护交易隐私',
      backToHome: '返回首页',
    },
    en: {
      title: 'Enhanced Privacy',
      subtitle: 'Send ETH via private transaction relay to avoid MEV',
      disclaimer: 'Enhanced privacy mode is solely for improving transaction security and privacy, does not change asset nature, and is not for any illegal purposes.',
      settingsTab: 'Settings',
      transferTab: 'Send',
      historyTab: 'History',
      enablePrivacy: 'Enable Enhanced Privacy',
      enablePrivacyDesc: 'Send transactions via private RPC, avoiding public mempool exposure',
      provider: 'Private RPC Provider',
      providerAuto: 'Auto Select',
      providerFlashbots: 'Flashbots Protect',
      providerMevBlocker: 'MEV Blocker',
      maxGasIncrease: 'Max Gas Increase',
      maxGasIncreaseDesc: 'Maximum additional gas fee compared to normal transactions',
      saveSettings: 'Save Settings',
      saving: 'Saving...',
      settingsSaved: 'Settings Saved',
      recipientAddress: 'Recipient Address',
      recipientPlaceholder: '0x...',
      amountEth: 'Amount (ETH)',
      noteOptional: 'Note (optional)',
      sendPrivate: 'Send Private Transaction',
      sending: 'Sending...',
      connectWallet: 'Please connect wallet first',
      invalidAddress: 'Invalid ETH address',
      invalidAmount: 'Please enter a valid amount',
      transferSuccess: 'Transaction submitted',
      transferFailed: 'Transaction failed',
      noHistory: 'No transactions yet',
      time: 'Time',
      recipient: 'Recipient',
      amountCol: 'Amount',
      status: 'Status',
      txHash: 'TX Hash',
      private: 'Private',
      statusPending: 'Pending',
      statusSent: 'Sent',
      statusConfirmed: 'Confirmed',
      statusFailed: 'Failed',
      viewOnExplorer: 'View on Explorer',
      howItWorks: 'How It Works',
      howItWorksP1: 'Normal transactions enter the public mempool where anyone can see your transaction details. MEV bots can front-run your transactions or perform sandwich attacks.',
      howItWorksP2: 'Enhanced privacy mode sends transactions directly to block builders via private relays (like Flashbots), bypassing the public mempool:',
      benefit1: 'Prevent MEV front-running attacks',
      benefit2: 'Avoid large transfer tracking',
      benefit3: 'Protect transaction privacy',
      backToHome: 'Back to Home',
    },
  };

  const t = translations[language];

  // Load settings and relayer info
  useEffect(() => {
    loadRelayerInfo();
    if (wallet.address) {
      loadSettings();
      loadHistory();
    }
  }, [wallet.address]);

  const loadRelayerInfo = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/privacy-api/relayer-info`,
        { method: 'GET' }
      );
      if (response.ok) {
        const data = await response.json();
        setRelayerInfo(data);
      }
    } catch (error) {
      console.error('Error loading relayer info:', error);
    }
  };

  const loadSettings = async () => {
    if (!wallet.address) return;
    
    try {
      const { data, error } = await supabase.functions.invoke('privacy-api/settings', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        body: null,
      });
      
      // Use query params for GET request
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/privacy-api/settings?walletAddress=${wallet.address}`,
        { method: 'GET' }
      );
      
      if (response.ok) {
        const settingsData = await response.json();
        setSettings(settingsData);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const loadHistory = async () => {
    if (!wallet.address) return;
    
    setLoadingHistory(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/privacy-api/history?walletAddress=${wallet.address}`,
        { method: 'GET' }
      );
      
      if (response.ok) {
        const data = await response.json();
        setTransfers(data.transfers || []);
      }
    } catch (error) {
      console.error('Error loading history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const saveSettings = async () => {
    if (!wallet.address) {
      toast({ title: t.connectWallet, variant: "destructive" });
      return;
    }

    setSavingSettings(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/privacy-api/settings`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            walletAddress: wallet.address,
            ...settings,
          }),
        }
      );

      if (response.ok) {
        toast({ title: t.settingsSaved });
      } else {
        throw new Error('Failed to save settings');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      toast({ title: 'Error saving settings', variant: "destructive" });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTransfer = async () => {
    if (!wallet.address) {
      toast({ title: t.connectWallet, variant: "destructive" });
      return;
    }

    if (!recipient || !/^0x[a-fA-F0-9]{40}$/.test(recipient)) {
      toast({ title: t.invalidAddress, variant: "destructive" });
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast({ title: t.invalidAmount, variant: "destructive" });
      return;
    }

    setIsTransferring(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/privacy-api/eth-transfer`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            walletAddress: wallet.address,
            recipient,
            amountEth: amount,
            note,
          }),
        }
      );

      const data = await response.json();

      if (response.ok && data.success) {
        toast({ title: t.transferSuccess, description: `TX: ${data.transfer.txHash?.slice(0, 10)}...` });
        setRecipient("");
        setAmount("");
        setNote("");
        loadHistory();
      } else {
        throw new Error(data.error || 'Transfer failed');
      }
    } catch (error) {
      console.error('Transfer error:', error);
      toast({ title: t.transferFailed, variant: "destructive" });
    } finally {
      setIsTransferring(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="gap-1"><Clock className="w-3 h-3" />{t.statusPending}</Badge>;
      case 'sent':
        return <Badge variant="outline" className="gap-1 text-primary border-primary"><Send className="w-3 h-3" />{t.statusSent}</Badge>;
      case 'confirmed':
        return <Badge variant="default" className="gap-1 bg-green-600"><CheckCircle className="w-3 h-3" />{t.statusConfirmed}</Badge>;
      case 'failed':
        return <Badge variant="destructive" className="gap-1"><XCircle className="w-3 h-3" />{t.statusFailed}</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header onWalletChange={setWallet} />
      
      <main className="pt-20 pb-8 px-4">
        <div className="container mx-auto max-w-4xl">
          {/* Back Link */}
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4 md:hidden"
          >
            <ArrowLeft className="w-4 h-4" />
            {t.backToHome}
          </Link>

          {/* Title */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 mb-2">
              <Shield className="w-6 h-6 text-primary" />
              <h1 className="text-2xl font-bold">{t.title}</h1>
            </div>
            <p className="text-muted-foreground text-sm">{t.subtitle}</p>
          </div>

          {/* Disclaimer */}
          <Alert className="mb-6 border-primary/20 bg-primary/5">
            <Info className="h-4 w-4 text-primary" />
            <AlertDescription className="text-sm">
              {t.disclaimer}
            </AlertDescription>
          </Alert>

          {/* Tabs */}
          <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
            <Button
              variant={activeTab === 'settings' ? 'default' : 'outline'}
              onClick={() => setActiveTab('settings')}
              className="flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              {t.settingsTab}
            </Button>
            <Button
              variant={activeTab === 'transfer' ? 'default' : 'outline'}
              onClick={() => setActiveTab('transfer')}
              className="flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              {t.transferTab}
            </Button>
            <Button
              variant={activeTab === 'history' ? 'default' : 'outline'}
              onClick={() => setActiveTab('history')}
              className="flex items-center gap-2"
            >
              <History className="w-4 h-4" />
              {t.historyTab}
            </Button>
          </div>

          {/* Settings Tab */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* Relayer Status */}
              <Card className={relayerInfo?.configured ? "border-green-500/20 bg-green-500/5" : "border-yellow-500/20 bg-yellow-500/5"}>
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {relayerInfo?.configured ? (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <Clock className="w-5 h-5 text-yellow-500" />
                      )}
                      <div>
                        <p className="font-medium text-sm">
                          {relayerInfo?.configured ? (language === 'zh' ? 'Relayer 已配置' : 'Relayer Configured') : (language === 'zh' ? 'Relayer 未配置' : 'Relayer Not Configured')}
                        </p>
                        {relayerInfo?.configured && (
                          <p className="text-xs text-muted-foreground font-mono">
                            {relayerInfo.address?.slice(0, 6)}...{relayerInfo.address?.slice(-4)} | {parseFloat(relayerInfo.balance || '0').toFixed(4)} ETH
                          </p>
                        )}
                      </div>
                    </div>
                    {relayerInfo?.configured && (
                      <Badge variant="outline" className="text-green-500 border-green-500/50">
                        {language === 'zh' ? '可用' : 'Ready'}
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="w-5 h-5" />
                    {t.enablePrivacy}
                  </CardTitle>
                  <CardDescription>{t.enablePrivacyDesc}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {settings.enabled ? <Eye className="w-5 h-5 text-primary" /> : <EyeOff className="w-5 h-5 text-muted-foreground" />}
                      <span className="font-medium">{t.enablePrivacy}</span>
                    </div>
                    <Switch
                      checked={settings.enabled}
                      onCheckedChange={(checked) => setSettings({ ...settings, enabled: checked })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>{t.provider}</Label>
                    <Select
                      value={settings.provider}
                      onValueChange={(value: any) => setSettings({ ...settings, provider: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">{t.providerAuto}</SelectItem>
                        <SelectItem value="flashbots">{t.providerFlashbots}</SelectItem>
                        <SelectItem value="mev_blocker">{t.providerMevBlocker}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <Label>{t.maxGasIncrease}</Label>
                      <span className="text-sm text-muted-foreground">{settings.maxGasIncreasePercent}%</span>
                    </div>
                    <Slider
                      value={[settings.maxGasIncreasePercent]}
                      onValueChange={([value]) => setSettings({ ...settings, maxGasIncreasePercent: value })}
                      min={0}
                      max={50}
                      step={5}
                    />
                    <p className="text-xs text-muted-foreground">{t.maxGasIncreaseDesc}</p>
                  </div>

                  <Button onClick={saveSettings} disabled={savingSettings} className="w-full">
                    {savingSettings ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />{t.saving}</> : t.saveSettings}
                  </Button>
                </CardContent>
              </Card>

              {/* How it works */}
              <Card>
                <CardHeader>
                  <CardTitle>{t.howItWorks}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm text-muted-foreground">
                  <p>{t.howItWorksP1}</p>
                  <p>{t.howItWorksP2}</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>{t.benefit1}</li>
                    <li>{t.benefit2}</li>
                    <li>{t.benefit3}</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Transfer Tab */}
          {activeTab === 'transfer' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="w-5 h-5" />
                  {t.sendPrivate}
                </CardTitle>
                {settings.enabled && (
                  <Badge variant="outline" className="w-fit gap-1">
                    <Shield className="w-3 h-3" />
                    {t.private}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>{t.recipientAddress}</Label>
                  <Input
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder={t.recipientPlaceholder}
                    className="font-mono"
                  />
                </div>

                <div className="space-y-2">
                  <Label>{t.amountEth}</Label>
                  <Input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.1"
                    step="0.001"
                  />
                </div>

                <div className="space-y-2">
                  <Label>{t.noteOptional}</Label>
                  <Input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder=""
                  />
                </div>

                <Button
                  onClick={handleTransfer}
                  disabled={!wallet.address || isTransferring}
                  className="w-full"
                >
                  {isTransferring ? (
                    <><Loader2 className="w-4 h-4 animate-spin mr-2" />{t.sending}</>
                  ) : !wallet.address ? (
                    t.connectWallet
                  ) : (
                    <><Send className="w-4 h-4 mr-2" />{t.sendPrivate}</>
                  )}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* History Tab */}
          {activeTab === 'history' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="w-5 h-5" />
                  {t.historyTab}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loadingHistory ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : transfers.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    {t.noHistory}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t.time}</TableHead>
                          <TableHead>{t.recipient}</TableHead>
                          <TableHead>{t.amountCol}</TableHead>
                          <TableHead>{t.status}</TableHead>
                          <TableHead>{t.txHash}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {transfers.map((tx) => (
                          <TableRow key={tx.id}>
                            <TableCell className="text-xs">
                              {new Date(tx.createdAt).toLocaleString()}
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {tx.recipient.slice(0, 6)}...{tx.recipient.slice(-4)}
                            </TableCell>
                            <TableCell>
                              {tx.amountEth} ETH
                              {tx.viaPrivateRelay && (
                                <Shield className="w-3 h-3 inline ml-1 text-primary" />
                              )}
                            </TableCell>
                            <TableCell>{getStatusBadge(tx.status)}</TableCell>
                            <TableCell>
                              {tx.txHash ? (
                                <a
                                  href={`https://etherscan.io/tx/${tx.txHash}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-mono text-primary hover:underline flex items-center gap-1"
                                >
                                  {tx.txHash.slice(0, 8)}...
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                '-'
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
};

export default Privacy;
