import { useEffect, useState } from "react";
import * as SDK from "azure-devops-extension-sdk";

export function App(): JSX.Element {
  const [projectName, setProjectName] = useState<string>("");

  useEffect(() => {
    const config = SDK.getConfiguration();
    setProjectName(config?.project?.name ?? "this project");
  }, []);

  return (
    <main className="insights-page">
      <header className="insights-header">
        <h1>Code Contribution Insights</h1>
        <p className="insights-subtitle">
          Contribution analytics for {projectName}.
        </p>
      </header>

      <section className="insights-card">
        <h2>Getting started</h2>
        <p>
          This hub is the entry point for contribution insights. Add charts,
          tables, and Azure DevOps REST API integrations here.
        </p>
      </section>
    </main>
  );
}
