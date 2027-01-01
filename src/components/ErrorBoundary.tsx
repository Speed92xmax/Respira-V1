import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Respira ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#12161A] text-[#F1F3F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#181E24] rounded-2xl p-6 border border-[#262F38]">
            <h1 className="text-xl font-semibold mb-2">Something paused unexpectedly</h1>
            <p className="text-sm text-[#94A3B2] leading-relaxed mb-5 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-[#F1F3F5] text-sm font-semibold transition-colors"
            >
              Reload Respira
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
