import { ArrowUpRight, TrendingUp, Users, Repeat } from "lucide-react";

const stats = [
  { label: "Total Volume", value: "$2.4B+", icon: TrendingUp, change: "+12.5%" },
  { label: "Transactions", value: "1.2M+", icon: Repeat, change: "+8.3%" },
  { label: "Active Users", value: "45K+", icon: Users, change: "+24.1%" },
];

export const Stats = () => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
      {stats.map((stat) => (
        <div key={stat.label} className="glass rounded-xl p-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <stat.icon className="w-4 h-4 text-primary" />
            <span className="text-sm text-muted-foreground">{stat.label}</span>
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
