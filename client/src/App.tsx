import React, { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { I18nProvider } from "./lib/i18n";
import { registerPilotServiceWorker } from "./lib/offlinePilotStore";
import Dashboard from "./pages/Dashboard";

registerPilotServiceWorker();

const Slopes = lazy(() => import("./pages/Slopes"));
const Missions = lazy(() => import("./pages/Missions"));
const Inspections = lazy(() => import("./pages/Inspections"));
const InspectionDetail = lazy(() => import("./pages/InspectionDetail"));
const ReviewWorkbench = lazy(() => import("./pages/ReviewWorkbench"));
const Reports = lazy(() => import("./pages/Reports"));
const Datasets = lazy(() => import("./pages/Datasets"));
const Compare = lazy(() => import("./pages/Compare"));
const FlightControl = lazy(() => import("./pages/FlightControl"));
const FieldPilot = lazy(() => import("./pages/FieldPilot"));
const RapidModeling = lazy(() => import("./pages/RapidModeling"));
const ProductWebsite = lazy(() => import("./pages/ProductWebsite"));
const AiEdgeConsole = lazy(() => import("./pages/AiEdgeConsole"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F8FC] text-xs text-[#526275] font-mono">
      Loading Recon AI...
    </div>
  );
}

const DEFAULT_WEBSITE_HOSTS = new Set(["www.reconaigeo.com", "reconaigeo.com"]);

function isPublicWebsiteHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  const envHosts = (import.meta.env.VITE_WEBSITE_HOSTS as string | undefined)
    ?.split(",")
    .map(h => h.trim().toLowerCase())
    .filter(Boolean);
  if (envHosts && envHosts.length > 0) {
    return envHosts.includes(host);
  }
  return DEFAULT_WEBSITE_HOSTS.has(host);
}

function RootRoute() {
  return isPublicWebsiteHost() ? <ProductWebsite /> : <Dashboard />;
}

function Router() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        <Route path="/" component={RootRoute} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/website" component={ProductWebsite} />
        <Route path="/product" component={ProductWebsite} />
        <Route path="/slopes" component={Slopes} />
        <Route path="/missions" component={Missions} />
        <Route path="/modeling" component={RapidModeling} />
        <Route path="/flight-control" component={FlightControl} />
        <Route path="/field-pilot" component={FieldPilot} />
        <Route path="/inspections" component={Inspections} />
        <Route path="/inspections/:id" component={InspectionDetail} />
        <Route path="/review" component={ReviewWorkbench} />
        <Route path="/reports" component={Reports} />
        <Route path="/datasets" component={Datasets} />
        <Route path="/compare" component={Compare} />
        <Route path="/ai-edge" component={AiEdgeConsole} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <I18nProvider>
          <TooltipProvider>
            <Toaster position="top-right" richColors />
            <Router />
          </TooltipProvider>
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
