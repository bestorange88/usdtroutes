import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/hooks/useLanguage";
import { useState } from "react";
import {
  ArrowLeft,
  FileText,
  Scale,
  Shield,
  AlertTriangle,
  Info,
} from "lucide-react";

type WalletInfo = { type: "tron" | "evm" | null; address: string | null; chain: string };

const Disclaimer = () => {
  const { language } = useLanguage();
  const [wallet, setWallet] = useState<WalletInfo>({ type: null, address: null, chain: "" });

  const content = {
    zh: {
      title: '法律声明与免责条款',
      subtitle: '使用本平台前请仔细阅读',
      backToGuide: '返回使用说明',
      lastUpdated: '最后更新',
      
      sections: [
        {
          title: '一、服务性质声明',
          icon: 'info',
          content: `本平台（以下简称"我们"）提供跨链数字资产转移、代币兑换及交易隐私增强等技术服务。我们仅提供技术工具和基础设施，不参与任何资产的托管、保管或管理。

使用本平台的服务即表示您理解并同意：
• 我们是技术服务提供方，不是金融机构或投资顾问
• 所有交易由用户自主发起，我们不对交易决策提供任何建议
• 数字资产的所有权始终归用户所有，我们无权也无法控制您的资产`
        },
        {
          title: '二、风险提示',
          icon: 'warning',
          content: `数字资产和区块链交易存在固有风险，包括但不限于：

1. 市场风险
• 数字资产价格波动剧烈，可能在短时间内大幅上涨或下跌
• 流动性风险可能导致无法以预期价格完成交易

2. 技术风险
• 智能合约可能存在漏洞或被利用
• 跨链桥可能遭受攻击或出现故障
• 网络拥堵可能导致交易延迟或失败

3. 操作风险
• 错误的地址输入可能导致资金永久丢失
• 私钥或助记词泄露可能导致资产被盗
• 区块链交易不可逆，无法撤销

4. 监管风险
• 各司法管辖区对数字资产的法规可能不同且随时变化
• 用户有责任了解并遵守当地法律法规`
        },
        {
          title: '三、免责条款',
          icon: 'scale',
          content: `在法律允许的最大范围内，我们对以下情况不承担任何责任：

1. 直接或间接损失
• 因使用或无法使用本服务而导致的任何直接、间接、附带、特殊或后果性损失
• 包括但不限于利润损失、商誉损失、数据丢失或其他无形损失

2. 第三方服务
• 跨链桥、DEX、钱包等第三方服务的任何故障或损失
• 第三方服务提供商的行为或疏忽

3. 不可抗力
• 因网络攻击、系统故障、自然灾害、政府行为等不可控因素导致的损失

4. 用户行为
• 因用户操作失误、设备问题或安全疏忽导致的损失
• 因用户违反使用条款或法律法规导致的后果`
        },
        {
          title: '四、增强隐私功能声明',
          icon: 'shield',
          content: `关于本平台提供的"增强隐私"功能，特此声明：

1. 功能用途
• 此功能仅用于提升合法交易的隐私性和防止 MEV（矿工可提取价值）攻击
• 通过私有交易通道发送交易，减少交易信息在公开内存池的曝光

2. 合规声明
• 此功能不改变数字资产的性质或来源
• 不用于任何洗钱、逃税或其他非法目的
• 用户有责任确保其交易符合当地法律法规

3. 责任限制
• 我们不对通过私有通道发送的交易的最终确认状态负责
• 私有 RPC 提供商（如 Flashbots）的服务可用性不在我们控制范围内`
        },
        {
          title: '五、用户责任',
          icon: 'info',
          content: `使用本平台服务，用户同意：

1. 合规使用
• 遵守所在司法管辖区的所有适用法律法规
• 不将本服务用于任何非法目的
• 对自己的交易行为承担全部责任

2. 资格确认
• 用户已达到所在地区法定年龄
• 用户有权进行数字资产交易
• 用户不在任何制裁名单上

3. 安全责任
• 妥善保管私钥、助记词和账户凭证
• 使用安全的网络环境和设备
• 及时更新软件并采取必要的安全措施`
        },
        {
          title: '六、知识产权',
          icon: 'info',
          content: `• 本平台的所有内容、设计、代码和商标均为我们或授权方所有
• 未经书面授权，不得复制、修改或分发本平台的任何内容
• 用户保留其提供内容的所有权，但授予我们使用该内容提供服务的许可`
        },
        {
          title: '七、服务变更与终止',
          icon: 'info',
          content: `• 我们保留随时修改、暂停或终止服务的权利
• 服务变更将通过平台公告通知用户
• 对于服务终止，我们将提供合理的通知期限（如适用）`
        },
        {
          title: '八、争议解决',
          icon: 'scale',
          content: `• 本声明受相关法律管辖
• 任何争议应首先通过友好协商解决
• 如协商不成，双方同意提交至有管辖权的仲裁机构解决`
        },
        {
          title: '九、联系方式',
          icon: 'info',
          content: `如有任何问题或疑虑，请通过以下方式联系我们：
• 官方网站：[您的网站地址]
• 电子邮件：[您的邮箱地址]
• 社交媒体：[您的社交媒体链接]

我们承诺在合理时间内回复您的询问。`
        },
      ],
      
      acceptance: '使用本平台即表示您已阅读、理解并同意本声明的所有条款。如果您不同意任何条款，请立即停止使用本平台。',
    },
    en: {
      title: 'Legal Disclaimer',
      subtitle: 'Please read carefully before using this platform',
      backToGuide: 'Back to Guide',
      lastUpdated: 'Last Updated',
      
      sections: [
        {
          title: '1. Nature of Service',
          icon: 'info',
          content: `This platform ("we", "us") provides technical services including cross-chain digital asset transfers, token swaps, and transaction privacy enhancement. We only provide technical tools and infrastructure; we do not participate in any custody, safekeeping, or management of assets.

By using our services, you understand and agree that:
• We are a technical service provider, not a financial institution or investment advisor
• All transactions are initiated by users; we do not provide any advice on transaction decisions
• Ownership of digital assets always belongs to users; we have no right or ability to control your assets`
        },
        {
          title: '2. Risk Disclosure',
          icon: 'warning',
          content: `Digital assets and blockchain transactions carry inherent risks, including but not limited to:

1. Market Risk
• Digital asset prices are highly volatile and may rise or fall significantly in a short time
• Liquidity risks may prevent transactions from completing at expected prices

2. Technical Risk
• Smart contracts may contain vulnerabilities or be exploited
• Cross-chain bridges may be attacked or malfunction
• Network congestion may cause transaction delays or failures

3. Operational Risk
• Incorrect address input may result in permanent loss of funds
• Exposure of private keys or seed phrases may lead to asset theft
• Blockchain transactions are irreversible and cannot be undone

4. Regulatory Risk
• Regulations on digital assets vary across jurisdictions and may change at any time
• Users are responsible for understanding and complying with local laws and regulations`
        },
        {
          title: '3. Limitation of Liability',
          icon: 'scale',
          content: `To the maximum extent permitted by law, we are not liable for:

1. Direct or Indirect Losses
• Any direct, indirect, incidental, special, or consequential losses arising from the use or inability to use this service
• Including but not limited to loss of profits, goodwill, data, or other intangible losses

2. Third-Party Services
• Any failures or losses from cross-chain bridges, DEXs, wallets, or other third-party services
• Actions or omissions of third-party service providers

3. Force Majeure
• Losses caused by uncontrollable factors such as cyber attacks, system failures, natural disasters, or government actions

4. User Conduct
• Losses due to user error, device issues, or security negligence
• Consequences of users violating terms of use or laws and regulations`
        },
        {
          title: '4. Enhanced Privacy Feature Disclaimer',
          icon: 'shield',
          content: `Regarding the "Enhanced Privacy" feature provided by this platform:

1. Purpose
• This feature is solely for improving transaction privacy and preventing MEV (Miner Extractable Value) attacks
• Sends transactions through private channels to reduce exposure in public mempools

2. Compliance Statement
• This feature does not change the nature or source of digital assets
• Not intended for money laundering, tax evasion, or any illegal purposes
• Users are responsible for ensuring their transactions comply with local laws

3. Limitation of Liability
• We are not responsible for the final confirmation status of transactions sent through private channels
• Service availability of private RPC providers (e.g., Flashbots) is beyond our control`
        },
        {
          title: '5. User Responsibilities',
          icon: 'info',
          content: `By using this platform, users agree to:

1. Compliant Use
• Comply with all applicable laws and regulations in your jurisdiction
• Not use this service for any illegal purposes
• Take full responsibility for your transaction activities

2. Eligibility
• User has reached the legal age in their region
• User is entitled to conduct digital asset transactions
• User is not on any sanctions lists

3. Security Responsibility
• Properly safeguard private keys, seed phrases, and account credentials
• Use secure network environments and devices
• Keep software updated and take necessary security measures`
        },
        {
          title: '6. Intellectual Property',
          icon: 'info',
          content: `• All content, design, code, and trademarks of this platform are owned by us or licensors
• No content may be copied, modified, or distributed without written authorization
• Users retain ownership of their provided content but grant us license to use it for service provision`
        },
        {
          title: '7. Service Modification and Termination',
          icon: 'info',
          content: `• We reserve the right to modify, suspend, or terminate services at any time
• Service changes will be notified to users through platform announcements
• For service termination, we will provide reasonable notice period (if applicable)`
        },
        {
          title: '8. Dispute Resolution',
          icon: 'scale',
          content: `• This disclaimer is governed by applicable laws
• Any disputes should first be resolved through friendly negotiation
• If negotiation fails, both parties agree to submit to competent arbitration institutions`
        },
        {
          title: '9. Contact Information',
          icon: 'info',
          content: `For any questions or concerns, please contact us through:
• Official Website: [Your website]
• Email: [Your email]
• Social Media: [Your social links]

We are committed to responding to your inquiries within a reasonable time.`
        },
      ],
      
      acceptance: 'By using this platform, you acknowledge that you have read, understood, and agreed to all terms in this disclaimer. If you do not agree to any terms, please stop using this platform immediately.',
    },
  };

  const t = content[language];

  const getIcon = (iconType: string) => {
    switch (iconType) {
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'scale':
        return <Scale className="w-5 h-5 text-blue-500" />;
      case 'shield':
        return <Shield className="w-5 h-5 text-purple-500" />;
      default:
        return <Info className="w-5 h-5 text-muted-foreground" />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header onWalletChange={setWallet} />
      
      <main className="pt-20 pb-8 px-4">
        <div className="container mx-auto max-w-4xl">
          {/* Back Link */}
          <Link 
            to="/guide" 
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            {t.backToGuide}
          </Link>

          {/* Title */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 mb-2">
              <FileText className="w-6 h-6 text-primary" />
              <h1 className="text-2xl font-bold">{t.title}</h1>
            </div>
            <p className="text-muted-foreground text-sm">{t.subtitle}</p>
            <p className="text-xs text-muted-foreground mt-2">
              {t.lastUpdated}: 2024-01-01
            </p>
          </div>

          {/* Sections */}
          <div className="space-y-6">
            {t.sections.map((section, index) => (
              <Card key={index}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    {getIcon(section.icon)}
                    {section.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
                    {section.content}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Acceptance */}
          <Card className="mt-8 border-primary/20 bg-primary/5">
            <CardContent className="pt-6">
              <p className="text-sm text-center font-medium">
                {t.acceptance}
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default Disclaimer;
