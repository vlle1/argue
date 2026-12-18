import { useEffect, useRef, useState } from "react";
import type { GraphData } from "./Canvas";

export function CanvasSettings({
  graphData,
  hasSavedGraph,
  onClose,
  onSave,
  onLoad,
  onImport,
  onImportArgument,
  onImportArgumentText,
  onExport,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  apiKey,
  model,
  onApiKeyChange,
  onModelChange,
  onDeleteAISettings,
  notice,
}: {
  graphData: GraphData;
  hasSavedGraph: boolean;
  onClose: () => void;
  onSave: () => void;
  onLoad: () => void;
  onImport: (file: File) => void;
  onImportArgument: (file: File) => void;
  onImportArgumentText: (text: string) => boolean;
  onExport: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  apiKey: string;
  model: string;
  onApiKeyChange: (value: string) => void;
  onModelChange: (value: string) => void;
  onDeleteAISettings: () => void;
  notice: string;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const [argumentText, setArgumentText] = useState("");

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
              Import canvas JSON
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
            <label className="file-import">
              Import argument Markdown
              <input
                type="file"
                accept="text/markdown,.md,.markdown"
                aria-label="Import argument Markdown"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) onImportArgument(file);
                  event.currentTarget.value = "";
                }}
              />
            </label>
          </div>
          <label>
            Paste argument source
            <textarea
              aria-label="Pasted argument source"
              rows={5}
              value={argumentText}
              onChange={(event) => setArgumentText(event.target.value)}
              placeholder="Paste argument text or Markdown here"
            />
          </label>
          <button
            type="button"
            disabled={!argumentText.trim()}
            onClick={() => {
              if (onImportArgumentText(argumentText)) setArgumentText("");
            }}
          >
            Import pasted argument
          </button>
          <p>
            {graphData.nodes.length} nodes and {graphData.links.length} links
          </p>
          <p>
            Import a Markdown argument source to extract its statements and
            logical connections with the configured model. Imported argument
            content is added to the current canvas.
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
            The key and model are saved automatically in this browser and sent
            directly to OpenRouter for requests. AI usage is billed to your
            OpenRouter account. Avoid saving a key on a shared device.
          </p>
          <button type="button" onClick={onDeleteAISettings}>
            Delete saved AI settings
          </button>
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
