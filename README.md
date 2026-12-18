# What is this?
A web-app where you prove statements using logic and chat-gpt.\
The frontend uses react-force-graph to visualize the statements and their relations.

### Run locally

The browser app only requires Node.js and npm:

1. In `argue-react`, run `npm install`.
2. Run `npm start`.

No Rust server, `.env` file, or `openai.key` is required. To use AI checks,
enter your OpenRouter key in the app's AI settings.

### run Client only
run `npm start` in argue-react

### Legacy Rust server

The Rust server can still be started with `cargo run` from `backend`, but the
current Pages app does not use it.

## GitHub Pages deployment

The `argue-react` client is built and deployed automatically to GitHub Pages
when changes are pushed to `main`. The workflow also supports manual runs from
the Actions tab.

The responsive canvas opens a statement menu by long-press (right-click on
desktop); on touch devices, tapping a statement twice also opens it. Clicking
two statements creates an implication-attempt node (`⇒`);
additional premises can be connected to that same node. Double-click an attempt
to ask the configured model whether its premises support its conclusion.
Statement checks retain the model, check time, and justification in the node
menu. **Canvas settings** groups AI configuration, undo/redo, local save/load,
JSON canvas import/export, and argument-source import from a Markdown file or
pasted text. Import uses the configured OpenRouter model to extract
propositions and the logical connections expressed between them, then appends
those statements and implication attempts to the current graph. Graph changes,
including AI results and imports, can be undone and redone.

Before the first deployment, a repository admin must enable GitHub Pages in
**Settings → Pages** and set **Build and deployment → Source** to **GitHub
Actions**. The workflow token can deploy the site but cannot create its initial
Pages configuration.

GitHub Pages hosts the static app only; it does not run the Rust backend. The
current `argue-react` client keeps the graph in browser memory and does not
require that backend. AI checks are optional and use OpenRouter directly from
the browser, so there is no server-side API key or shared AI budget.

For AI checks, enter an OpenRouter API key and a model ID in the app's AI
settings. The key and model are saved automatically in the current browser's
local storage; use **Delete saved AI settings** to remove them. Requests are
billed to the user's OpenRouter account. Prompts are sent to OpenRouter and the
selected model provider, so this is not offline or end-to-end private. Local
storage is accessible to this site's scripts, so avoid saving a key on a shared
device.

This addresses issue #2's model-wiring question by using OpenRouter's
OpenAI-compatible endpoint for a single user-provided key and selectable model
IDs. Alternatives are a server-side proxy (keeps provider credentials off the
browser but requires a backend and quota enforcement) or a local browser model
(no hosted AI account, but requires model downloads and suitable browser
hardware). Without OpenRouter or another model service, graph editing still
works but AI checks are unavailable.


## Documentation

## Legacy client/server WebSocket protocol
```json
"GetGameState"
{"Add":{"statement":"..."}}
{"Delete":{"id":[0,0]}}
{"Edit":{"id":[0,0],"statement":"..."}}
{"Link":{"premise":[0,0],"conclusion":[0,0]}}
{"Unlink":{"premise":[0,0],"conclusion":[0,0]}}
{"ProveDirect":{"id":[0,0]}}
{"ProveImplication":{"id":[0,0]}}
```

Example:
```json
{"Add":{"statement":"Socrates is a man."}}
{"Add": {"statement":"Every man is mortal."}}
{"Add": {"statement": "Socrates is mortal."}}
{"Link":{"premise":[1,0],"conclusion":[3,0]}}
{"Link":{"premise":[2,0],"conclusion":[3,0]}}
{"ProveImplication":{"id":[3,0]}}
{"ProveDirect":{"id":[1,0]}}
{"ProveDirect":{"id":[2,0]}}
```

## Server ws-messages
STATE = None|DirectlyProven|ImpliedUnproven|ImpliedProven

```json
{"NewNodeId":{"id":[0,0]}}
{"GameState":{"statements":[{"id":[0,0],"statement": "...","state": "STATE","parents":[[0,0]],"children": [[0,0]],},]}, "root": [0,0]}
{"Comment":{"id":[0,0],"comment": "...","success": false}}
"Win"
{"AICooldown":{"seconds":15}}
{"Error":{"NoSuchNode":[0,0]}}
{"Error":"RemoveRoot"}
{"Error":{"AddExistingLink":{"child":[0,0],"parent":[0,0]}}}
{"Error":{"RemoveNonExistentLink":{"child":[0,0],"parent":[0,0]}}}
```
