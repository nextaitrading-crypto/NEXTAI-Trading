import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Workstation Uncaught Exception caught by ErrorBoundary:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    this.props.onReset?.();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[400px] h-full p-6 text-center font-mono select-none">
          <div className="max-w-xl w-full bg-slate-900 border border-rose-500/40 rounded-xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-3 text-rose-400">
              <div className="p-2 bg-rose-500/10 rounded-lg border border-rose-500/30">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="text-left">
                <h3 className="text-base font-bold text-white tracking-wide">
                  {this.props.fallbackTitle || 'Workstation Display Error Intercepted'}
                </h3>
                <p className="text-xs text-rose-300">
                  A rendering component encountered an unexpected runtime exception.
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-left text-xs text-rose-200 overflow-x-auto">
              <span className="font-bold text-slate-400 block mb-1">ERROR DETAILS:</span>
              <code>{this.state.error?.message || 'Unknown error occurred'}</code>
              {this.state.errorInfo?.componentStack && (
                <details className="mt-2 text-[10px] text-slate-500">
                  <summary className="cursor-pointer hover:text-slate-400">Component Stack</summary>
                  <pre className="mt-1 whitespace-pre-wrap">{this.state.errorInfo.componentStack}</pre>
                </details>
              )}
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={this.handleReset}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold flex items-center space-x-1.5 transition"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Retry View</span>
              </button>
              <button
                onClick={this.handleReload}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center space-x-1.5 transition shadow"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Terminal</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
