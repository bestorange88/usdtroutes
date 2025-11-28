import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { wagmiConfig } from "./lib/wagmi-config";
import { LanguageProvider } from "./hooks/useLanguage";
import Index from "./pages/Index";
import History from "./pages/History";
import MobileSwap from "./pages/MobileSwap";
import FlashSwap from "./pages/FlashSwap";
import Privacy from "./pages/Privacy";
import Guide from "./pages/Guide";
import Disclaimer from "./pages/Disclaimer";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <WagmiProvider config={wagmiConfig}>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/history" element={<History />} />
              <Route path="/mobile" element={<MobileSwap />} />
              <Route path="/flash-swap" element={<FlashSwap />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/guide" element={<Guide />} />
              <Route path="/disclaimer" element={<Disclaimer />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  </WagmiProvider>
);

export default App;
