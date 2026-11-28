import { ArrowLeft } from 'lucide-react';
import { FinTrackLogo } from '@/components/FinTrackLogo';

interface NotFoundPageProps {
  isAuthenticated: boolean;
  onNavigateHome: () => void;
}

export default function NotFoundPage({ isAuthenticated, onNavigateHome }: NotFoundPageProps) {
  return (
    <div className="min-h-screen bg-[#090B10] text-[#F4F6FA] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md luminous-card rounded-2xl p-8 text-center space-y-5">
        <div className="flex justify-center">
          <FinTrackLogo theme="dark" showDescriptor={false} />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#818CF8]">
            Error 404
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#F4F6FA]">Page not found</h1>
          <p className="text-sm text-[#B4BED0] leading-relaxed">
            The route you requested does not exist or may have moved.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[10px] bg-[#C7D2FE] hover:bg-[#E0E7FF] text-[#111425] text-sm font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{isAuthenticated ? 'Back to Dashboard' : 'Back to Home'}</span>
        </button>
      </div>
    </div>
  );
}
