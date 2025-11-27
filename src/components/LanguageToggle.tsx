import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";

export const LanguageToggle = ({ className }: { className?: string }) => {
  const { language, setLanguage } = useLanguage();

  return (
    <div className={cn("flex items-center gap-1 bg-secondary/50 rounded-lg p-1", className)}>
      <button
        onClick={() => setLanguage('zh')}
        className={cn(
          "px-2 py-1 text-xs font-medium rounded transition-colors",
          language === 'zh' 
            ? "bg-primary text-primary-foreground" 
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        中文
      </button>
      <button
        onClick={() => setLanguage('en')}
        className={cn(
          "px-2 py-1 text-xs font-medium rounded transition-colors",
          language === 'en' 
            ? "bg-primary text-primary-foreground" 
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        EN
      </button>
    </div>
  );
};
