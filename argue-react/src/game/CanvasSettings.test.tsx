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
    onImportArgument: jest.fn(),
    onImportArgumentText: jest.fn(() => true),
    onExport: jest.fn(),
    onUndo: jest.fn(),
    onRedo: jest.fn(),
    canUndo: true,
    canRedo: true,
    apiKey: "",
    model: "openai/gpt-4o-mini",
    onApiKeyChange: jest.fn(),
    onModelChange: jest.fn(),
    onDeleteAISettings: jest.fn(),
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
  fireEvent.click(
    screen.getByRole("button", { name: "Delete saved AI settings" })
  );
  expect(props.onDeleteAISettings).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Import canvas JSON")).toBeInTheDocument();
  const markdownFile = new File(["Claim"], "argument.md", {
    type: "text/markdown",
  });
  fireEvent.change(screen.getByLabelText("Import argument Markdown"), {
    target: { files: [markdownFile] },
  });
  expect(props.onImportArgument).toHaveBeenCalledWith(markdownFile);
  fireEvent.change(screen.getByLabelText("Pasted argument source"), {
    target: { value: "A claim, because of evidence." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Import pasted argument" })
  );
  expect(props.onImportArgumentText).toHaveBeenCalledWith(
    "A claim, because of evidence."
  );
  expect(screen.getByLabelText("Pasted argument source")).toHaveValue("");
  props.onImportArgumentText.mockReturnValueOnce(false);
  fireEvent.change(screen.getByLabelText("Pasted argument source"), {
    target: { value: "Keep this source" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Import pasted argument" })
  );
  expect(screen.getByLabelText("Pasted argument source")).toHaveValue(
    "Keep this source"
  );
});
