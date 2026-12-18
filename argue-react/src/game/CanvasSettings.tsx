import { useEffect, useRef } from "react";
import type { GraphData } from "./Canvas";

export function CanvasSettings({
  graphData,
  hasSavedGraph,
  onClose,
  onSave,
  onLoad,
  onImport,
  onExport,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  apiKey,
  model,
  onApiKeyChange,
  onModelChange,
  notice,
}: {
  graphData: GraphData;
  hasSavedGraph: boolean;
  onClose: () => void;
  onSave: () => void;
  onLoad: () => void;
  onImport: (file: File) => void;
  onExport: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  apiKey: string;
  model: string;
  onApiKeyChange: (value: string) => void;
  onModelChange: (value: string) => void;
  notice: string;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="statement-menu-backdrop">
      <section
        className="statement-menu canvas-settings"
        role="dialog"
        aria-modal="true"
        aria-labelledby="canvas-settings-title"
      >
        <header className="statement-menu-header">
          <h2 id="canvas-settings-title">Canvas settings</h2>
          <button type="button" onClick={onClose} ref={closeButton}>
            Close
          </button>
        </header>
        <p className="game-notice" role="status" aria-live="polite">
          {notice}
        </p>

        <section className="settings-group" aria-labelledby="history-title">
          <h3 id="history-title">History</h3>
          <div className="settings-actions">
            <button type="button" onClick={onUndo} disabled={!canUndo}>
              Undo
            </button>
            <button type="button" onClick={onRedo} disabled={!canRedo}>
              Redo
            </button>
          </div>
        </section>

        <section className="settings-group" aria-labelledby="storage-title">
          <h3 id="storage-title">Save and share</h3>
          <div className="settings-actions">
            <button type="button" onClick={onSave}>
              Save to this browser
            </button>
            <button type="button" onClick={onLoad} disabled={!hasSavedGraph}>
              Load saved canvas
            </button>
            <button type="button" onClick={onExport}>
              Export JSON
            </button>
            <label className="file-import">
              Import JSON
              <input
                type="file"
                accept="application/json,.json"
                aria-label="Import canvas JSON"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) onImport(file);
                  event.currentTarget.value = "";
                }}
              />
            </label>
          </div>
          <p>
            {graphData.nodes.length} nodes and {graphData.links.length} links
          </p>
        </section>

        <section className="settings-group" aria-labelledby="ai-settings-title">
          <h3 id="ai-settings-title">AI settings</h3>
          <label>
            OpenRouter API key
            <input
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(event) => onApiKeyChange(event.target.value)}
              placeholder="sk-or-v1-…"
            />
          </label>
          <label>
            Model ID
            <input
              type="text"
              value={model}
              onChange={(event) => onModelChange(event.target.value)}
              placeholder="provider/model"
            />
          </label>
          <p>
            The key stays in this tab's memory and is sent directly to
            OpenRouter. AI usage is billed to your OpenRouter account.
          </p>
          <a href="https://openrouter.ai/models" target="_blank" rel="noreferrer">
            Browse available models
          </a>
          {" · "}
          <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
            Manage API key
          </a>
        </section>
      </section>
    </div>
  );
}
