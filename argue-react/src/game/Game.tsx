import { useReducer, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Canvas } from "./Canvas";
import type {
  GraphData,
  Index,
  Node,
} from "./Canvas";
import type { ValidationMetadata } from "./types";
import { StatementMenu } from "./StatementMenu";
import { CanvasSettings } from "./CanvasSettings";
import { requestArgumentSource, requestVerdict } from "./openRouter";
import {
  DEFAULT_AI_MODEL,
  deleteAISettings,
  readAISettings,
  saveAISettings,
} from "./aiSettings";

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

type GameNode = Node & {
  kind?: "statement" | "implication";
  validation?: ValidationMetadata;
};
type GameGraph = Omit<GraphData, "nodes"> & { nodes: GameNode[] };
function isProofNode(node: GameNode): boolean {
  return node.kind === "implication" || node.id.startsWith("proof-");
}
function clearProofValidation(node: GameNode): GameNode {
  return { ...node, state: "None", validation: undefined };
}
type History = { graph: GameGraph; past: GameGraph[]; future: GameGraph[] };
type HistoryAction =
  | { type: "update"; update: (graph: GameGraph) => GameGraph }
  | { type: "undo" }
  | { type: "redo" };
const STORAGE_KEY = "argue-canvas-v1";

function savedCanvasExists(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function historyReducer(state: History, action: HistoryAction): History {
  if (action.type === "undo") {
    if (state.past.length === 0) return state;
    return {
      graph: state.past[state.past.length - 1],
      past: state.past.slice(0, -1),
      future: [state.graph, ...state.future],
    };
  }
  if (action.type === "redo") {
    if (state.future.length === 0) return state;
    return {
      graph: state.future[0],
      past: [...state.past, state.graph],
      future: state.future.slice(1),
    };
  }
  const graph = action.update(state.graph);
  if (graph === state.graph) return state;
  return { graph, past: [...state.past, state.graph], future: [] };
}

function parseCanvas(value: unknown): GameGraph {
  if (!value || typeof value !== "object") throw new Error("Invalid canvas file.");
  const graph = value as Partial<GameGraph>;
  if (
    !Array.isArray(graph.nodes) ||
    !Array.isArray(graph.links) ||
    typeof graph.rootId !== "string" ||
    graph.nodes.length === 0
  ) {
    throw new Error("Canvas file must include nodes, links and a rootId.");
  }
  const ids = new Set<string>();
  const states: StatementState[] = [
    "None",
    "DirectlyProven",
    "ImpliedUnproven",
    "ImpliedProven",
  ];
  const nodes = graph.nodes.map((node) => {
    if (
      !node ||
      typeof node.id !== "string" ||
      typeof node.statement !== "string" ||
      !states.includes(node.state as StatementState) ||
      (node.kind !== undefined &&
        node.kind !== "statement" &&
        node.kind !== "implication") ||
      ids.has(node.id)
    ) {
      throw new Error("Canvas file contains an invalid or duplicate node.");
    }
    ids.add(node.id);
    if (
      node.validation &&
      (typeof node.validation.model !== "string" ||
        typeof node.validation.timestamp !== "string" ||
        typeof node.validation.justification !== "string")
    ) {
      throw new Error("Canvas file contains invalid validation metadata.");
    }
    return node as GameNode;
  });
  if (!ids.has(graph.rootId)) throw new Error("Canvas rootId does not exist.");
  const rootNode = nodes.find((node) => node.id === graph.rootId);
  if (
    rootNode?.kind === "implication" ||
    rootNode?.id.startsWith("proof-")
  ) {
    throw new Error("Canvas root must be a statement.");
  }
  const links = graph.links.map((link) => {
    if (
      !link ||
      !ids.has(linkNodeId(link.source)) ||
      !ids.has(linkNodeId(link.target))
    ) {
      throw new Error("Canvas file contains a link to a missing node.");
    }
    return { source: linkNodeId(link.source), target: linkNodeId(link.target) };
  });
  return { nodes, links, rootId: graph.rootId };
}

function getNextNodeNumber(graph: GameGraph): number {
  const suffixes = graph.nodes
    .map((node) => Number(node.id.match(/-(\d+)$/)?.[1] ?? 0))
    .filter(Number.isFinite);
  return Math.max(0, ...suffixes) + 1;
}

const Game = ({ root_statement }: { root_statement: string }) => {
  const [history, dispatch] = useReducer(historyReducer, {
    graph: {
      nodes: [{ id: "0", statement: root_statement, state: "None" }],
      links: [],
      rootId: "0",
    },
    past: [],
    future: [],
  });
  const graphData = history.graph;
  const [statement, setStatement] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<Index>("0");
  const [statementMenuOpen, setStatementMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiSettings, setAISettings] = useState(readAISettings);
  const { apiKey, model } = aiSettings;
  const [busy, setBusy] = useState(false);
  const [hasSavedGraph, setHasSavedGraph] = useState(
    savedCanvasExists
  );
  const [notice, setNotice] = useState(
    "Graph edits stay in this tab. Add an OpenRouter key to enable AI checks."
  );
  const nextNodeId = useRef(1);

  const updateAISettings = (settings: typeof aiSettings) => {
    setAISettings(settings);
    try {
      saveAISettings(settings);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? `Could not save AI settings: ${error.message}`
          : "Could not save AI settings."
      );
    }
  };

  const forgetAISettings = () => {
    setAISettings({ apiKey: "", model: DEFAULT_AI_MODEL });
    try {
      deleteAISettings();
      setNotice("Saved OpenRouter key and model were deleted.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? `Could not delete saved AI settings: ${error.message}`
          : "Could not delete saved AI settings."
      );
    }
  };

  const addStatement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = statement.trim();
    if (!text) return;

    const id = `statement-${nextNodeId.current++}`;
    dispatch({ type: "update", update: (current) => ({
      ...current,
      nodes: [...current.nodes, { id, statement: text, state: "None", kind: "statement" }],
    }) });
    setSelectedNodeId(id);
    setStatement("");
  };

  const linkNodes = (premise: Index, conclusion: Index) => {
    if (premise === conclusion) {
      setNotice("A statement cannot be linked to itself.");
      return;
    }
    const sourceNode = graphData.nodes.find((node) => node.id === premise);
    const targetNode = graphData.nodes.find((node) => node.id === conclusion);
    const proofId =
      sourceNode &&
      targetNode &&
      sourceNode.kind !== "implication" &&
      targetNode.kind !== "implication" &&
      !sourceNode.id.startsWith("proof-") &&
      !targetNode.id.startsWith("proof-")
        ? `proof-${nextNodeId.current++}`
        : undefined;

    dispatch({ type: "update", update: (current) => {
      const source = current.nodes.find((node) => node.id === premise);
      const target = current.nodes.find((node) => node.id === conclusion);
      if (!source || !target) return current;
      if (isProofNode(source)) {
        if (isProofNode(target)) return current;
        if (current.links.some((link) =>
          linkNodeId(link.source) === premise && linkNodeId(link.target) === conclusion
        )) return current;
        return {
          ...current,
          nodes: current.nodes.map((node) =>
            node.id === source.id ? clearProofValidation(node) : node
          ),
          links: [...current.links, { source: premise, target: conclusion }],
        };
      }
      if (isProofNode(target)) {
        if (current.links.some((link) =>
          linkNodeId(link.source) === premise && linkNodeId(link.target) === conclusion
        )) return current;
        return {
          ...current,
          nodes: current.nodes.map((node) =>
            node.id === target.id ? clearProofValidation(node) : node
          ),
          links: [...current.links, { source: premise, target: conclusion }],
        };
      }
      if (!proofId) return current;
      const attempt: GameNode = {
        id: proofId,
        statement: "⇒",
        state: "None",
        kind: "implication",
      };
      return {
        ...current,
        nodes: [...current.nodes, attempt],
        links: [
          ...current.links,
          { source: premise, target: proofId },
          { source: proofId, target: conclusion },
        ],
      };
    } });
  };

  const removeLink = (premise: Index, conclusion: Index) => {
    dispatch({ type: "update", update: (current) => {
      const links = current.links.filter(
        (link) =>
          linkNodeId(link.source) !== premise ||
          linkNodeId(link.target) !== conclusion
      );
      if (links.length === current.links.length) return current;
      const proofIds = new Set(
        [premise, conclusion].filter((id) =>
          current.nodes.some((node) => node.id === id && isProofNode(node))
        )
      );
      return {
        ...current,
        links,
        nodes: current.nodes.map((node) =>
          proofIds.has(node.id) ? clearProofValidation(node) : node
        ),
      };
    } });
  };

  const editStatement = (id: Index, text: string) => {
    dispatch({ type: "update", update: (current) => ({
      ...current,
      nodes: current.nodes.map((node) => {
        const relatedToEdit =
          node.id === id ||
          (isProofNode(node) &&
            current.links.some(
              (link) =>
                (linkNodeId(link.source) === id &&
                  linkNodeId(link.target) === node.id) ||
                (linkNodeId(link.source) === node.id &&
                  linkNodeId(link.target) === id)
            ));
        return relatedToEdit
          ? {
              ...node,
              statement: node.id === id ? text : node.statement,
              state: "None",
              validation: undefined,
            }
          : node;
      }),
    }) });
    setNotice("Statement updated.");
  };

  const deleteStatement = (id: Index) => {
    const remainingNodes = graphData.nodes.filter((node) => node.id !== id);
    const remainingStatements = remainingNodes.filter(
      (node) => node.kind !== "implication" && !node.id.startsWith("proof-")
    );
    if (remainingStatements.length === 0) {
      setNotice("The graph must contain at least one statement.");
      return;
    }
    const nextRootId =
      graphData.rootId === id ? remainingStatements[0].id : graphData.rootId;
    dispatch({ type: "update", update: (current) => {
      const links = current.links.filter(
        (link) =>
          linkNodeId(link.source) !== id && linkNodeId(link.target) !== id
      );
      const affectedProofs = new Set(
        current.links
          .filter(
            (link) =>
              linkNodeId(link.source) === id || linkNodeId(link.target) === id
          )
          .flatMap((link) =>
            [linkNodeId(link.source), linkNodeId(link.target)].filter(
              (nodeId) =>
                nodeId !== id &&
                current.nodes.some(
                  (node) => node.id === nodeId && isProofNode(node)
                )
            )
          )
      );
      const nodes = current.nodes.filter((node) => {
        if (node.id === id) return false;
        if (!isProofNode(node)) return true;
        return (
          links.some((link) => linkNodeId(link.target) === node.id) &&
          links.some((link) => linkNodeId(link.source) === node.id)
        );
      });
      const keptIds = new Set(nodes.map((node) => node.id));
      return {
        ...current,
        nodes: nodes.map((node) =>
          affectedProofs.has(node.id) ? clearProofValidation(node) : node
        ),
        rootId: nextRootId,
        links: links.filter(
          (link) =>
            keptIds.has(linkNodeId(link.source)) &&
            keptIds.has(linkNodeId(link.target))
        ),
      };
    } });
    if (selectedNodeId === id) setSelectedNodeId(nextRootId);
    setNotice(
      id.startsWith("proof-")
        ? "Implication attempt and its connections deleted."
        : "Statement and its connections deleted."
    );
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

    const isProof = target.kind === "implication" || id.startsWith("proof-");
    const premiseLinks = implication && isProof
      ? graphData.links.filter((link) => linkNodeId(link.target) === id)
      : implication
        ? graphData.links.filter((link) => linkNodeId(link.target) === id)
        : [];
    const conclusionLink = isProof
      ? graphData.links.find((link) => linkNodeId(link.source) === id)
      : undefined;
    if (implication && (premiseLinks.length === 0 || !conclusionLink)) {
      setNotice("Connect at least one premise and a conclusion to this attempt.");
      return;
    }
    const premises = premiseLinks
      .map((link) => graphData.nodes.find((node) => node.id === linkNodeId(link.source)))
      .filter((node): node is GameNode => node !== undefined)
      .map((node) => node.statement);
    const conclusion = conclusionLink
      ? graphData.nodes.find((node) => node.id === linkNodeId(conclusionLink.target))
      : undefined;
    const userMessage = implication
      ? `Assumptions:\n${premises.map((item) => `- ${item}`).join("\n")}\n\nConclusion:\n${conclusion?.statement ?? target.statement}`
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

      const validation: ValidationMetadata = {
        model: model.trim(),
        timestamp: new Date().toISOString(),
        justification: verdict.explanation || "No explanation provided.",
      };
      dispatch({ type: "update", update: (current) => ({
        ...current,
        nodes: current.nodes.map((node) =>
          node.id === id
            ? {
                ...node,
                state: isProof
                  ? verdict.accepted
                    ? "ImpliedProven"
                    : "ImpliedUnproven"
                  : verdict.accepted
                    ? "DirectlyProven"
                    : "None",
                validation,
              }
            : node
        ),
      }) });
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

  const saveCanvas = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(graphData));
      setHasSavedGraph(true);
      setNotice("Canvas saved in this browser.");
    } catch (error) {
      setNotice(error instanceof Error ? `Could not save canvas: ${error.message}` : "Could not save canvas.");
    }
  };

  const loadCanvas = () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) throw new Error("No saved canvas was found.");
      const imported = parseCanvas(JSON.parse(saved));
      nextNodeId.current = getNextNodeNumber(imported);
      dispatch({ type: "update", update: () => imported });
      setSelectedNodeId(imported.rootId);
      setNotice("Saved canvas loaded.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load saved canvas.");
    }
  };

  const exportCanvas = () => {
    try {
      const file = new Blob([JSON.stringify(graphData, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "argument-canvas.json";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Canvas exported.");
    } catch (error) {
      setNotice(
        error instanceof Error ? `Could not export canvas: ${error.message}` : "Could not export canvas."
      );
    }
  };

  const importCanvas = async (file: File) => {
    try {
      const imported = parseCanvas(JSON.parse(await file.text()));
      nextNodeId.current = getNextNodeNumber(imported);
      dispatch({ type: "update", update: () => imported });
      setSelectedNodeId(imported.rootId);
      setNotice("Canvas imported.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not import canvas.");
    }
  };

  const canStartArgumentImport = () => {
    if (!apiKey.trim()) {
      setNotice("Enter an OpenRouter API key in AI settings to import an argument.");
      return false;
    }
    if (!model.trim()) {
      setNotice("Enter an OpenRouter model ID in AI settings.");
      return false;
    }
    if (busy) {
      setNotice("Wait for the current AI request to finish.");
      return false;
    }
    return true;
  };

  const processArgumentSource = async (source: string, sourceName: string) => {
    if (!source.trim()) {
      setNotice("The argument source is empty.");
      return;
    }

    setBusy(true);
    setNotice("Reading and structuring the argument source...");
    try {
      const argument = await requestArgumentSource({
        apiKey: apiKey.trim(),
        model: model.trim(),
        markdown: source,
      });
      const statementIds = argument.statements.map(
        () => `statement-${nextNodeId.current++}`
      );
      const importedNodes: GameNode[] = argument.statements.map(
        (text, index) => ({
          id: statementIds[index],
          statement: text,
          state: "None",
          kind: "statement",
        })
      );
      const importedLinks: GraphData["links"] = [];
      argument.inferences.forEach((inference) => {
        const proofId = `proof-${nextNodeId.current++}`;
        importedNodes.push({
          id: proofId,
          statement: "⇒",
          state: "None",
          kind: "implication",
        });
        inference.premises.forEach((premiseIndex) => {
          importedLinks.push({
            source: statementIds[premiseIndex],
            target: proofId,
          });
        });
        importedLinks.push({
          source: proofId,
          target: statementIds[inference.conclusion],
        });
      });
      dispatch({
        type: "update",
        update: (current) => ({
          ...current,
          nodes: [...current.nodes, ...importedNodes],
          links: [...current.links, ...importedLinks],
        }),
      });
      setNotice(
        `Imported ${argument.statements.length} statements and ${argument.inferences.length} logical connections from ${sourceName}.`
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? `Could not import argument: ${error.message}`
          : "Could not import argument."
      );
    } finally {
      setBusy(false);
    }
  };

  const importArgumentText = (source: string) => {
    if (!canStartArgumentImport()) return false;
    void processArgumentSource(source, "pasted text");
    return true;
  };

  const importArgumentFile = async (file: File) => {
    if (!/\.(md|markdown)$/i.test(file.name)) {
      setNotice("Choose a Markdown argument source (.md or .markdown).");
      return;
    }
    if (!canStartArgumentImport()) return;
    try {
      await processArgumentSource(await file.text(), file.name);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? `Could not read argument source: ${error.message}`
          : "Could not read argument source."
      );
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
          onClick={() => {
            setSelectedNodeId(graphData.rootId);
            setStatementMenuOpen(true);
          }}
        >
          Statements
        </button>
        <button type="button" className="statement-menu-trigger" onClick={() => setSettingsOpen(true)}>
          Canvas settings
        </button>
      </header>
      <div className="game-canvas-area">
        <Canvas
          graphData={graphData}
          onBackgroundRightClick={() => undefined}
          onNodeRightClick={(event, id) => {
            event.preventDefault();
            setSelectedNodeId(id);
            setStatementMenuOpen(true);
          }}
          linkNodes={linkNodes}
          onLinkRightClick={removeLink}
          directProve={(id) => {
            setSelectedNodeId(id);
            if (id.startsWith("proof-")) {
              void checkStatement(id, true);
            } else {
              setStatementMenuOpen(true);
            }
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
          selectedValidation={graphData.nodes.find((node) => node.id === selectedNodeId)?.validation}
          onClose={() => setStatementMenuOpen(false)}
          onEdit={editStatement}
          onDelete={deleteStatement}
          onLink={linkNodes}
          onUnlink={removeLink}
          onCheckFact={(id) => {
            setStatementMenuOpen(false);
            void checkStatement(id, false);
          }}
        />
      )}
      {settingsOpen && (
        <CanvasSettings
          graphData={graphData}
          hasSavedGraph={hasSavedGraph}
          onClose={() => setSettingsOpen(false)}
          onSave={saveCanvas}
          onLoad={loadCanvas}
          onImport={(file) => void importCanvas(file)}
          onImportArgument={(file) => void importArgumentFile(file)}
          onImportArgumentText={importArgumentText}
          onExport={exportCanvas}
          onUndo={() => dispatch({ type: "undo" })}
          onRedo={() => dispatch({ type: "redo" })}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          apiKey={apiKey}
          model={model}
          onApiKeyChange={(value) =>
            updateAISettings({ ...aiSettings, apiKey: value })
          }
          onModelChange={(value) =>
            updateAISettings({ ...aiSettings, model: value })
          }
          onDeleteAISettings={forgetAISettings}
          notice={notice}
        />
      )}
    </div>
  );
};

export default Game;
