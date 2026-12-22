import { useState } from "react";
import StatusBadge from "./StatusBadge.jsx";

// The session's steps, one under the other:
//
//   1  ●  Type 'tomsmith' into the Username field         type
//   2  ●  Click the Login button                           click
//         1.1  context      no hint: kept all 84 elements
//         1.2  executor     id ✔ 1 match, the right one
//   3  ○  Add a step…
//
// Clicking a step opens it in place: its XPath, how it was found, and what each part did.
// readOnly: a closed session, to look at only (no edits, no new steps).
export default function StepList({ nodes, selectedId, busy, readOnly, onSelect, onAdd, onEdit, onRun }) {
  return (
    <section className="card steps">
      <header className="steps-header">
        <h2>Steps</h2>
        <span className="muted small">{nodes.length}</span>
      </header>

      <ol className="step-list">
        {nodes.map((node, index) => (
          <Step
            key={node.id}
            node={node}
            number={index + 1}
            open={node.id === selectedId}
            busy={busy}
            readOnly={readOnly}
            onToggle={() => onSelect(node.id === selectedId ? null : node.id)}
            onEdit={onEdit}
            onRun={onRun}
          />
        ))}
        {!readOnly && <AddStep number={nodes.length + 1} onAdd={onAdd} />}
      </ol>

      {readOnly && nodes.length === 0 && <p className="muted small steps-empty">This session has no steps.</p>}
    </section>
  );
}

function Step({ node, number, open, busy, readOnly, onToggle, onEdit, onRun }) {
  const result = node.result;

  return (
    <li className={`step status-${node.status} ${open ? "open" : ""}`}>
      <button className="step-row" onClick={onToggle} aria-expanded={open}>
        <span className="step-number">{number}</span>
        <StatusIcon status={node.status} />
        <span className="step-text">{node.prompt}</span>
        {result?.action && <span className="step-action">{result.action}</span>}
      </button>

      {open && (
        <div className="step-detail">
          {!readOnly && (
            <input className="input" value={node.prompt} onChange={(e) => onEdit(node.id, e.target.value)} />
          )}

          <dl className="facts">
            <dt>XPath</dt>
            <dd>{result?.xpath ? <code className="xpath">{result.xpath}</code> : "—"}</dd>

            <dt>Action</dt>
            <dd>{result?.action ?? "—"}{result?.value ? ` · "${result.value}"` : ""}</dd>

            <dt>Found by</dt>
            <dd>{result ? `${result.route ?? "—"} · confidence ${result.confidence.toFixed(2)}` : "—"}</dd>

            <dt>Status</dt>
            <dd><StatusBadge status={node.status} /></dd>

            {result?.effect && (<><dt>Effect</dt><dd>{result.effect}</dd></>)}
            {result?.reason && (<><dt>Reason</dt><dd>{result.reason}</dd></>)}
          </dl>

          <Timeline number={number} lines={result?.steps ?? []} />

          {!readOnly && (
            <button className="button primary" onClick={() => onRun(node)} disabled={busy || node.status === "running"}>
              {node.status === "running" ? "Running…" : "Run this step"}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

// The step's circle on the vertical line: empty while waiting, spinning while running, then a mark.
const MARKS = { done: "✓", failed: "✕", not_found: "?", unsure: "!" };

function StatusIcon({ status }) {
  return <span className={`step-icon icon-${status}`}>{MARKS[status] ?? ""}</span>;
}

// What each part did, numbered under the step: 2.1, 2.2...
// "laya: picked Inspirations (link)" -> part "laya", text "picked Inspirations (link)"
function Timeline({ number, lines }) {
  if (lines.length === 0) {
    return <p className="muted small">Run the step to see what each part did.</p>;
  }
  return (
    <ol className="timeline">
      {lines.map((line, i) => {
        const [part, ...rest] = line.split(":");
        return (
          <li key={i}>
            <span className="timeline-number">{number}.{i + 1}</span>
            <span className="timeline-part">{part}</span>
            <span>{withColoredMarks(rest.join(":").trim())}</span>
          </li>
        );
      })}
    </ol>
  );
}

// "text ✘ 3 matches" -> the ✘ in red, the ✔ in green
function withColoredMarks(text) {
  return text.split(/([✔✘])/).map((piece, i) => {
    if (piece === "✔") return <span key={i} className="ok">✔</span>;
    if (piece === "✘") return <span key={i} className="fail">✘</span>;
    return piece;
  });
}

function AddStep({ number, onAdd }) {
  const [prompt, setPrompt] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!prompt.trim()) return;
    onAdd(prompt.trim());
    setPrompt("");
  }

  return (
    <li className="step add-step">
      <form className="step-row" onSubmit={submit}>
        <span className="step-number">{number}</span>
        <span className="step-icon icon-add">+</span>
        <input
          className="step-input"
          placeholder="Add a step: click on About us"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <button className="button primary small-button" disabled={!prompt.trim()}>Add</button>
      </form>
    </li>
  );
}
