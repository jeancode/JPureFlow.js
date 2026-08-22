# ⚡ JPureFlow.js

<p align="center">
  <img src="demo_screenshot.png" alt="JPureFlow.js Demo Screenshot" width="100%" style="border-radius: 10px; box-shadow: 0 8px 32px rgba(0,0,0,0.6);" />
</p>

<p align="center">
  <strong>Ultra-lightweight, zero-dependency visual node engine in Pure Vanilla JavaScript.</strong><br>
  Built for AI agent orchestration, reactive workflows, IoT automation, and interactive web canvases.
</p>

<p align="center">
  <a href="https://github.com/jeancode/JPureFlow.js"><img src="https://img.shields.io/badge/version-2.0.0-orange.svg" alt="Version"></a>
  <a href="https://github.com/jeancode/JPureFlow.js/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License"></a>
  <a href="https://github.com/jeancode"><img src="https://img.shields.io/badge/author-jeancode-emerald.svg" alt="Author"></a>
</p>

---

## 🌟 Why JPureFlow.js?

Most node-based flow libraries (like *React Flow*) force you to install heavy framework dependencies, complex build tools (Webpack/Vite), and hundreds of megabytes of `node_modules`.

**JPureFlow.js is the zero-dependency alternative.**
- 🚀 **100% Vanilla JS & CSS** — Drop it into any plain HTML file, Python Flask/Django template, Arduino web server, or modern framework.
- 🎛️ **Interactive Node UI Widgets** — Embed Sliders, iOS-style Switches, Floating Dropdowns, Color Pickers, Number inputs, and Action Buttons directly inside nodes with automatic two-way Data Binding.
- 🤖 **AI & Backend Native** — Complete JSON Export/Import with integrity checksum validation, state snapshots, and real-time lifecycle event hooks.
- 🎨 **Modern Cyberpunk Glassmorphism** — Sleek dark UI with glowing neon ports, Bézier SVG flow animations, and magnetic node repulsion.
- ↩️ **Time Machine** — Built-in Undo/Redo history stack and memory telemetry metrics.

---

## 📁 Repository Structure

| File | Description |
|---|---|
| [`nodos_engine.js`](./nodos_engine.js) | Core engine library (62 KB) — Pure JS, zero dependencies. |
| [`nodos_engine.css`](./nodos_engine.css) | Core engine stylesheet (14 KB) — Non-invasive scoped styles. |
| [`nodos.html`](./nodos.html) | Interactive live demo with playground toolbar. |
| [`documentacion.html`](./documentacion.html) | Full documentation catalog with real-time search and previews. |
| [`INTEGRATION_SKILL.md`](./INTEGRATION_SKILL.md) | AI Agent System Prompt & comprehensive integration manual. |

---

## 🚀 Quick Start

### 1. Include in HTML
```html
<link rel="stylesheet" href="nodos_engine.css">
<script src="nodos_engine.js"></script>

<div id="app">
  <canvas id="canvas"></canvas>
  <div id="viewport">
    <svg id="svg-edges" viewBox="-3000 -3000 9000 9000"></svg>
    <svg id="edge-temp" viewBox="-3000 -3000 9000 9000"></svg>
    <div id="nodes"></div>
  </div>
</div>
```

### 2. Create Nodes & Connect
```javascript
// Add an AI Agent node with custom UI controls
window.graph.addNode({
  id: 'ai_agent',
  nombre: 'Agente LLM IA',
  tipo: 'proceso',
  icon: '🤖',
  posicion: { x: 300, y: 150 },
  entradas: [{ id: 'in_prompt', label: 'Prompt', tipo: 'string' }],
  salidas: [{ id: 'out_result', label: 'Respuesta', tipo: 'string', color: '#F97316' }],
  controles: [
    { tipo: 'select', id: 'modelo', label: 'Modelo', options: ['GPT-4', 'Claude 3', 'Llama 3'], defaultValue: 'GPT-4' },
    { tipo: 'slider', id: 'temp', label: 'Temperatura', min: 0, max: 100, defaultValue: 70 },
    { tipo: 'checkbox', id: 'streaming', label: 'Modo Streaming' },
    { tipo: 'button', id: 'btn_run', text: 'Ejecutar Flujo', color: '#10B981' }
  ]
});

// Connect nodes with animated particles
window.graph.connect('source_node', 'out_data', 'ai_agent', 'in_prompt', '#60A5FA', { animated: true });

// Listen for button clicks to trigger backend APIs
window.graph.onControlClick = (nodeId, ctrlId, estadoInterno) => {
  if (ctrlId === 'btn_run') {
    fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ node: nodeId, config: estadoInterno, graph: JSON.parse(window.graph.export(true)) })
    });
  }
};
```

---

## 📡 Complete Public API (`window.graph`)

| Method | Description |
|---|---|
| `addNode(config, x?, y?)` | Create and render a node. Returns node object. |
| `updateNode(id, updates)` | Update properties in real time (name, style, physics). |
| `connect(from, fromPort, to, toPort, color?, opts?)` | Connect two ports with Bézier SVG edge. |
| `disconnect(edgeId)` | Remove an edge. |
| `export(withChecksum?)` | Serialize graph to JSON with MD5 integrity hash. |
| `import(jsonString)` | Load graph with coherence validator. |
| `undo()` / `redo()` | Undo or redo state changes. |
| `setNodeState(id, key, val, type?)` | Write to `estadoInterno` (public) or `estadoOculto` (private). |
| `getNodeState(id, key, type?)` | Read from `estadoInterno` or `estadoOculto`. |
| `getGraphSize()` / `getTotalSize()` | Get memory usage metrics in bytes. |
| `on(event, callback)` | Subscribe to lifecycle events (`nodeCreated`, `connected`, etc.). |
| `onControlClick` | Hook for UI button clicks. |

---

## 📄 License
MIT License © [Jean Code](https://github.com/jeancode)
