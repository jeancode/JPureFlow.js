# SKILL DE INTEGRACIÓN: JPUREFLOW.JS (ENGINE NODOS)

> **Propósito:** Este documento es un contexto completo (System Prompt / Skill) para que cualquier modelo de IA (ChatGPT, Claude, Gemini, Llama, etc.) aprenda a usar la librería visual de nodos **JPureFlow.js** (`nodos_engine.js`) y la integre con sistemas externos (Python, Node.js, Arduino, C++, etc.).

---

## 🏗️ ARQUITECTURA

El motor es una **librería 100% Vanilla JS** (sin dependencias) que renderiza un editor visual de nodos sobre HTML + Canvas + SVG.

**Archivos del proyecto:**
| Archivo | Descripción |
|---|---|
| `nodos_engine.js` | Motor completo JS (62KB). Lógica de nodos, cables, UI, historial. |
| `nodos_engine.css` | Estilos de la librería (14KB). Nodos, cables, puertos y controles UI. |
| `nodos.html` | Demo interactiva y host visual de ejemplo. |
| `documentacion.html` | Documentación visual interactiva con buscador. |

**API Global:** Todo se expone en `window.graph`. Esta es la **única interfaz** que debe usarse para comunicarse con el motor. Nunca se debe modificar `nodos_engine.js` directamente.

---

## 🧱 1. CREACIÓN DE NODOS

```javascript
const nodo = window.graph.addNode({
  // === IDENTIFICACIÓN ===
  id: "mi_nodo_1",           // String o UUID. Si se omite, se autogenera con uuidv4().
  nombre: "Procesador IA",   // Título visible en la cabecera.
  tipo: "proceso",           // "entrada" | "proceso" | "salida" (define color por defecto).
  icon: "🤖",                // Emoji decorativo en la cabecera.

  // === POSICIÓN ===
  posicion: { x: 200, y: 100 },

  // === PUERTOS (Entradas y Salidas) ===
  // Formato simple (solo cantidad):
  entradas: 2,
  salidas: 1,
  // Formato avanzado (con nombres, tipos y colores):
  entradas: [
    { id: "in_data", label: "Datos", color: "#4C8DFF", tipo: "json" },
    { id: "in_config", label: "Config", color: "#10B981", tipo: "object" }
  ],
  salidas: [
    { id: "out_result", label: "Resultado", color: "#F97316", tipo: "json" }
  ],

  // === COMPORTAMIENTO ===
  close: true,               // Mostrar botón ✕ para eliminar.
  minimize: true,            // Mostrar botón ▬ para colapsar.
  minimized: false,          // Estado inicial (colapsado o expandido).
  animated: true,            // Partículas SVG animadas en los cables de salida.
  backdropBlur: true,        // Efecto Glassmorphism (desenfoque de fondo).
  glassShine: true,          // Animación de reflejo de cristal.
  magnetic: true,            // Repulsión física entre nodos cercanos.
  tooltip: "Texto emergente al pasar el mouse",

  // === ESTILOS VISUALES ===
  style_node: {
    background: "#1F1B16",
    color: "#C4622D",         // Color de acento (puertos, bordes).
    border: "1px solid #C4622D",
    borderRadius: "12px",
    width: "250px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.5)"
  },
  header: {
    background: "linear-gradient(135deg, #1a1a2e, #16213e)",
    textColor: "#ffffff",
    dotColor: "#10B981",
    borderBottom: "1px solid rgba(255,255,255,0.1)"
  },

  // === CONTROLES UI (Data Binding Automático) ===
  controles: [
    { tipo: "text",     id: "url",       label: "API URL",      defaultValue: "https://..." },
    { tipo: "number",   id: "reintentos", label: "Reintentos",  min: 0, max: 10, defaultValue: 3 },
    { tipo: "slider",   id: "velocidad", label: "Velocidad",    min: 1, max: 100, step: 1, defaultValue: 50 },
    { tipo: "select",   id: "modelo",    label: "Modelo IA",    options: ["GPT-4", "Claude 3", "Llama 3"], defaultValue: "GPT-4" },
    { tipo: "color",    id: "tema",      label: "Color Tema",   defaultValue: "#C4622D" },
    { tipo: "checkbox", id: "debug",     label: "Modo Debug" },
    { tipo: "button",   id: "btn_run",   text: "Ejecutar",      color: "#10B981" }
  ],
  // Nota: Los valores de cada control se almacenan automáticamente en nodo.estadoInterno[id_del_control].

  // === HTML PERSONALIZADO ===
  htmlPersonalizado: "<div style='padding:8px; color:#9CA3AF;'>Contenido libre aquí</div>"
});
```

---

## 💾 2. MEMORIA: ESTADO INTERNO Y OCULTO

Cada nodo tiene dos diccionarios de memoria:
- **`estadoInterno`**: Visible, vinculado automáticamente a los controles UI. Se incluye en el JSON de exportación.
- **`estadoOculto`**: Privado, para tokens, claves API u otros datos que no deben mostrarse.

```javascript
// LEER estado
let vel = window.graph.getNodeState("mi_nodo_1", "velocidad", "interno");
let token = window.graph.getNodeState("mi_nodo_1", "api_key", "oculto");

// ESCRIBIR estado (desde el backend hacia el frontend)
window.graph.setNodeState("mi_nodo_1", "velocidad", 75, "interno");
window.graph.setNodeState("mi_nodo_1", "api_key", "sk-xxx", "oculto");
```

---

## 🔗 3. CONEXIONES (CABLES)

```javascript
// Conectar dos nodos
window.graph.connect(
  "nodo_origen",    // ID del nodo origen
  "out_result",     // ID del puerto de salida
  "nodo_destino",   // ID del nodo destino
  "in_data",        // ID del puerto de entrada
  "#F97316",        // Color del cable (hex, opcional)
  {
    animated: true,       // Partículas animadas en el cable
    solid: false,         // true = línea continua, false = curva bezier
    strictTypes: false    // Validar compatibilidad de tipos de puerto
  }
);

// Desconectar un cable por su ID
window.graph.disconnect("e_abc123");

// Obtener todos los cables
const cables = window.graph.getEdges();
```

---

## 📡 4. EVENTOS (HOOKS PARA EL BACKEND)

El motor emite eventos en cada acción del usuario. El backend (o la IA integradora) debe suscribirse a los que necesite.

```javascript
// Ciclo de vida de nodos
window.graph.on("nodeCreated",    (node) => { /* Nodo creado */ });
window.graph.on("nodeDeleted",    (info) => { /* Nodo eliminado. info = {id, nombre} */ });
window.graph.on("nodeClick",      (ev)   => { /* ev.node, ev.targetArea ('header'|'body'), ev.button */ });
window.graph.on("nodeRightClick", (ev)   => { /* Clic derecho sobre un nodo */ });

// Ciclo de vida de cables
window.graph.on("connected",      (edge) => { /* Cable creado. edge = {id, from, fromPort, to, toPort} */ });
window.graph.on("disconnected",   (edge) => { /* Cable eliminado */ });

// Importación
window.graph.on("imported",       (info) => { /* info = {nodes: N, edges: N} */ });
window.graph.on("importError",    (msg)  => { /* Error de checksum o parseo */ });

// Historial
window.graph.on("undo",           (action) => { /* Se ejecutó undo */ });
window.graph.on("redo",           (action) => { /* Se ejecutó redo */ });

// Limpieza
window.graph.on("cleared",        ()     => { /* Grafo vaciado */ });

// Emitir eventos personalizados
window.graph.emit("miEventoCustom", { dato: "valor" });

// Dejar de escuchar
window.graph.off("connected", miFuncionCallback);
```

### Interceptar botones de los controles UI:
```javascript
window.graph.onControlClick = (nodeId, ctrlId, estadoInterno) => {
    console.log(`Botón ${ctrlId} presionado en nodo ${nodeId}`);
    console.log("Estado actual del nodo:", estadoInterno);

    // Ejemplo: enviar al backend
    fetch("/api/ejecutar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodo: nodeId, config: estadoInterno })
    });
};
```

---

## ⚡ 5. MODIFICACIÓN EN TIEMPO REAL

```javascript
// Actualización masiva de propiedades
window.graph.updateNode("mi_nodo_1", {
  nombre: "Nuevo Título",
  icon: "✅",
  posicion: { x: 300, y: 200 },
  style_node: { background: "#0f0f0f", border: "2px solid #10B981" },
  header: { background: "#10B981", textColor: "#000" },
  animated: true,
  magnetic: false,
  glassShine: true
});

// Helpers rápidos
window.graph.setPosition("mi_nodo_1", 400, 300);
window.graph.setStyle("mi_nodo_1", { background: "#222", color: "#ff0" });
window.graph.setTitle("mi_nodo_1", "Título Actualizado");
window.graph.setIcon("mi_nodo_1", "🔥");

// Eliminar un nodo
window.graph.removeNode("mi_nodo_1");

// Limpiar todo el grafo
window.graph.clear();

// Obtener referencias
const nodo = window.graph.getNode("mi_nodo_1");  // Objeto completo del nodo
const todos = window.graph.getNodes();            // Array de todos los nodos
const cables = window.graph.getEdges();           // Array de todos los cables
```

---

## 🔄 6. EXPORTAR / IMPORTAR (PERSISTENCIA)

El grafo entero se serializa a JSON para guardarlo en base de datos, enviarlo por WebSocket o almacenarlo en un archivo.

```javascript
// EXPORTAR con checksum de seguridad (recomendado para producción)
const jsonSeguro = window.graph.export(true);
// Retorna: {"data": {"nodes":[...], "edges":[...]}, "checksum": 123456789}

// EXPORTAR sin checksum (más ligero, útil para snapshots internos)
const jsonLigero = window.graph.export(false);
// Retorna: {"nodes":[...], "edges":[...]}

// IMPORTAR (renderiza todo de golpe)
const exito = window.graph.import(jsonSeguro);
// Retorna true si fue exitoso, false si falló.
// El motor valida el checksum y ejecuta un "Revisor de Coherencia"
// que descarta cables que apunten a nodos que no existen.
```

### Estructura del JSON exportado:
```json
{
  "data": {
    "nodes": [
      {
        "id": "uuid-xxx",
        "nombre": "Procesador IA",
        "tipo": "proceso",
        "icon": "🤖",
        "animated": true,
        "magnetic": false,
        "posicion": { "x": 200, "y": 100 },
        "entradas": [{"id": "in_data", "label": "Datos"}],
        "salidas": [{"id": "out_result", "label": "Resultado"}],
        "style_node": { "background": "#1F1B16" },
        "controles": [{"tipo": "slider", "id": "velocidad", "min": 1, "max": 100}],
        "htmlPersonalizado": "",
        "estadoInterno": { "velocidad": 75, "modelo": "GPT-4" },
        "estadoOculto": { "api_key": "sk-xxx" }
      }
    ],
    "edges": [
      {
        "id": "e_uuid-yyy",
        "from": "nodo_1",
        "fromPort": "out_result",
        "to": "nodo_2",
        "toPort": "in_data",
        "color": "#F97316",
        "animated": true
      }
    ]
  },
  "checksum": 123456789
}
```

---

## ↩️ 7. HISTORIAL (UNDO / REDO)

El motor hace snapshots automáticos en cada acción (crear, borrar, conectar, cambiar un control).

```javascript
window.graph.undo();  // Deshace la última acción
window.graph.redo();  // Rehace la acción deshecha
```

---

## 📊 8. TELEMETRÍA (USO DE MEMORIA)

```javascript
let bytesGrafo     = window.graph.getGraphSize();     // Peso del grafo actual (sin historial)
let bytesHistorial = window.graph.getHistorySize();   // Peso del stack de undo/redo
let bytesTotal     = window.graph.getTotalSize();      // Grafo + Historial combinados

console.log(`Grafo: ${(bytesGrafo/1024).toFixed(2)} KB`);
console.log(`Historial: ${(bytesHistorial/1024).toFixed(2)} KB`);
console.log(`Total: ${(bytesTotal/1024).toFixed(2)} KB`);
```

---

## 🛡️ 9. VALIDACIÓN DE TIPOS EN PUERTOS

El motor puede bloquear conexiones entre puertos incompatibles.

```javascript
// Activar/Desactivar globalmente
window.graph.setStrictTypes(true);
let activo = window.graph.getStrictTypes(); // true

// Definir tipos en los puertos al crear nodos
window.graph.addNode({
  nombre: "Origen",
  salidas: [{ id: "out_json", label: "JSON", tipo: "json" }]
});
window.graph.addNode({
  nombre: "Destino",
  entradas: [{ id: "in_num", label: "Número", tipo: "number" }]
});
// Con strictTypes=true, conectar out_json -> in_num será rechazado.
```

---

## 🎯 10. HIT AREA (ZONA DE CONEXIÓN)

Controla el radio de colisión del mouse para facilitar la conexión de cables (útil en pantallas táctiles).

```javascript
window.graph.setHitArea({
  mode: "extended",    // "normal" | "extended" | "full"
  radius: 20           // Radio en píxeles
});
let config = window.graph.getHitArea();
```

---

## 🔧 REFERENCIA RÁPIDA: MÉTODOS COMPLETOS DE `window.graph`

| Método | Descripción |
|---|---|
| `addNode(config, x?, y?)` | Crea un nodo y lo renderiza. Retorna el objeto nodo. |
| `updateNode(id, updates)` | Actualiza propiedades de un nodo existente. |
| `getNode(id)` | Retorna el objeto nodo o `null`. |
| `getNodes()` | Retorna el array de todos los nodos. |
| `removeNode(id)` | Elimina un nodo y sus cables. |
| `clear()` | Elimina todos los nodos y cables. |
| `setPosition(id, x, y)` | Mueve un nodo. |
| `setStyle(id, styleObj)` | Cambia estilos visuales. |
| `setTitle(id, titulo)` | Cambia el título. |
| `setIcon(id, emoji)` | Cambia el emoji. |
| `connect(from, fromPort, to, toPort, color?, opts?)` | Crea un cable. Retorna `true/false`. |
| `disconnect(edgeId)` | Elimina un cable. |
| `getEdges()` | Retorna el array de todos los cables. |
| `setNodeState(id, key, value, tipo?)` | Escribe en `estadoInterno` o `estadoOculto`. |
| `getNodeState(id, key, tipo?)` | Lee de `estadoInterno` o `estadoOculto`. |
| `export(withChecksum?)` | Serializa el grafo a JSON string. |
| `import(jsonString)` | Carga un grafo desde JSON. Retorna `true/false`. |
| `undo()` | Deshace la última acción. |
| `redo()` | Rehace la acción deshecha. |
| `getGraphSize()` | Bytes del grafo actual. |
| `getHistorySize()` | Bytes del historial. |
| `getTotalSize()` | Bytes totales (grafo + historial). |
| `setStrictTypes(bool)` | Activa/desactiva validación de tipos. |
| `getStrictTypes()` | Retorna si la validación está activa. |
| `setHitArea(config)` | Configura zona de conexión. |
| `getHitArea()` | Retorna configuración de zona de conexión. |
| `on(evento, callback)` | Suscribe a un evento. |
| `off(evento, callback)` | Desuscribe de un evento. |
| `emit(evento, data)` | Emite un evento personalizado. |
| `onControlClick` | Propiedad/Hook para interceptar clics en botones UI. |

---

## 🌐 EJEMPLO COMPLETO: INTEGRACIÓN CON BACKEND (Python Flask)

### Frontend (dentro de nodos.html o un script aparte):
```javascript
// 1. Crear flujo visual
const n1 = window.graph.addNode({
  id: "sensor", nombre: "Sensor Arduino", tipo: "entrada", icon: "📡",
  posicion: {x: 100, y: 100}, salidas: [{id: "out_temp", label: "Temperatura"}],
  controles: [
    { tipo: "number", id: "intervalo", label: "Intervalo (ms)", defaultValue: 1000 },
    { tipo: "button", id: "btn_start", text: "Iniciar Lectura", color: "#10B981" }
  ]
});

const n2 = window.graph.addNode({
  id: "procesador", nombre: "Filtro Python", tipo: "proceso", icon: "🐍",
  posicion: {x: 400, y: 100},
  entradas: [{id: "in_raw", label: "Raw Data"}],
  salidas: [{id: "out_clean", label: "Datos Filtrados"}],
  controles: [
    { tipo: "select", id: "algoritmo", label: "Algoritmo", options: ["Media", "Kalman", "Low-Pass"] }
  ]
});

window.graph.connect("sensor", "out_temp", "procesador", "in_raw", "#4C8DFF");

// 2. Hook para enviar al backend cuando se presione el botón
window.graph.onControlClick = (nodeId, ctrlId, estado) => {
    if (ctrlId === "btn_start") {
        fetch("http://localhost:5000/api/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                grafo: JSON.parse(window.graph.export(true)),
                nodo_origen: nodeId,
                configuracion: estado
            })
        })
        .then(r => r.json())
        .then(data => console.log("Backend respondió:", data));
    }
};
```

### Backend (Python Flask):
```python
from flask import Flask, request, jsonify
app = Flask(__name__)

@app.route("/api/start", methods=["POST"])
def start():
    payload = request.json
    grafo = payload["grafo"]["data"]
    config = payload["configuracion"]

    # Leer valores configurados en el frontend
    intervalo = config.get("intervalo", 1000)
    nodos = grafo["nodes"]
    conexiones = grafo["edges"]

    # Encontrar el nodo procesador y su algoritmo
    procesador = next(n for n in nodos if n["id"] == "procesador")
    algoritmo = procesador["estadoInterno"].get("algoritmo", "Media")

    print(f"Iniciando lectura cada {intervalo}ms con filtro: {algoritmo}")
    return jsonify({"status": "ok", "algoritmo": algoritmo})

if __name__ == "__main__":
    app.run(port=5000)
```

---

## 📋 INSTRUCCIONES PARA LA IA INTEGRADORA

1. **NO modifiques `nodos_engine.js`.** Trátalo como una librería compilada/cerrada.
2. Tu código puente debe interactuar **únicamente** a través de `window.graph`.
3. Para crear flujos, usa `addNode()` secuencialmente y luego `connect()`.
4. Para comunicar con el backend, usa `onControlClick` + `fetch/WebSocket`.
5. Para guardar/cargar, usa `export(true)` / `import(json)`.
6. Los controles UI (`controles: [...]`) hacen Data Binding automático. No necesitas addEventListener manual.
7. Para inyectar HTML libre dentro de un nodo, usa `htmlPersonalizado`.
8. Para datos sensibles (tokens, API keys), usa `estadoOculto` en lugar de `estadoInterno`.
9. El `tipo` de cada control debe ser una de estas cadenas exactas: `"text"`, `"number"`, `"slider"`, `"select"`, `"checkbox"`, `"color"`, `"button"`.
10. Los `options` del select pueden ser strings simples (`["A", "B"]`) u objetos (`[{value: "a", label: "Opción A"}]`).
