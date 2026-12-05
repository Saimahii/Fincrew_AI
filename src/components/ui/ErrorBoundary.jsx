import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Graphics context interrupted.'
    };
  }

  componentDidCatch(error, errorInfo) {
    console.warn('FinCrew ErrorBoundary caught rendering issue:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="w-full h-full min-h-[260px] flex items-center justify-center p-6 bg-[#040407]/90 border border-amber-500/20 rounded-2xl">
          <div className="max-w-md text-center space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold font-mono text-amber-200">
              {this.props.title || '3D WebGL Stage Fallback Active'}
            </h3>
            <p className="text-xs text-zinc-400 font-sans leading-relaxed">
              Hardware acceleration or WebGL context was interrupted ({this.state.errorMessage}). All live analytics, debate, voice, and paper trading tools remain fully operational.
            </p>
            <button
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-mono font-bold transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Renderer</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
