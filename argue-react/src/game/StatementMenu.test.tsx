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
  const props = {
    graphData: data,
    selectedId,
    onClose: jest.fn(),
    onSelect: jest.fn(),
    onEdit: jest.fn(),
    onDelete: jest.fn(),
    onLink: jest.fn(),
    onUnlink: jest.fn(),
    onCheckFact: jest.fn(),
    onCheckImplication: jest.fn(),
  };
  render(<StatementMenu {...props} />);
  return props;
}

test("edits and deletes the selected statement", () => {
  const props = renderMenu();

  fireEvent.change(screen.getByLabelText("Edit statement"), {
    target: { value: "Updated premise" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save statement" }));
  expect(props.onEdit).toHaveBeenCalledWith("premise", "Updated premise");

  fireEvent.click(screen.getByRole("button", { name: "Delete statement" }));
  expect(props.onDelete).toHaveBeenCalledWith("premise");
});

test("allows linking and unlinking statements", () => {
  const props = renderMenu();

  fireEvent.click(screen.getByRole("button", { name: "Link statements" }));
  expect(props.onLink).toHaveBeenCalledWith("premise", "root");

  fireEvent.click(
    screen.getByRole("button", {
      name: "Unlink A premise from Root statement",
    })
  );
  expect(props.onUnlink).toHaveBeenCalledWith("premise", "root");

  fireEvent.change(screen.getByLabelText("Select statement"), {
    target: { value: "root" },
  });
  expect(props.onSelect).toHaveBeenCalledWith("root");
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
