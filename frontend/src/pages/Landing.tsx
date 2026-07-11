import { useState, useEffect } from 'react';
import { TrendingUp, UploadCloud, PieChart, Sparkles, Target, Landmark, ArrowRight } from 'lucide-react';
import { Button } from '@/components/button';

type LandingPageProps = {
  onGetStarted: () => void;
  onSignIn: () => void;
};

export default function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) - 0.5;
      const y = (e.clientY / window.innerHeight) - 0.5;
      setMousePosition({ x, y });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-indigo-150">
      {/* Navigation Header */}
      <header className="bg-white/80 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200/80 px-6 h-16 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-2.5">
          <TrendingUp className="h-6 w-6 text-indigo-600" />
          <div>
            <span className="text-xl font-extrabold text-slate-900 tracking-wide">FinTrack</span>
            <span className="block text-[9px] font-bold text-indigo-600 tracking-widest uppercase">AI Analytics</span>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={onSignIn} 
            className="text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <Button 
            onClick={onGetStarted} 
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm py-2 px-4 shadow-sm"
          >
            Get Started
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative px-6 py-20 md:py-32 flex flex-col items-center text-center max-w-5xl mx-auto overflow-hidden">
          <div 
            className="absolute top-1/4 left-1/2 w-72 h-72 bg-indigo-200/40 rounded-full blur-3xl -z-10 animate-pulse transition-transform duration-200 ease-out"
            style={{ transform: `translate(calc(-50% + ${mousePosition.x * 50}px), calc(-50% + ${mousePosition.y * 50}px))` }}
          ></div>
          <div 
            className="absolute top-1/3 left-1/4 w-48 h-48 bg-emerald-100/40 rounded-full blur-3xl -z-10 transition-transform duration-200 ease-out"
            style={{ transform: `translate(${mousePosition.x * -70}px, ${mousePosition.y * -70}px)` }}
          ></div>
          
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-6 animate-fade-in-up">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Next-Generation Personal Finance Manager</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-black text-slate-900 leading-tight tracking-tight mb-6 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            Take Control of Your Wealth with <span className="text-indigo-600 bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">AI-Powered</span> Tracking
          </h1>

          <p className="text-base md:text-xl text-slate-600 max-w-2xl leading-relaxed mb-10 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            Experience automated OCR receipt scanning, smart budget allocation warnings, and ML-driven expense predictions. Standardized completely in INR (₹) for accurate Indian financial planning.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-md animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
            <button
              onClick={onGetStarted}
              className="w-full sm:w-auto px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center space-x-2 hover:translate-y-[-1px] active:translate-y-0 cursor-pointer animate-pulse-glow animate-duration-2000"
            >
              <span>Start Tracking Free</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={onSignIn}
              className="w-full sm:w-auto px-8 py-3.5 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-xl border border-slate-200 hover:border-slate-300 shadow-sm transition-all flex items-center justify-center cursor-pointer"
            >
              Learn More
            </button>
          </div>

          {/* Floating UI mock Card */}
          <div 
            className="mt-16 md:mt-24 w-full border border-slate-200 bg-white p-4 rounded-2xl shadow-xl max-w-4xl transition-all duration-150 ease-out"
            style={{ 
              transform: `perspective(1000px) rotateX(${mousePosition.y * 8}deg) rotateY(${mousePosition.x * -8}deg) translate3d(${mousePosition.x * 15}px, ${mousePosition.y * 15}px, 0)` 
            }}
          >
            <div className="flex items-center space-x-2 pb-3 border-b border-slate-100 mb-4">
              <div className="h-3 w-3 rounded-full bg-rose-400"></div>
              <div className="h-3 w-3 rounded-full bg-amber-455"></div>
              <div className="h-3 w-3 rounded-full bg-emerald-400"></div>
              <span className="text-xs text-slate-400 font-mono pl-2">FinTrack AI Dashboard Preview</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-slate-100 p-4 rounded-xl text-left bg-slate-50">
                <span className="text-xs text-slate-505 font-semibold uppercase">Net Savings</span>
                <p className="text-2xl font-black text-indigo-600 mt-1">₹42,500</p>
                <div className="h-1.5 w-full bg-indigo-100 rounded-full mt-2">
                  <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: '75%' }}></div>
                </div>
              </div>
              <div className="border border-slate-100 p-4 rounded-xl text-left bg-slate-50">
                <span className="text-xs text-slate-500 font-semibold uppercase">Active Goals</span>
                <p className="text-2xl font-black text-emerald-600 mt-1">₹1,50,000</p>
                <span className="text-[10px] text-emerald-650 font-medium">92% Target Reached</span>
              </div>
              <div className="border border-slate-100 p-4 rounded-xl text-left bg-slate-50">
                <span className="text-xs text-slate-500 font-semibold uppercase">Smart Alert</span>
                <p className="text-sm font-bold text-rose-600 mt-1">Dine out budget at 95%!</p>
                <span className="text-[10px] text-slate-400 block mt-1">Recommendation: Cook meals at home</span>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="bg-white border-y border-slate-200 px-6 py-20 md:py-28">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 text-center mb-4">
              Designed to Replicate Premium FinPulse Layout
            </h2>
            <p className="text-slate-600 text-center max-w-xl mx-auto mb-16">
              Combining elegant light mode layouts, rich visualizations, and automated database sync.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Feature 1 */}
              <div className="p-6 rounded-2xl border border-slate-100 hover:border-indigo-100 hover:shadow-md transition-all">
                <div className="h-12 w-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-5">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Automated OCR Scanning</h3>
                <p className="text-slate-500 text-sm leading-relaxed">
                  Upload shopping receipts, grocery bills, and payment records. Our OCR service parses description, amount, date, and categorizes them automatically.
                </p>
              </div>

              {/* Feature 2 */}
              <div className="p-6 rounded-2xl border border-slate-100 hover:border-indigo-100 hover:shadow-md transition-all">
                <div className="h-12 w-12 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mb-5">
                  <PieChart className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Intelligent Analytics</h3>
                <p className="text-slate-500 text-sm leading-relaxed">
                  Stunning visual breakdowns using merged Recharts lines, bar graphs, and radar charts mapping category spending compared month-over-month.
                </p>
              </div>

              {/* Feature 3 */}
              <div className="p-6 rounded-2xl border border-slate-100 hover:border-indigo-100 hover:shadow-md transition-all">
                <div className="h-12 w-12 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-500 mb-5">
                  <Target className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Savings Goals & Budgets</h3>
                <p className="text-slate-500 text-sm leading-relaxed">
                  Establish targeted category limits and track your progress metrics dynamically. Receive notification recommendations on active budgets.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Footer Banner */}
        <section className="px-6 py-20 text-center max-w-4xl mx-auto">
          <Landmark className="h-10 w-10 text-indigo-600 mx-auto mb-6" />
          <h2 className="text-3xl font-black text-slate-900 mb-4">Start Smarter Wealth Management Today</h2>
          <p className="text-slate-650 max-w-md mx-auto mb-8">
            Create an account, import your transactions, and let ML help forecast your future expenses.
          </p>
          <button 
            onClick={onGetStarted} 
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-8 text-base shadow-md cursor-pointer rounded-xl transition-all"
          >
            Create My Free Account
          </button>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-8 px-6 text-center border-t border-slate-800 text-xs">
        <p>&copy; {new Date().getFullYear()} FinTrack AI System. Inspired by FinPulse Premium UI.</p>
      </footer>
    </div>
  );
}
