import { fireEvent, render, screen } from "@testing-library/react";
import { StatementMenu } from "./StatementMenu";
import type { GraphData } from "./Canvas";

const graphData: GraphData = {
  rootId: "root",
  nodes: [
    { id: "root", statement: "Root statement", state: "None" },
    { id: "premise", statement: "A premise", state: "None" },
  ],
  links: [{ source: "premise", target: "root" }],
};

function renderMenu(selectedId = "premise", data = graphData) {
  const callbacks = {
    graphData: data,
    selectedId,
    onClose: jest.fn(),
    onEdit: jest.fn(),
    onDelete: jest.fn(),
    onLink: jest.fn(),
    onUnlink: jest.fn(),
    onCheckFact: jest.fn(),
  };
  render(<StatementMenu {...callbacks} />);
  return callbacks;
}

test("edits and deletes the selected statement", () => {
  const utils = renderMenu();

  fireEvent.change(screen.getByLabelText("Edit statement"), {
    target: { value: "Updated premise" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save statement" }));
  expect(utils.onEdit).toHaveBeenCalledWith("premise", "Updated premise");

  fireEvent.click(screen.getByRole("button", { name: "Delete statement" }));
  expect(utils.onDelete).toHaveBeenCalledWith("premise");
});

test("allows linking and unlinking statements", () => {
  const utils = renderMenu();

  fireEvent.click(screen.getByRole("button", { name: "Link statements" }));
  expect(utils.onLink).toHaveBeenCalledWith("premise", "root");

  fireEvent.click(
    screen.getByRole("button", {
      name: "Unlink A premise from Root statement",
    })
  );
  expect(utils.onUnlink).toHaveBeenCalledWith("premise", "root");

  expect(screen.queryByLabelText("Select statement")).not.toBeInTheDocument();
});

test("allows deleting the root if another node remains", () => {
  renderMenu("root");
  expect(
    screen.getByRole("button", { name: "Delete statement" })
  ).toBeEnabled();
});

test("requires at least one statement to remain", () => {
  const onlyRoot: GraphData = {
    rootId: "root",
    nodes: [{ id: "root", statement: "Root statement", state: "None" }],
    links: [],
  };
  renderMenu("root", onlyRoot);
  expect(
    screen.getByRole("button", { name: "Delete statement" })
  ).toBeDisabled();
});

test("shows validation metadata in the node menu", () => {
  render(
    <StatementMenu
      graphData={graphData}
      selectedId="premise"
      selectedValidation={{
        model: "test/model",
        timestamp: "2026-01-02T03:04:05.000Z",
        justification: "The premise is supported.",
      }}
      onClose={jest.fn()}
      onEdit={jest.fn()}
      onDelete={jest.fn()}
      onLink={jest.fn()}
      onUnlink={jest.fn()}
      onCheckFact={jest.fn()}
    />
  );
  expect(screen.getByText("test/model")).toBeInTheDocument();
  expect(screen.getByText("The premise is supported.")).toBeInTheDocument();
});
