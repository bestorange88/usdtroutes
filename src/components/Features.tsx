import { Shield, Zap, RefreshCw, DollarSign } from "lucide-react";

const features = [
  {
    icon: Zap,
    title: "Lightning Fast",
    description: "Cross-chain transfers in minutes, not hours",
  },
  {
    icon: Shield,
    title: "Secure & Audited",
    description: "Smart contracts verified by leading auditors",
  },
  {
    icon: RefreshCw,
    title: "Best Routes",
    description: "Automatic selection of optimal bridge paths",
  },
  {
    icon: DollarSign,
    title: "Low Fees",
    description: "Competitive rates with no hidden costs",
  },
];

export const Features = () => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
      {features.map((feature) => (
        <div
          key={feature.title}
          className="group p-4 rounded-xl bg-secondary/30 hover:bg-secondary/50 transition-all duration-300 border border-transparent hover:border-border"
        >
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3 group-hover:bg-primary/20 transition-colors">
            <feature.icon className="w-5 h-5 text-primary" />
          </div>
          <h3 className="font-medium mb-1">{feature.title}</h3>
          <p className="text-sm text-muted-foreground">{feature.description}</p>
        </div>
      ))}
    </div>
  );
};
