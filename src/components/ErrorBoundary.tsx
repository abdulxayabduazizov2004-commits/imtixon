import { Component, type ErrorInfo, type ReactNode } from "react";

interface State { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI error:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      const isChunk = /Loading chunk|dynamically imported module|Importing a module script failed/i.test(this.state.error.message);
      return (
        <div className="container not-found">
          <h1 style={{ fontSize: "1.8rem" }}>{isChunk ? "Sayt yangilandi" : "Nimadir noto'g'ri ketdi"}</h1>
          <p style={{ color: "var(--muted)" }}>
            {isChunk ? "Saytning yangi versiyasi chiqdi. Sahifani yangilang." : "Kutilmagan xatolik yuz berdi. Sahifani yangilab ko'ring."}
          </p>
          <button type="button" className="btn btn--navy" onClick={() => window.location.reload()}>
            Sahifani yangilash
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
