import { useState, useEffect } from "react";
import { TrendingUp, Repeat, Clock, Loader2 } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import { supabase } from "@/integrations/supabase/client";

interface StatsData {
  totalVolume: number;
  transactionCount: number;
  avgCompletionMinutes: number;
}

export const Stats = () => {
  const { t } = useLanguage();
  const [statsData, setStatsData] = useState<StatsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        // Query total volume and count from completed orders
        const { data: orders, error } = await supabase
          .from('orders')
          .select('amount, status, created_at, updated_at');

        if (error) {
          console.error('Error fetching stats:', error);
          setIsLoading(false);
          return;
        }

        const completedOrders = (orders || []).filter(o => o.status === 'completed');
        const allOrders = orders || [];

        const totalVolume = allOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
        const transactionCount = allOrders.length;

        // Calculate average completion time for completed orders
        let avgMinutes = 0;
        if (completedOrders.length > 0) {
          const totalMinutes = completedOrders.reduce((sum, o) => {
            const created = new Date(o.created_at).getTime();
            const updated = new Date(o.updated_at).getTime();
            return sum + (updated - created) / (1000 * 60);
          }, 0);
          avgMinutes = totalMinutes / completedOrders.length;
        }

        setStatsData({
          totalVolume,
          transactionCount,
          avgCompletionMinutes: Math.round(avgMinutes) || 0,
        });
      } catch (err) {
        console.error('Stats fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  const formatVolume = (volume: number): string => {
    if (volume >= 1_000_000_000) return `$${(volume / 1_000_000_000).toFixed(1)}B`;
    if (volume >= 1_000_000) return `$${(volume / 1_000_000).toFixed(1)}M`;
    if (volume >= 1_000) return `$${(volume / 1_000).toFixed(1)}K`;
    return `$${volume.toFixed(0)}`;
  };

  const formatCount = (count: number): string => {
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
    if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
    return count.toString();
  };

  const stats = [
    {
      labelKey: "totalVolume" as const,
      value: statsData ? formatVolume(statsData.totalVolume) : '--',
      icon: TrendingUp,
    },
    {
      labelKey: "transactions" as const,
      value: statsData ? formatCount(statsData.transactionCount) : '--',
      icon: Repeat,
    },
    {
      labelKey: "avgTime" as const,
      value: statsData
        ? statsData.avgCompletionMinutes > 0
          ? `~${statsData.avgCompletionMinutes}min`
          : '--'
        : '--',
      icon: Clock,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
      {stats.map((stat) => (
        <div key={stat.labelKey} className="glass rounded-xl p-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <stat.icon className="w-4 h-4 text-primary" />
            <span className="text-sm text-muted-foreground">{t(stat.labelKey)}</span>
          </div>
          <div className="text-2xl font-bold mb-1">
            {isLoading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : stat.value}
          </div>
        </div>
      ))}
    </div>
  );
};
