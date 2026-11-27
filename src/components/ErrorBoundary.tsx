import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected application error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('TaleemERP ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-surface text-on-surface flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-6 space-y-4 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">gpp_maybe</span>
              </div>
              <div>
                <h1 className="font-display text-[18px] font-bold text-on-surface">
                  TaleemERP Security / Sync Notice
                </h1>
                <p className="text-[12px] text-on-surface-variant">
                  A Firestore or session operation encountered an error.
                </p>
              </div>
            </div>
            <pre className="text-[11px] font-mono bg-surface-container-low p-3 rounded-xl overflow-x-auto max-h-48 text-on-surface-variant">
              {this.state.errorMessage}
            </pre>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold"
              >
                Reload Workspace
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.removeItem('taleemerp_auth_session_v1');
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-[13px] font-semibold"
              >
                Clear Session &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
