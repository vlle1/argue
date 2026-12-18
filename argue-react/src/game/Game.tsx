import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Canvas, GraphData, Index, Node } from "./Canvas";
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
    setStatement("");
  };

  const linkNodes = (premise: Index, conclusion: Index) => {
    if (premise === conclusion) {
      setNotice("A statement cannot be linked to itself.");
      return;
    }

    const exists = graphData.links.some(
      (link) =>
        linkNodeId(link.source) === premise &&
        linkNodeId(link.target) === conclusion
    );
    if (exists) return;

    setGraphData((current) => ({
      ...current,
      links: [...current.links, { source: premise, target: conclusion }],
    }));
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
      <h1 className="abs-title">Argue: “{root_statement}”</h1>
      <Canvas
        graphData={graphData}
        onBackgroundRightClick={() => undefined}
        onNodeRightClick={(_, id) => {
          void checkStatement(id, true);
        }}
        linkNodes={linkNodes}
        onLinkRightClick={removeLink}
        directProve={(id) => {
          void checkStatement(id, false);
        }}
      />
      <form className="abs-debug" onSubmit={addStatement}>
        <input
          aria-label="New statement"
          type="text"
          placeholder="Add a statement"
          value={statement}
          onChange={(event) => setStatement(event.target.value)}
          className="abs-in"
        />
      </form>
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
      <p className="game-notice" role="status" aria-live="polite">
        {busy ? "Checking… " : ""}
        {notice}
      </p>
    </div>
  );
};

export default Game;
