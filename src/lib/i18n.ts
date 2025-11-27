export type Language = 'zh' | 'en';

export const translations = {
  zh: {
    // Header
    swap: '兑换',
    history: '历史记录',
    docs: '文档',
    connectWallet: '连接钱包',
    connecting: '连接中...',
    disconnect: '断开连接',
    balance: '余额',

    // Swap Card
    crossChainSwap: '跨链兑换',
    from: '从',
    to: '到',
    balanceLabel: '余额',
    destinationAddress: '目标地址',
    totalFee: '总费用',
    platformFee: '平台手续费',
    bridgeFee: '跨链手续费',
    estTime: '预计时间',
    minutes: '分钟',
    startSwap: '开始兑换',
    enterDestination: '输入目标地址',
    addressBlocked: '地址已被封禁',
    processing: '处理中...',

    // Chain names
    ethereum: '以太坊',
    bsc: '币安智能链',
    tron: '波场',

    // Route Visualization
    bridge: '跨链桥',
    
    // Address Risk
    addressVerified: '地址已验证',
    lowRisk: '低风险',
    mediumRisk: '中等风险警告',
    highRisk: '高风险警告',
    addressBlockedTitle: '地址已封禁',
    riskScore: '风险评分',
    destination: '目标地址',
    transactionBlocked: '交易已封禁',
    transactionBlockedDesc: '该地址已被标记，无法通过我们的路由器接收转账。请验证地址或联系客服。',
    highRiskWarning: '高风险警告',
    highRiskDesc: '该地址显示高风险指标，我们强烈建议不要继续。为保护您的资金，转账已被阻止。',
    iUnderstandProceed: '我了解，继续',
    viewFullReport: '查看完整报告',
    noRiskDetected: '地址已验证 - 未检测到风险',
    invalidAddress: '请输入有效的 EVM 地址',
    source: '来源',
    checked: '检查时间',
    justNow: '刚刚',

    // Transaction Status
    transactionStatus: '交易状态',
    close: '关闭',
    done: '完成',
    failed: '失败',
    pending: '待处理',
    processingStatus: '处理中...',
    transactionCompleted: '交易完成！',
    transactionCompletedDesc: '您的代币已成功转移到目标钱包。',
    transactionFailed: '交易失败',
    transactionFailedDesc: '出现问题。您的资金是安全的，将自动退还。',
    contactSupport: '联系客服',
    viewOnExplorer: '在区块浏览器查看',

    // Wallet
    selectWallet: '选择钱包',
    installTronLink: '安装 TronLink',
    connectTronWallet: '连接波场钱包',
    connectEthBsc: '连接以太坊 / 币安链',
    scanWithMobile: '使用手机钱包扫描',

    // Stats
    totalVolume: '总交易量',
    transactions: '交易笔数',
    avgTime: '平均时间',
    supportedChains: '支持链数',

    // Features
    features: '功能特点',
    lightningFast: '极速转账',
    lightningFastDesc: '跨链转账只需几分钟完成',
    secureAudited: '安全可靠',
    secureAuditedDesc: '智能合约经过严格安全审计',
    bestRates: '最优汇率',
    bestRatesDesc: '自动寻找最佳跨链路径和汇率',
    multiChain: '多链支持',
    multiChainDesc: '支持波场、以太坊、币安链等主流公链',

    // Hero
    heroTitle: '跨链 USDT 路由器',
    heroSubtitle: '安全、快速地将 USDT 从波场转移到以太坊或币安链',

    // History Page
    noTransactions: '暂无交易记录',
    noTransactionsDesc: '您的跨链交易记录将显示在这里',
    connectToViewHistory: '连接钱包查看您的交易历史',
    orderCreated: '订单已创建',
    orderCreatedDesc: '您的跨链订单已成功提交',
    orderFailed: '订单创建失败',
    deposited: '已存款',
    bridging: '跨链中',
    swapping: '兑换中',
    refunded: '已退款',
    walletRequired: '请先连接钱包',
    
    // Transaction Flow
    insufficientBalance: '余额不足',
    confirmTransaction: '请确认交易',
    confirmTransactionDesc: '请在钱包中确认交易',
    transactionSubmitted: '交易已提交',
    transactionSubmittedDesc: '交易已提交到区块链，请等待确认',
  },
  en: {
    // Header
    swap: 'Swap',
    history: 'History',
    docs: 'Docs',
    connectWallet: 'Connect Wallet',
    connecting: 'Connecting...',
    disconnect: 'Disconnect',
    balance: 'Balance',

    // Swap Card
    crossChainSwap: 'Cross-Chain Swap',
    from: 'From',
    to: 'To',
    balanceLabel: 'Balance',
    destinationAddress: 'Destination Address',
    totalFee: 'Total Fee',
    platformFee: 'Platform Fee',
    bridgeFee: 'Bridge Fee',
    estTime: 'Est. Time',
    minutes: 'min',
    startSwap: 'Start Swap',
    enterDestination: 'Enter Destination Address',
    addressBlocked: 'Address Blocked',
    processing: 'Processing...',

    // Chain names
    ethereum: 'Ethereum',
    bsc: 'BNB Chain',
    tron: 'TRON',

    // Route Visualization
    bridge: 'Bridge',
    
    // Address Risk
    addressVerified: 'Address Verified',
    lowRisk: 'Low Risk',
    mediumRisk: 'Medium Risk Detected',
    highRisk: 'High Risk Warning',
    addressBlockedTitle: 'Address Blocked',
    riskScore: 'Risk Score',
    destination: 'Destination',
    transactionBlocked: 'Transaction Blocked',
    transactionBlockedDesc: 'This address has been flagged and is not eligible to receive transfers through our router. Please verify the address or contact support.',
    highRiskWarning: 'High Risk Warning',
    highRiskDesc: 'This address shows high-risk indicators. We strongly advise against proceeding. Transfer is blocked for your protection.',
    iUnderstandProceed: 'I Understand, Proceed',
    viewFullReport: 'View Full Report',
    noRiskDetected: 'Address verified - No risk detected',
    invalidAddress: 'Please enter a valid EVM address',
    source: 'Source',
    checked: 'Checked',
    justNow: 'Just now',

    // Transaction Status
    transactionStatus: 'Transaction Status',
    close: 'Close',
    done: 'Done',
    failed: 'Failed',
    pending: 'Pending',
    processingStatus: 'Processing...',
    transactionCompleted: 'Transaction Completed!',
    transactionCompletedDesc: 'Your tokens have been successfully transferred to your destination wallet.',
    transactionFailed: 'Transaction Failed',
    transactionFailedDesc: 'Something went wrong. Your funds are safe and will be refunded automatically.',
    contactSupport: 'Contact Support',
    viewOnExplorer: 'View on Explorer',

    // Wallet
    selectWallet: 'Select Wallet',
    installTronLink: 'Install TronLink',
    connectTronWallet: 'Connect TRON Wallet',
    connectEthBsc: 'Connect Ethereum / BSC',
    scanWithMobile: 'Scan with mobile wallet',

    // Stats
    totalVolume: 'Total Volume',
    transactions: 'Transactions',
    avgTime: 'Avg. Time',
    supportedChains: 'Supported Chains',

    // Features
    features: 'Features',
    lightningFast: 'Lightning Fast',
    lightningFastDesc: 'Cross-chain transfers complete in minutes',
    secureAudited: 'Secure & Audited',
    secureAuditedDesc: 'Smart contracts thoroughly security audited',
    bestRates: 'Best Rates',
    bestRatesDesc: 'Automatically finds optimal cross-chain paths',
    multiChain: 'Multi-Chain',
    multiChainDesc: 'Support TRON, Ethereum, BSC and more',

    // Hero
    heroTitle: 'Cross-Chain USDT Router',
    heroSubtitle: 'Securely and quickly transfer USDT from TRON to Ethereum or BSC',

    // History Page
    noTransactions: 'No Transactions Yet',
    noTransactionsDesc: 'Your cross-chain transactions will appear here',
    connectToViewHistory: 'Connect your wallet to view your transaction history',
    orderCreated: 'Order Created',
    orderCreatedDesc: 'Your cross-chain order has been submitted successfully',
    orderFailed: 'Order Creation Failed',
    deposited: 'Deposited',
    bridging: 'Bridging',
    swapping: 'Swapping',
    refunded: 'Refunded',
    walletRequired: 'Please connect wallet first',
    
    // Transaction Flow
    insufficientBalance: 'Insufficient Balance',
    confirmTransaction: 'Please Confirm Transaction',
    confirmTransactionDesc: 'Please confirm the transaction in your wallet',
    transactionSubmitted: 'Transaction Submitted',
    transactionSubmittedDesc: 'Transaction submitted to blockchain, waiting for confirmation',
  },
} as const;

export type TranslationKey = keyof typeof translations.zh;
