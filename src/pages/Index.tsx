import { Header } from "@/components/Header";
import { SwapCard } from "@/components/SwapCard";
import { Stats } from "@/components/Stats";
import { Features } from "@/components/Features";

const Index = () => {
  return (
    <div className="min-h-screen">
      <Header />
      
      <main className="container mx-auto px-4 pt-24 pb-16">
        {/* Hero Section */}
        <section className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4">
            <span className="text-gradient-primary">Cross-Chain</span> USDT Router
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
            Bridge your TRC20 USDT to Ethereum or BNB Chain with optimal routes, 
            lowest fees, and lightning-fast execution.
          </p>
        </section>

        {/* Stats */}
        <section className="mb-12">
          <Stats />
        </section>

        {/* Swap Card */}
        <section className="mb-16">
          <SwapCard />
        </section>

        {/* Features */}
        <section>
          <h2 className="text-2xl font-bold text-center mb-8">Why Choose Router?</h2>
          <Features />
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© 2024 Router Protocol. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
