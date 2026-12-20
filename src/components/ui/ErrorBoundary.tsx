import React, { Component } from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: Readonly<ErrorBoundaryProps>;
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[Sushriq UI Error]:', error?.message, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 font-sans text-left">
          <div className="max-w-md w-full bg-white border border-[#E8ECF3] rounded-2xl p-6 shadow-sm space-y-3 text-center">
            <h1 className="text-[18px] font-semibold text-[#0F172A]">
              Something went wrong
            </h1>
            <p className="text-[13px] text-[#475569]">
              An unexpected error occurred while displaying this page. Your data is safe.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[13px] font-semibold border-0 cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
