import * as SDK from "azure-devops-extension-sdk";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./App.css";

async function main(): Promise<void> {
  await SDK.init();
  await SDK.ready();

  const root = document.getElementById("root");
  if (!root) {
    throw new Error("Root element not found");
  }

  createRoot(root).render(<App />);
}

main().catch((error: unknown) => {
  console.error("Failed to initialize Contribution Insights hub:", error);
});
