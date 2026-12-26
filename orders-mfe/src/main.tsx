import React from "react";
import ReactDOM from "react-dom/client";
import OrdersApp from "./OrdersApp";

const standaloneFetch = (path: string, options?: RequestInit) =>
  fetch(`http://localhost:8080${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <div style={{ padding: 24, background: "#f6f4ef", minHeight: "100vh" }}>
      <OrdersApp apiFetch={standaloneFetch} />
    </div>
  </React.StrictMode>,
);
