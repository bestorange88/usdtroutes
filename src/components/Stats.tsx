import { ArrowUpRight, TrendingUp, Users, Repeat, Clock } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";

export const Stats = () => {
  const { t } = useLanguage();

  const stats = [
    { labelKey: "totalVolume" as const, value: "$2.4B+", icon: TrendingUp, change: "+12.5%" },
    { labelKey: "transactions" as const, value: "1.2M+", icon: Repeat, change: "+8.3%" },
    { labelKey: "avgTime" as const, value: "~3min", icon: Clock, change: "-15%" },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
      {stats.map((stat) => (
        <div key={stat.labelKey} className="glass rounded-xl p-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <stat.icon className="w-4 h-4 text-primary" />
            <span className="text-sm text-muted-foreground">{t(stat.labelKey)}</span>
          </div>
          <div className="text-2xl font-bold mb-1">{stat.value}</div>
          <div className="flex items-center justify-center gap-1 text-xs text-primary">
            <ArrowUpRight className="w-3 h-3" />
            {stat.change}
          </div>
        </div>
      ))}
    </div>
  );
};
