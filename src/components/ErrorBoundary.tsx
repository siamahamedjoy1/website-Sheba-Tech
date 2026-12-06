import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  isFirestorePermission: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    isFirestorePermission: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    let msg = error.message || 'Unexpected error';
    let isPerm = false;
    try {
      const parsed = JSON.parse(msg);
      if (parsed && parsed.operationType && parsed.error) {
        msg = `${parsed.operationType.toUpperCase()} failed on ${parsed.path || 'database'}: ${parsed.error}`;
        isPerm = String(parsed.error).toLowerCase().includes('permission');
      }
    } catch {
      isPerm = msg.toLowerCase().includes('permission');
    }
    return { hasError: true, errorMessage: msg, isFirestorePermission: isPerm };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('CrewSync HQ ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', isFirestorePermission: false });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {this.state.isFirestorePermission
                    ? 'Joy Agent Permission Required / জয় এজেন্ট অনুমতি প্রয়োজন'
                    : 'Operation Interrupted / অপারেশন বিঘ্নিত হয়েছে'}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 break-words">
                  {this.state.errorMessage}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reload View / পুনরায় চেষ্টা করুন</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
