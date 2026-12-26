import React from "react";
import ReactDOM from "react-dom/client";
import CatalogApp from "./CatalogApp";

const standaloneFetch = (path: string, options?: RequestInit) =>
  fetch(`http://localhost:8080${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <div style={{ padding: 24, background: "#f6f4ef", minHeight: "100vh" }}>
      <CatalogApp apiFetch={standaloneFetch} isAuthenticated={false} />
    </div>
  </React.StrictMode>,
);
