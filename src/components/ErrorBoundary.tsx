import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    let displayMsg = 'An unexpected error occurred while displaying this page.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) displayMsg = parsed.error;
    } catch {
      if (error.message && error.message.length < 220) displayMsg = error.message;
    }
    return { hasError: true, message: displayMsg };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('DREAVIQUE UI Error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#161413] text-[#292524] dark:text-[#F5F2EE] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-800 rounded-2xl p-8 space-y-4">
            <h1 className="font-display text-2xl font-semibold">Something paused unexpectedly</h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-5 py-2.5 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Return home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
