import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Canvas } from "./Canvas";
import type { GraphData, Index, Node } from "./Canvas";
import { StatementMenu } from "./StatementMenu";
import { requestVerdict } from "./openRouter";

export type StatementState =
  | "None"
  | "DirectlyProven"
  | "ImpliedUnproven"
  | "ImpliedProven";

const SYSTEM_MESSAGE_DIRECT =
  "Evaluate the statement using your knowledge. Begin with [TRUE] if you consider it objectively correct, otherwise begin with [FALSE]. Then give one brief, exact sentence explaining your judgment.";

const SYSTEM_MESSAGE_IMPLICATION =
  "Evaluate whether the conclusion follows logically from all the assumptions. Begin with [TRUE] if it does, otherwise begin with [FALSE]. Then give one brief, exact sentence explaining your judgment.";

function linkNodeId(value: Index | Node): Index {
  return typeof value === "string" ? value : value.id;
}

const Game = ({ root_statement }: { root_statement: string }) => {
  const [graphData, setGraphData] = useState<GraphData>(() => ({
    nodes: [{ id: "0", statement: root_statement, state: "None" }],
    links: [],
    rootId: "0",
  }));
  const [statement, setStatement] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<Index>("0");
  const [statementMenuOpen, setStatementMenuOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("openai/gpt-4o-mini");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(
    "Graph edits stay in this tab. Add an OpenRouter key to enable AI checks."
  );
  const nextNodeId = useRef(1);

  const addStatement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = statement.trim();
    if (!text) return;

    const id = String(nextNodeId.current++);
    setGraphData((current) => ({
      ...current,
      nodes: [...current.nodes, { id, statement: text, state: "None" }],
    }));
    setSelectedNodeId(id);
    setStatement("");
  };

  const linkNodes = (premise: Index, conclusion: Index) => {
    if (premise === conclusion) {
      setNotice("A statement cannot be linked to itself.");
      return;
    }

    setGraphData((current) => {
      const exists = current.links.some(
        (link) =>
          linkNodeId(link.source) === premise &&
          linkNodeId(link.target) === conclusion
      );
      if (exists) return current;
      return {
        ...current,
        links: [...current.links, { source: premise, target: conclusion }],
      };
    });
  };

  const removeLink = (premise: Index, conclusion: Index) => {
    setGraphData((current) => ({
      ...current,
      links: current.links.filter(
        (link) =>
          linkNodeId(link.source) !== premise ||
          linkNodeId(link.target) !== conclusion
      ),
    }));
  };

  const editStatement = (id: Index, text: string) => {
    setGraphData((current) => ({
      ...current,
      nodes: current.nodes.map((node) =>
        node.id === id ? { ...node, statement: text, state: "None" } : node
      ),
    }));
    setNotice("Statement updated.");
  };

  const deleteStatement = (id: Index) => {
    const remainingNodes = graphData.nodes.filter((node) => node.id !== id);
    if (remainingNodes.length === 0) {
      setNotice("The graph must contain at least one statement.");
      return;
    }
    const nextRootId =
      graphData.rootId === id ? remainingNodes[0].id : graphData.rootId;
    setGraphData((current) => ({
      ...current,
      nodes: current.nodes.filter((node) => node.id !== id),
      rootId: nextRootId,
      links: current.links.filter(
        (link) =>
          linkNodeId(link.source) !== id && linkNodeId(link.target) !== id
      ),
    }));
    if (selectedNodeId === id) setSelectedNodeId(nextRootId);
    setNotice("Statement and its connections deleted.");
  };

  const checkStatement = async (id: Index, implication: boolean) => {
    if (busy) return;
    const target = graphData.nodes.find((node) => node.id === id);
    if (!target) return;
    if (!apiKey.trim()) {
      setNotice("Enter an OpenRouter API key in AI settings to run a check.");
      return;
    }
    if (!model.trim()) {
      setNotice("Enter an OpenRouter model ID in AI settings.");
      return;
    }

    const premiseLinks = implication
      ? graphData.links.filter((link) => linkNodeId(link.target) === id)
      : [];
    if (implication && premiseLinks.length === 0) {
      setNotice("Link at least one premise to this conclusion first.");
      return;
    }

    const premises = premiseLinks
      .map((link) =>
        graphData.nodes.find((node) => node.id === linkNodeId(link.source))
      )
      .filter((node): node is Node => node !== undefined)
      .map((node) => node.statement);
    const userMessage = implication
      ? `Assumptions:\n${premises.map((item) => `- ${item}`).join("\n")}\n\nConclusion:\n${target.statement}`
      : target.statement;

    setBusy(true);
    setNotice("Waiting for OpenRouter...");
    try {
      const verdict = await requestVerdict({
        apiKey: apiKey.trim(),
        model: model.trim(),
        systemMessage: implication
          ? SYSTEM_MESSAGE_IMPLICATION
          : SYSTEM_MESSAGE_DIRECT,
        userMessage,
      });

      setGraphData((current) => ({
        ...current,
        nodes: current.nodes.map((node) =>
          node.id === id
            ? {
                ...node,
                state: implication
                  ? verdict.accepted
                    ? "ImpliedProven"
                    : "ImpliedUnproven"
                  : verdict.accepted
                    ? "DirectlyProven"
                    : "None",
              }
            : node
        ),
      }));
      setNotice(
        `${verdict.accepted ? "Accepted" : "Not accepted"}: ${
          verdict.explanation || "No explanation provided."
        }`
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "The AI request failed."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="game-view">
      <header className="game-toolbar">
        <h1>
          Argue: “
          {graphData.nodes.find((node) => node.id === graphData.rootId)
            ?.statement ?? root_statement}
          ”
        </h1>
        <button
          type="button"
          className="statement-menu-trigger"
          onClick={() => setStatementMenuOpen(true)}
        >
          Statements
        </button>
      </header>
      <div className="game-canvas-area">
        <Canvas
          graphData={graphData}
          onBackgroundRightClick={() => undefined}
          onNodeRightClick={(_, id) => {
            setSelectedNodeId(id);
            void checkStatement(id, true);
          }}
          linkNodes={linkNodes}
          onLinkRightClick={removeLink}
          directProve={(id) => {
            setSelectedNodeId(id);
            void checkStatement(id, false);
          }}
        />
      </div>
      <div className="game-footer">
        <p className="game-notice" role="status" aria-live="polite">
          {busy ? "Checking… " : ""}
          {notice}
        </p>
        <form className="abs-debug" onSubmit={addStatement}>
          <input
            aria-label="New statement"
            type="text"
            placeholder="Add a statement"
            value={statement}
            onChange={(event) => setStatement(event.target.value)}
            className="abs-in"
          />
          <button type="submit" disabled={!statement.trim()}>
            Add
          </button>
        </form>
      </div>
      {statementMenuOpen && (
        <StatementMenu
          graphData={graphData}
          selectedId={selectedNodeId}
          onClose={() => setStatementMenuOpen(false)}
          onSelect={setSelectedNodeId}
          onEdit={editStatement}
          onDelete={deleteStatement}
          onLink={linkNodes}
          onUnlink={removeLink}
          onCheckFact={(id) => {
            setStatementMenuOpen(false);
            void checkStatement(id, false);
          }}
          onCheckImplication={(id) => {
            setStatementMenuOpen(false);
            void checkStatement(id, true);
          }}
        />
      )}
      <details className="game-settings">
        <summary>AI settings</summary>
        <label>
          OpenRouter API key
          <input
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder="sk-or-v1-…"
          />
        </label>
        <label>
          Model ID
          <input
            type="text"
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder="provider/model"
          />
        </label>
        <a href="https://openrouter.ai/models" target="_blank" rel="noreferrer">
          Browse available models
        </a>
        <br />
        <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
          Create or manage an API key
        </a>
        <p>
          The key stays in this tab's memory and is sent directly to OpenRouter.
          AI usage is billed to your OpenRouter account.
        </p>
      </details>
    </div>
  );
};

export default Game;
