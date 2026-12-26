import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  name: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Unexpected error loading module.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.name}]`, error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mfe-fallback" role="alert">
          <p className="mfe-fallback-eyebrow">Module Unavailable</p>
          <h3 className="mfe-fallback-title">
            Could not load {this.props.name}
          </h3>
          <p className="mfe-fallback-desc">
            Make sure the remote preview server is running and CORS is enabled.
            Details: {this.state.message}
          </p>
          <button
            type="button"
            className="shell-btn-secondary"
            onClick={() => this.setState({ hasError: false, message: "" })}
          >
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
