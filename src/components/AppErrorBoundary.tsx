import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
  stack: string;
}

const DRAFT_KEYS = [
  'adpilot_saved_campaigns_v1',
  'adpilot_last_active_campaign_id_v1',
];

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  public state: AppErrorBoundaryState = {
    hasError: false,
    message: '',
    stack: '',
  };

  public static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error occurred.',
      stack: error?.stack || '',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[AdPilot ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleResetSavedDraft = (): void => {
    try {
      DRAFT_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B3C96] p-6 text-[#F8FAFC]">
        <div className="w-full max-w-xl rounded-2xl border border-[#F87171]/40 bg-[#0E3B82] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EF4444]/20 text-[#FCA5A5]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-bold text-white">
                AdPilot encountered a screen error
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                Instead of staying stuck on a blank screen, AdPilot caught the error so you can
                recover immediately. Press <strong className="text-white">Ctrl+Shift+I</strong> in
                the desktop app to view the full console log if needed.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#38BDF8]/25 bg-[#0B3C96] p-3 text-xs">
            <div className="font-semibold text-[#FCA5A5]">Error details</div>
            <div className="mt-1 break-words font-mono text-[11px] text-[#F1F5F9]">
              {this.state.message}
            </div>
            {this.state.stack && (
              <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap font-mono text-[10px] leading-relaxed text-[#94A3B8]">
                {this.state.stack.split('\n').slice(0, 8).join('\n')}
              </pre>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-lg canva-wave-btn px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reload App</span>
            </button>
            <button
              type="button"
              onClick={this.handleResetSavedDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F87171]/40 bg-[#EF4444]/15 px-4 py-2 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EF4444]/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Saved Draft &amp; Reset</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
