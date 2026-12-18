import { fireEvent, render, screen } from "@testing-library/react";
import { CanvasSettings } from "./CanvasSettings";
import type { GraphData } from "./Canvas";

const graphData: GraphData = {
  rootId: "root",
  nodes: [{ id: "root", statement: "A claim", state: "None" }],
  links: [],
};

test("groups history, persistence, import/export, and AI settings", () => {
  const props = {
    graphData,
    hasSavedGraph: true,
    onClose: jest.fn(),
    onSave: jest.fn(),
    onLoad: jest.fn(),
    onImport: jest.fn(),
    onExport: jest.fn(),
    onUndo: jest.fn(),
    onRedo: jest.fn(),
    canUndo: true,
    canRedo: true,
    apiKey: "",
    model: "openai/gpt-4o-mini",
    onApiKeyChange: jest.fn(),
    onModelChange: jest.fn(),
    notice: "Ready",
  };
  render(<CanvasSettings {...props} />);

  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  fireEvent.click(screen.getByRole("button", { name: "Redo" }));
  fireEvent.click(screen.getByRole("button", { name: "Save to this browser" }));
  fireEvent.click(screen.getByRole("button", { name: "Load saved canvas" }));
  fireEvent.click(screen.getByRole("button", { name: "Export JSON" }));

  expect(props.onUndo).toHaveBeenCalledTimes(1);
  expect(props.onRedo).toHaveBeenCalledTimes(1);
  expect(props.onSave).toHaveBeenCalledTimes(1);
  expect(props.onLoad).toHaveBeenCalledTimes(1);
  expect(props.onExport).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("OpenRouter API key")).toBeInTheDocument();
  expect(screen.getByLabelText("Import canvas JSON")).toBeInTheDocument();
});
