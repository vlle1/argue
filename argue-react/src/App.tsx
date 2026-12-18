import React from 'react';
import './App.css';
import Game from './game/Game';
import { useState } from "react";

function App() {
  const [statement, setStatement] = useState<string|null>(null);
  return (
    <div className="App">
      {
        statement ? <Game root_statement={statement}></Game> : <LandingPage setStatement={setStatement}></LandingPage>
      }
    </div>
  );
}
const LandingPage = ({setStatement}: {setStatement: React.Dispatch<React.SetStateAction<string|null>>}) => {
  return (
    <div className="LandingPage">
      <h1>Welcome to argue-GPT!</h1>
      <p>Enter a statement you want to argue for...</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const formData = new FormData(e.target as HTMLFormElement);
          const expression = formData.get("expression")?.toString().trim() || "";
          if (expression) setStatement(expression);
        }}
      >
        <input
          type="text"
          placeholder=""
          name="expression"
          className="abs-in"
          required
        ></input>
      </form>
      <h2>
        How to use argue-GPT...
      </h2>
      <p>First, create a root statement that you want to argue for. AI checks are optional and use the model selected in AI settings.</p>
      <p>Add more statements using the input field.</p>
      <p><strong>Long-press a statement</strong> to edit or delete it and inspect its validation metadata. On desktop, right-click opens the same menu; on touch devices, tap a statement twice to open it.</p>
      <p><strong>Click two statements</strong> to create an implication attempt between them. Click additional premises and that attempt to bundle premises into the same attempt.</p>
      <p><strong>Double-click an implication node (⇒)</strong> to ask the AI whether its premises support its conclusion.</p>
      <p>Use <strong>Check as fact</strong> in a statement's menu to ask the AI whether it is true.</p>
      <p>Open <strong>Canvas settings</strong> to undo or redo, save locally, import/export the complete graph, or import a Markdown argument source using AI.</p>
      <p><strong>Right-click edge</strong> to remove the edge.</p>
      <p>See, if you can convince the AI of your root statement!</p>
      <h2>NOTE</h2>
      <p>This is a prototype. The graph runs in your browser without a backend; AI checks are optional and require your own OpenRouter API key.</p>
    </div>
  );
}

export default App;
