import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type {
  GraphData,
  Index,
  Node,
} from "./Canvas";
import type { ValidationMetadata } from "./types";

function linkNodeId(value: Index | Node): Index {
  return typeof value === "string" ? value : value.id;
}

export function StatementMenu({
  graphData,
  selectedId,
  selectedValidation,
  onClose,
  onEdit,
  onDelete,
  onLink,
  onUnlink,
  onCheckFact,
}: {
  graphData: GraphData;
  selectedId: Index;
  selectedValidation?: ValidationMetadata;
  onClose: () => void;
  onEdit: (id: Index, statement: string) => void;
  onDelete: (id: Index) => void;
  onLink: (premise: Index, conclusion: Index) => void;
  onUnlink: (premise: Index, conclusion: Index) => void;
  onCheckFact: (id: Index) => void;
}) {
  const selectedNode =
    graphData.nodes.find((node) => node.id === selectedId) ??
    graphData.nodes[0];
  const isImplication = selectedNode?.id.startsWith("proof-") ?? false;
  const onlyStatementRemains =
    graphData.nodes.filter((node) => !node.id.startsWith("proof-")).length === 1;
  const [draft, setDraft] = useState(selectedNode?.statement ?? "");
  const [premiseId, setPremiseId] = useState(selectedNode?.id ?? "");
  const [conclusionId, setConclusionId] = useState(
    graphData.nodes.find((node) => node.id !== selectedNode?.id)?.id ??
      selectedNode?.id ??
      ""
  );
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setDraft(selectedNode?.statement ?? "");
    setPremiseId(selectedNode?.id ?? "");
  }, [selectedNode?.id, selectedNode?.statement]);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const saveStatement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selectedNode && draft.trim()) {
      onEdit(selectedNode.id, draft.trim());
    }
  };

  const addLink = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (premiseId && conclusionId && premiseId !== conclusionId) {
      onLink(premiseId, conclusionId);
    }
  };

  return (
    <div className="statement-menu-backdrop">
      <section
        className="statement-menu"
        role="dialog"
        aria-modal="true"
        aria-labelledby="node-menu-title"
      >
        <header className="statement-menu-header">
          <h2 id="node-menu-title">Node menu</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close statement menu"
            ref={closeButtonRef}
          >
            Close
          </button>
        </header>

        {selectedNode && (
          <>
            {isImplication ? (
              <p className="selected-statement">
                Implication attempt: {selectedNode.statement}
              </p>
            ) : (
              <>
                <form className="statement-edit-form" onSubmit={saveStatement}>
                  <label htmlFor="statement-text">Edit statement</label>
                  <textarea
                    id="statement-text"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    rows={3}
                    required
                  />
                  <button type="submit">Save statement</button>
                </form>

                <div className="statement-menu-actions">
                  <button type="button" onClick={() => onCheckFact(selectedNode.id)}>
                    Check as fact
                  </button>
                </div>
              </>
            )}
            <div className="statement-menu-actions">
              <button
                type="button"
                className="danger-button"
                disabled={!isImplication && selectedNode.id === graphData.rootId && onlyStatementRemains}
                onClick={() => onDelete(selectedNode.id)}
              >
                {isImplication
                  ? "Delete attempt"
                  : "Delete statement"}
              </button>
            </div>
            {selectedValidation && (
              <section className="validation-details" aria-label="Validation details">
                <h3>Validation metadata</h3>
                <p><strong>Model:</strong> {selectedValidation.model}</p>
                <p>
                  <strong>Checked:</strong>{" "}
                  {new Date(selectedValidation.timestamp).toLocaleString()}
                </p>
                <p><strong>Justification:</strong> {selectedValidation.justification}</p>
              </section>
            )}
            {!isImplication && onlyStatementRemains && (
              <p className="statement-menu-hint">
                At least one statement must remain in the graph.
              </p>
            )}
          </>
        )}

        <section className="statement-connections" aria-labelledby="connections-title">
          <h3 id="connections-title">Connections</h3>
          <form onSubmit={addLink}>
            <label>
              Premise
              <select
                value={premiseId}
                onChange={(event) => setPremiseId(event.target.value)}
              >
                {graphData.nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.statement}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Conclusion
              <select
                value={conclusionId}
                onChange={(event) => setConclusionId(event.target.value)}
              >
                {graphData.nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.statement}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={
                graphData.nodes.length < 2 || premiseId === conclusionId
              }
            >
              Link statements
            </button>
          </form>

          {graphData.links.length > 0 ? (
            <ul className="connection-list">
              {graphData.links.map((link) => {
                const premise = graphData.nodes.find(
                  (node) => node.id === linkNodeId(link.source)
                );
                const conclusion = graphData.nodes.find(
                  (node) => node.id === linkNodeId(link.target)
                );
                if (!premise || !conclusion) return null;

                return (
                  <li key={`${premise.id}-${conclusion.id}`}>
                    <span>
                      {premise.statement} → {conclusion.statement}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnlink(premise.id, conclusion.id)}
                      aria-label={`Unlink ${premise.statement} from ${conclusion.statement}`}
                    >
                      Unlink
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="statement-menu-hint">No connections yet.</p>
          )}
        </section>
      </section>
    </div>
  );
}
