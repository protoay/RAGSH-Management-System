import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Database/Permission Error (${parsed.operationType} on ${parsed.path}): ${parsed.error}`;
        }
      } catch {
        // non-JSON message
      }
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#E9EEF0] dark:bg-[#0F1A1E] p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6">
            <h2 className="text-lg font-semibold text-[#B3342F] mb-2">Something went wrong</h2>
            <p className="text-sm text-[#16313A] dark:text-[#E8F0F2] break-words mb-4">{friendly}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
