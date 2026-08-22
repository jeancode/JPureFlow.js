/**
 * ═══════════════════════════════════════════════════════════════
 *  JPureFlow.js v2.0 — High Performance Visual Node Engine
 *  Zero-dependency, lightweight, reactive graph workflow library.
 *  https://github.com/jeancode
 * ═══════════════════════════════════════════════════════════════
 */
    (() => {
      'use strict';

      const state = {
        nodes: [],
        edges: [],
        selected: null,
        view: { x: 0, y: 0, k: 1 },
        strictTypes: true,
        hitArea: {
          width: 36,
          color: 'rgba(255, 255, 255, 0.01)',
          hoverColor: 'rgba(255, 255, 255, 0.18)',
          opacity: 1
        },
        listeners: {},
        history: [],
        historyIndex: -1,
        isRestoring: false
      };

      function uuidv4() {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
          const r = Math.random() * 16 | 0;
          const v = c === 'x' ? r : (r & 0x3 | 0x8);
          return v.toString(16);
        });
      }
      
      // Simple hash for checksum
      function hashCode(str) {
        let hash = 0;
        for (let i = 0, len = str.length; i < len; i++) {
            let chr = str.charCodeAt(i);
            hash = (hash << 5) - hash + chr;
            hash |= 0; // Convert to 32bit integer
        }
        return hash;
      }

      function saveHistory(actionName) {
        if (state.isRestoring) return;
        const snapshot = window.graph.export(false); // export sin history
        if (state.historyIndex < state.history.length - 1) {
           state.history = state.history.slice(0, state.historyIndex + 1);
        }
        state.history.push({ action: actionName || 'Action', snapshot });
        if (state.history.length > 50) state.history.shift();
        else state.historyIndex++;
      }


      function showEventToast(event, data) {
        const container = $('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = 'event-toast';

        let detailStr = '';
        if (event === 'connected') {
          detailStr = `${data.from}:${data.fromPort} ➔ ${data.to}:${data.toPort}`;
          toast.style.borderLeftColor = '#60A5FA';
        } else if (event === 'disconnected') {
          detailStr = `línea ${data.id || (data.from + '➔' + data.to)}`;
          toast.style.borderLeftColor = '#F87171';
        } else if (event === 'nodeCreated') {
          detailStr = `nodo: ${data.nombre} (ID: ${data.id})`;
          toast.style.borderLeftColor = '#34D399';
        } else if (event === 'nodeDeleted') {
          detailStr = `nodo ID: ${data.id}`;
          toast.style.borderLeftColor = '#EF4444';
        } else if (event === 'nodeClick') {
          const areaLabel = data.isHeader ? 'Cabecera 🎩' : 'Cuerpo 📦';
          detailStr = `Clic Izquierdo en ${areaLabel} de ${data.node.nombre} (ID: ${data.node.id})`;
          toast.style.borderLeftColor = '#818CF8';
        } else if (event === 'nodeRightClick') {
          const areaLabel = data.isHeader ? 'Cabecera 🎩' : 'Cuerpo 📦';
          detailStr = `Clic Derecho en ${areaLabel} de ${data.node.nombre} (ID: ${data.node.id})`;
          toast.style.borderLeftColor = '#F59E0B';
        } else if (event === 'nodeDblClick') {
          const areaLabel = data.isHeader ? 'Cabecera 🎩' : 'Cuerpo 📦';
          detailStr = `Doble Clic en ${areaLabel} de ${data.node.nombre} (ID: ${data.node.id})`;
          toast.style.borderLeftColor = '#EC4899';
        } else if (event === 'nodeTouchStart' || event === 'nodeTouchEnd') {
          const areaLabel = data.isHeader ? 'Cabecera 🎩' : 'Cuerpo 📦';
          detailStr = `Touch en ${areaLabel} de ${data.node.nombre} (ID: ${data.node.id})`;
          toast.style.borderLeftColor = '#10B981';
        } else {
          detailStr = typeof data === 'object' ? JSON.stringify(data).slice(0, 32) : String(data);
        }

        toast.textContent = `📡 Evento [${event}]: ${detailStr}`;
        container.appendChild(toast);

        setTimeout(() => {
          toast.style.opacity = '0';
          toast.style.transition = 'opacity 0.3s ease';
          setTimeout(() => toast.remove(), 300);
        }, 3200);
      }

      function emitEvent(event, data) {
        showEventToast(event, data);
        if (!state.listeners[event]) return;
        state.listeners[event].forEach(fn => {
          try { fn(data); } catch (err) { console.error(`[Event Error - ${event}]:`, err); }
        });
      }

      const $ = id => document.getElementById(id);
      const app = $('app');
      const viewport = $('viewport');
      const svgEdges = $('svg-edges');
      const svgTemp = $('edge-temp');
      const canvas = $('canvas');
      const nodesWrap = $('nodes');
      const ctx = canvas.getContext('2d');
      const NS = 'http://www.w3.org/2000/svg';

      const NODE_TYPES = {
        entrada: { label: 'entrada', color: '#4C8DFF' },
        proceso: { label: 'proceso', color: '#C4622D' },
        salida: { label: 'salida', color: '#3FB27F' }
      };

      // ---------- lienzo / grid ----------
      function resizeCanvas() {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = innerWidth * dpr;
        canvas.height = innerHeight * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawGrid();
      }

      function drawGrid() {
        const { x, y, k } = state.view;
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        const step = 28 * k;
        if (step < 8) return;
        const offX = ((x % step) + step) % step;
        const offY = ((y % step) + step) % step;
        ctx.fillStyle = 'rgba(154,148,136,0.30)';
        ctx.beginPath();
        for (let px = offX; px < innerWidth; px += step)
          for (let py = offY; py < innerHeight; py += step) {
            ctx.moveTo(px + .6, py);
            ctx.arc(px, py, k < .6 ? .8 : 1.3, 0, Math.PI * 2);
          }
        ctx.fill();
      }

      function applyView() {
        viewport.style.transform = 'translate(' + state.view.x + 'px, ' + state.view.y + 'px) scale(' + state.view.k + ')';
        drawGrid();
      }

      function toLocal(clientX, clientY) {
        const r = app.getBoundingClientRect();
        return {
          x: (clientX - r.left - state.view.x) / state.view.k,
          y: (clientY - r.top - state.view.y) / state.view.k
        };
      }

      // ---------- nodos y API ----------
      function createNode(config, posX, posY) {
        let opts = {};
        if (typeof config === 'string') {
          const typeDef = NODE_TYPES[config] || NODE_TYPES.proceso;
          opts = {
            nombre: typeDef.label + ' #' + state.nextId,
            tipo: config,
            posicion: { x: posX || 100, y: posY || 100 },
            entradas: [{ id: 'in_1', label: 'Entrada', tipo: 'any' }],
            salidas: [{ id: 'out_1', label: 'Salida', tipo: 'any', disponible: true }]
          };
        } else {
          opts = Object.assign({
            nombre: 'Nodo #' + state.nextId,
            tipo: 'proceso',
            posicion: { x: 100, y: 100 },
            entradas: [{ id: 'in_1', label: 'Entrada', tipo: 'any' }],
            salidas: [{ id: 'out_1', label: 'Salida', tipo: 'any', disponible: true }]
          }, config);
          if (config.posicion) {
            opts.posicion = { x: config.posicion.x, y: config.posicion.y };
          }
          if (typeof posX === 'number' && typeof posY === 'number') {
            opts.posicion = { x: posX, y: posY };
          }
        }

        const def = NODE_TYPES[opts.tipo] || NODE_TYPES.proceso;
        const nodeId = String(opts.id || uuidv4());
        const styles = opts.style_node || opts.styleNode || {};
        const headerOpts = opts.header || opts.headerStyle || styles.header || {};

        const el = document.createElement('div');
        el.className = 'node';
        if (opts.glassShine || opts.glassReflection || opts.reflejoVidrio) {
          el.classList.add('glass-shine');
        }
        const isMagnetic = opts.magnetic !== undefined ? !!opts.magnetic : (opts.magnetico !== undefined ? !!opts.magnetico : true);
        if (isMagnetic) {
          el.classList.add('magnetic');
        }
        el.style.left = opts.posicion.x + 'px';
        el.style.top = opts.posicion.y + 'px';
        el.dataset.id = nodeId;

        // Capa interna para el reflejo de cristal (sin recortar los pines exteriores)
        const glassOverlay = document.createElement('div');
        glassOverlay.className = 'node-glass-overlay';
        el.appendChild(glassOverlay);

        // Estilos personalizados mediante style_node
        if (styles.width) el.style.width = typeof styles.width === 'number' ? styles.width + 'px' : styles.width;
        if (styles.minWidth) el.style.minWidth = typeof styles.minWidth === 'number' ? styles.minWidth + 'px' : styles.minWidth;
        if (styles.background) el.style.background = styles.background;
        if (styles.border) el.style.border = styles.border;
        if (styles.borderRadius || styles.radius) {
          const r = styles.borderRadius || styles.radius;
          el.style.borderRadius = typeof r === 'number' ? r + 'px' : r;
        }
        if (styles.boxShadow || styles.shadow) el.style.boxShadow = styles.boxShadow || styles.shadow;

        // Glassmorphism Backdrop Blur
        const blurVal = styles.backdropBlur !== undefined ? styles.backdropBlur : (styles.blur !== undefined ? styles.blur : opts.backdropBlur);
        if (blurVal !== undefined) {
          if (blurVal === false || blurVal === 'none') {
            el.style.backdropFilter = 'none';
            el.style.webkitBackdropFilter = 'none';
          } else {
            const b = typeof blurVal === 'number' ? `blur(${blurVal}px)` : (String(blurVal).includes('blur') ? blurVal : `blur(${blurVal})`);
            el.style.backdropFilter = b;
            el.style.webkitBackdropFilter = b;
          }
        }

        // Header
        const header = document.createElement('div');
        header.className = 'node-header';
        
        const headerBg = headerOpts.background || headerOpts.bg || styles.headerBackground;
        if (headerBg) header.style.background = headerBg;

        const headerBorder = headerOpts.borderBottom || headerOpts.border || styles.headerBorder;
        if (headerBorder) header.style.borderBottom = headerBorder;

        const dotColor = headerOpts.dotColor || headerOpts.color || styles.color || opts.color || def.color;
        const dot = document.createElement('span');
        dot.style.cssText = 'width:8px;height:8px;border-radius:50%;background:' + dotColor + ';flex:none;';
        header.appendChild(dot);

        // Icon (si está definido)
        let iconSpan = null;
        if (opts.icon) {
          iconSpan = document.createElement('span');
          iconSpan.className = 'node-icon';
          iconSpan.textContent = opts.icon;
          header.appendChild(iconSpan);
        }

        const showTooltip = opts.tooltip !== false && opts.tooltips !== false;

        const title = document.createElement('span');
        title.className = 'node-title';
        title.textContent = opts.nombre;
        if (showTooltip) title.title = opts.nombre;
        const titleColor = headerOpts.textColor || headerOpts.colorText || styles.textColor;
        if (titleColor) title.style.color = titleColor;
        header.appendChild(title);

        const badge = document.createElement('span');
        badge.className = 'node-id-badge';
        badge.textContent = '#' + nodeId;
        badge.title = 'ID del nodo: ' + nodeId;
        header.appendChild(badge);

        // Controles de cabecera: Minimize / Close
        const controls = document.createElement('div');
        controls.className = 'controls';

        const canMinimize = opts.minimize !== false && opts.minimizable !== false;
        const canClose = opts.close !== false && opts.closable !== false;
        let btnMin = null;

        if (canMinimize) {
          btnMin = document.createElement('button');
          btnMin.className = 'node-btn btn-min';
          btnMin.title = 'Minimizar / Expandir';
          btnMin.innerHTML = opts.minimized ? '&#9633;' : '&#8212;';
          btnMin.addEventListener('pointerdown', e => e.stopPropagation());
          btnMin.addEventListener('click', e => {
            e.stopPropagation();
            const isMin = el.classList.toggle('minimized');
            btnMin.innerHTML = isMin ? '&#9633;' : '&#8212;';
            renderEdges();
          });
          controls.appendChild(btnMin);
        }

        if (canClose) {
          const btnClose = document.createElement('button');
          btnClose.className = 'node-btn btn-close';
          btnClose.title = 'Cerrar nodo';
          btnClose.innerHTML = '&#10005;';
          btnClose.addEventListener('pointerdown', e => e.stopPropagation());
          btnClose.addEventListener('click', e => {
            e.stopPropagation();
            deleteNode(nodeId);
          });
          controls.appendChild(btnClose);
        }

        if (controls.children.length > 0) {
          header.appendChild(controls);
        }

        // Body & Ports
        const body = document.createElement('div');
        body.className = 'node-body';
        if (styles.padding) body.style.padding = typeof styles.padding === 'number' ? styles.padding + 'px' : styles.padding;

        const portsWrap = document.createElement('div');
        portsWrap.className = 'node-ports';

        const inputsCol = document.createElement('div');
        inputsCol.className = 'ports-col inputs-col';

        const outputsCol = document.createElement('div');
        outputsCol.className = 'ports-col outputs-col';

        const handlesMap = {};

        const setupPinStyle = (handle, pinColor) => {
          if (!pinColor || handle.classList.contains('disabled')) return;
          handle.style.borderColor = pinColor;
          handle.addEventListener('mouseenter', () => {
            if (!handle.classList.contains('disabled')) handle.style.background = pinColor;
          });
          handle.addEventListener('mouseleave', () => {
            if (!handle.classList.contains('active') && !handle.classList.contains('disabled')) {
              handle.style.background = 'var(--color-surface)';
            }
          });
        };

        // Render Entradas
        (opts.entradas || []).forEach(inPort => {
          const row = document.createElement('div');
          row.className = 'port-row input-port';

          const handle = document.createElement('div');
          handle.className = 'handle target';
          handle.dataset.portId = inPort.id;
          handle.dataset.kind = 'target';
          handle.dataset.nodeId = nodeId;
          handle.title = `Entrada: ${inPort.label} (${inPort.tipo || 'any'})`;

          const pinColor = inPort.color || styles.pinColor;
          setupPinStyle(handle, pinColor);

          const label = document.createElement('span');
          label.className = 'port-label';
          label.textContent = inPort.label;
          if (showTooltip) label.title = inPort.label;

          const typeBadge = document.createElement('span');
          typeBadge.className = 'port-type';
          typeBadge.textContent = inPort.tipo || 'any';

          row.append(handle, label, typeBadge);
          inputsCol.appendChild(row);
          handlesMap[inPort.id] = handle;
        });

        // Render Salidas
        (opts.salidas || []).forEach(outPort => {
          const row = document.createElement('div');
          const isAvailable = outPort.disponible !== false;
          row.className = 'port-row output-port' + (isAvailable ? '' : ' disabled');

          const typeBadge = document.createElement('span');
          typeBadge.className = 'port-type';
          typeBadge.textContent = outPort.tipo || 'any';

          const label = document.createElement('span');
          label.className = 'port-label';
          label.textContent = outPort.label;
          if (showTooltip) label.title = outPort.label;

          const handle = document.createElement('div');
          handle.className = 'handle source' + (isAvailable ? '' : ' disabled');
          handle.dataset.portId = outPort.id;
          handle.dataset.kind = 'source';
          handle.dataset.nodeId = nodeId;
          handle.title = isAvailable ? `Salida: ${outPort.label} (${outPort.tipo || 'any'})` : `Salida no disponible`;

          const pinColor = outPort.color || styles.pinColor;
          setupPinStyle(handle, pinColor);

          row.append(typeBadge, label, handle);
          outputsCol.appendChild(row);
          handlesMap[outPort.id] = handle;
        });

        portsWrap.append(inputsCol, outputsCol);
        body.appendChild(portsWrap);
        
        // INIT STATES
        opts.estadoInterno = opts.estadoInterno || {};
        opts.estadoOculto = opts.estadoOculto || {};
        
        // CONTROLES UI PERSONALIZADOS
        if (opts.controles && opts.controles.length > 0) {
           const controlsWrap = document.createElement('div');
           controlsWrap.className = 'node-controls';
           controlsWrap.addEventListener('pointerdown', e => e.stopPropagation());
           controlsWrap.addEventListener('mousedown', e => e.stopPropagation());
           controlsWrap.addEventListener('dblclick', e => e.stopPropagation());
           controlsWrap.style.padding = '8px';
           controlsWrap.style.borderTop = '1px solid rgba(255,255,255,0.05)';
           
           opts.controles.forEach(ctrl => {
              const ctrlId = ctrl.id || uuidv4();
              // Init state si no existe
              if(opts.estadoInterno[ctrlId] === undefined) {
                 opts.estadoInterno[ctrlId] = ctrl.defaultValue !== undefined ? ctrl.defaultValue : '';
              }
              
              const row = document.createElement('div');
              row.style.marginBottom = '6px';
              
              if(ctrl.label) {
                 const lbl = document.createElement('label');
                 lbl.textContent = ctrl.label;
                 lbl.style.display = 'block';
                 lbl.style.fontSize = '10px';
                 lbl.style.color = '#9A9488';
                 lbl.style.marginBottom = '2px';
                 row.appendChild(lbl);
              }
              
              let inputEl = null;
              if ((ctrl.type || ctrl.tipo) === 'slider' || (ctrl.type || ctrl.tipo) === 'trackbar') {
                 inputEl = document.createElement('input');
                 inputEl.type = 'range';
                 inputEl.className = 'node-ctrl-range';
                 inputEl.min = ctrl.min || 0;
                 inputEl.max = ctrl.max || 100;
                 inputEl.step = ctrl.step || 1;
              } else if ((ctrl.type || ctrl.tipo) === 'select') {
                 inputEl = document.createElement('div');
                 inputEl.className = 'node-custom-select';
                 inputEl.isCustomSelect = true; // Flag for later logic
                 
                 const defaultVal = opts.estadoInterno[ctrlId] !== undefined ? opts.estadoInterno[ctrlId] : ((ctrl.options && ctrl.options.length) ? (typeof ctrl.options[0] === 'object' ? ctrl.options[0].value : ctrl.options[0]) : '');
                 opts.estadoInterno[ctrlId] = defaultVal;
                 
                 const display = document.createElement('div');
                 display.className = 'node-custom-select-display';
                 
                 const findLabel = (val) => {
                    const found = (ctrl.options || []).find(o => (typeof o === 'object' ? o.value : o) === val);
                    return found ? (typeof found === 'object' ? found.label : found) : val;
                 };
                 display.textContent = findLabel(defaultVal);
                 
                 const dropdown = document.createElement('div');
                 dropdown.className = 'node-custom-select-dropdown';
                 dropdown.addEventListener('pointerdown', e => e.stopPropagation());
                 
                 (ctrl.options || []).forEach(o => {
                    const val = typeof o === 'object' ? o.value : o;
                    const lbl = typeof o === 'object' ? o.label : o;
                    const optDiv = document.createElement('div');
                    optDiv.className = 'node-custom-select-option';
                    optDiv.textContent = lbl;
                    optDiv.onclick = (e) => {
                       e.stopPropagation();
                       display.textContent = lbl;
                       dropdown.classList.remove('open');
                       display.classList.remove('open');
                       
                       if(opts.estadoInterno[ctrlId] !== val) {
                           opts.estadoInterno[ctrlId] = val;
                           console.log(`🎚️ [Input Cambio] Nodo: ${nodeId} | Control: ${ctrlId} | Nuevo Valor:`, val);
                           window.graph.setNodeState(nodeId, ctrlId, val, 'interno');
                           saveHistory('Cambio select: ' + ctrlId);
                       }
                    };
                    dropdown.appendChild(optDiv);
                 });
                 
                 display.onclick = (e) => {
                    e.stopPropagation();
                    const isOpen = dropdown.classList.contains('open');
                    document.querySelectorAll('.node-custom-select-dropdown.open').forEach(el => el.classList.remove('open'));
                    document.querySelectorAll('.node-custom-select-display.open').forEach(el => el.classList.remove('open'));
                    if (!isOpen) {
                       dropdown.classList.add('open');
                       display.classList.add('open');
                    }
                 };
                 
                 document.addEventListener('click', () => {
                    dropdown.classList.remove('open');
                    display.classList.remove('open');
                 });
                 
                 inputEl.appendChild(display);
                 inputEl.appendChild(dropdown);
              } else if ((ctrl.type || ctrl.tipo) === 'button') {
                 inputEl = document.createElement('button');
                 inputEl.textContent = ctrl.text || 'Botón';
                 inputEl.className = 'node-ctrl-btn';
                 if(ctrl.color) inputEl.style.background = ctrl.color;
                 inputEl.onclick = (e) => {
                     console.log(`🔘 [Botón Clic] Nodo: ${nodeId} | Control: ${ctrlId} | Acción: ${ctrl.text || ctrl.label || 'Click'}`);
                     // Evaluate if there is an onclick handler configured
                     if(window.graph && window.graph.onControlClick) {
                         window.graph.onControlClick(nodeId, ctrlId, opts.estadoInterno);
                     }
                     saveHistory('Click Botón: ' + (ctrl.label||ctrl.text));
                 };
              } else if ((ctrl.type || ctrl.tipo) === 'checkbox') {
                 inputEl = document.createElement('input');
                 inputEl.type = 'checkbox';
                 inputEl.className = 'node-ctrl-checkbox';
                 if (opts.estadoInterno[ctrlId]) inputEl.checked = true;
              } else {
                 inputEl = document.createElement('input');
                 inputEl.type = (ctrl.type || ctrl.tipo) || 'text';
                 if (inputEl.type === 'color') { inputEl.className = 'node-ctrl-color'; } else { inputEl.className = 'node-ctrl-input'; }
              }
              
              if (inputEl && (ctrl.type || ctrl.tipo) !== 'button' && !inputEl.isCustomSelect) {
                 inputEl.value = opts.estadoInterno[ctrlId];
                 inputEl.addEventListener('change', (e) => {
                    const val = (ctrl.type || ctrl.tipo) === 'checkbox' ? e.target.checked : e.target.value;
                    console.log(`🎚️ [Input Cambio] Nodo: ${nodeId} | Control: ${ctrlId} | Nuevo Valor:`, val);
                    window.graph.setNodeState(nodeId, ctrlId, val, 'interno');
                    saveHistory('Cambio control: ' + ctrlId);
                 });
                 row.appendChild(inputEl);
              } else if (inputEl) {
                 row.appendChild(inputEl);
              }
              controlsWrap.appendChild(row);
           });
           body.appendChild(controlsWrap);
        }
        
        // HTML PERSONALIZADO
        if (opts.htmlPersonalizado) {
           const customWrap = document.createElement('div');
           customWrap.className = 'node-custom-html';
           customWrap.innerHTML = opts.htmlPersonalizado;
           customWrap.addEventListener('pointerdown', e => e.stopPropagation());
           customWrap.addEventListener('mousedown', e => e.stopPropagation());
           customWrap.addEventListener('dblclick', e => e.stopPropagation());
           body.appendChild(customWrap);
        }

        el.append(header, body);

        if (opts.minimized) {
          el.classList.add('minimized');
        }

        nodesWrap.appendChild(el);

        const node = {
          id: nodeId,
          nombre: opts.nombre,
          tipo: opts.tipo,
          icon: opts.icon,
          animated: opts.animated,
          magnetic: isMagnetic,
          close: canClose,
          minimize: canMinimize,
          x: opts.posicion.x,
          y: opts.posicion.y,
          entradas: opts.entradas,
          salidas: opts.salidas,
          style_node: styles,
          controles: opts.controles || [],
          htmlPersonalizado: opts.htmlPersonalizado || '',
          estadoInterno: opts.estadoInterno,
          estadoOculto: opts.estadoOculto,
          handles: handlesMap,
          el,
          headerEl: header,
          dotEl: dot,
          titleEl: title,
          iconEl: iconSpan,
          btnMinEl: btnMin,
          bodyEl: body,
          update: (updates) => updateNode(nodeId, updates)
        };

        state.nodes.push(node);
        bindNodeDrag(node);
        bindNodeHandles(node);
        emitEvent('nodeCreated', node);
        emitEvent('nodeAdded', node);
        return node;
      }

      // Actualización en tiempo real de nodos existentes
      function updateNode(nodeId, updates) {
        if (!updates) return null;
        const idStr = String(nodeId);
        const node = state.nodes.find(n => String(n.id) === idStr);
        if (!node) return null;

        if (updates.nombre !== undefined) {
          node.nombre = updates.nombre;
          if (node.titleEl) node.titleEl.textContent = updates.nombre;
        }

        if (updates.icon !== undefined) {
          node.icon = updates.icon;
          if (node.iconEl) {
            node.iconEl.textContent = updates.icon;
          } else if (updates.icon && node.headerEl && node.titleEl) {
            const iconSpan = document.createElement('span');
            iconSpan.className = 'node-icon';
            iconSpan.textContent = updates.icon;
            node.headerEl.insertBefore(iconSpan, node.titleEl);
            node.iconEl = iconSpan;
          }
        }

        if (updates.posicion) {
          if (typeof updates.posicion.x === 'number') node.x = updates.posicion.x;
          if (typeof updates.posicion.y === 'number') node.y = updates.posicion.y;
          node.el.style.left = node.x + 'px';
          node.el.style.top = node.y + 'px';
        }

        if (updates.header || updates.headerStyle) {
          const hOpts = Object.assign({}, node.header || {}, updates.header || updates.headerStyle || {});
          node.header = hOpts;

          if (hOpts.background || hOpts.bg) {
            if (node.headerEl) node.headerEl.style.background = hOpts.background || hOpts.bg;
          }
          if (hOpts.borderBottom || hOpts.border) {
            if (node.headerEl) node.headerEl.style.borderBottom = hOpts.borderBottom || hOpts.border;
          }
          if (hOpts.dotColor || hOpts.color) {
            if (node.dotEl) node.dotEl.style.background = hOpts.dotColor || hOpts.color;
          }
          if (hOpts.textColor || hOpts.colorText) {
            if (node.titleEl) node.titleEl.style.color = hOpts.textColor || hOpts.colorText;
          }
        }

        if (updates.style_node || updates.styleNode) {
          const styles = Object.assign({}, node.style_node || {}, updates.style_node || updates.styleNode || {});
          node.style_node = styles;

          if (styles.width !== undefined) node.el.style.width = typeof styles.width === 'number' ? styles.width + 'px' : styles.width;
          if (styles.minWidth !== undefined) node.el.style.minWidth = typeof styles.minWidth === 'number' ? styles.minWidth + 'px' : styles.minWidth;
          if (styles.background !== undefined) node.el.style.background = styles.background;
          if (styles.border !== undefined) node.el.style.border = styles.border;
          if (styles.borderRadius !== undefined || styles.radius !== undefined) {
            const r = styles.borderRadius !== undefined ? styles.borderRadius : styles.radius;
            node.el.style.borderRadius = typeof r === 'number' ? r + 'px' : r;
          }
          if (styles.boxShadow !== undefined || styles.shadow !== undefined) {
            node.el.style.boxShadow = styles.boxShadow || styles.shadow;
          }
          if (styles.color && node.dotEl) node.dotEl.style.background = styles.color;
          if (styles.textColor && node.titleEl) node.titleEl.style.color = styles.textColor;
          if (styles.headerBackground && node.headerEl) node.headerEl.style.background = styles.headerBackground;
          if (styles.headerBorder && node.headerEl) node.headerEl.style.borderBottom = styles.headerBorder;
          if (styles.padding && node.bodyEl) node.bodyEl.style.padding = typeof styles.padding === 'number' ? styles.padding + 'px' : styles.padding;

          const blurVal = styles.backdropBlur !== undefined ? styles.backdropBlur : styles.blur;
          if (blurVal !== undefined) {
            if (blurVal === false || blurVal === 'none') {
              node.el.style.backdropFilter = 'none';
              node.el.style.webkitBackdropFilter = 'none';
            } else {
              const b = typeof blurVal === 'number' ? `blur(${blurVal}px)` : (String(blurVal).includes('blur') ? blurVal : `blur(${blurVal})`);
              node.el.style.backdropFilter = b;
              node.el.style.webkitBackdropFilter = b;
            }
          }
        }

        if (updates.backdropBlur !== undefined) {
          const blurVal = updates.backdropBlur;
          if (blurVal === false || blurVal === 'none') {
            node.el.style.backdropFilter = 'none';
            node.el.style.webkitBackdropFilter = 'none';
          } else {
            const b = typeof blurVal === 'number' ? `blur(${blurVal}px)` : (String(blurVal).includes('blur') ? blurVal : `blur(${blurVal})`);
            node.el.style.backdropFilter = b;
            node.el.style.webkitBackdropFilter = b;
          }
        }

        if (updates.animated !== undefined) {
          node.animated = updates.animated;
        }

        if (updates.minimized !== undefined) {
          node.el.classList.toggle('minimized', !!updates.minimized);
          if (node.btnMinEl) node.btnMinEl.innerHTML = updates.minimized ? '&#9633;' : '&#8212;';
        }

        if (updates.tooltip !== undefined) {
          node.tooltip = updates.tooltip;
          const show = updates.tooltip !== false;
          if (node.titleEl) {
            if (show) node.titleEl.title = node.nombre;
            else node.titleEl.removeAttribute('title');
          }
          if (node.el) {
            node.el.querySelectorAll('.port-label').forEach(lbl => {
              if (show) lbl.title = lbl.textContent;
              else lbl.removeAttribute('title');
            });
          }
        }

        if (updates.glassShine !== undefined || updates.glassReflection !== undefined || updates.reflejoVidrio !== undefined) {
          const val = updates.glassShine !== undefined ? updates.glassShine : (updates.glassReflection !== undefined ? updates.glassReflection : updates.reflejoVidrio);
          node.glassShine = !!val;
          node.el.classList.toggle('glass-shine', !!val);
        }

        if (updates.magnetic !== undefined || updates.magnetico !== undefined) {
          const m = updates.magnetic !== undefined ? updates.magnetic : updates.magnetico;
          node.magnetic = !!m;
          node.el.classList.toggle('magnetic', !!m);
        }

        if (updates.portColors) {
          Object.entries(updates.portColors).forEach(([portId, color]) => {
            const h = node.handles[portId];
            if (h) h.style.borderColor = color;
          });
        }

        renderEdges();
        emitEvent('nodeUpdated', { id: nodeId, updates, node });
        return node;
      }

      function applyMagneticRepulsion(activeNode) {
        if (!activeNode) return;

        const maxPasses = 4; // 👈 4 pasadas de física repulsora en cadena (Efecto Dominó)

        for (let pass = 0; pass < maxPasses; pass++) {
          let movedAny = false;

          state.nodes.forEach(source => {
            if (source.magnetic === false) return;

            const w1 = source.el.offsetWidth || 240;
            const h1 = source.el.offsetHeight || 110;
            const c1x = source.x + w1 / 2;
            const c1y = source.y + h1 / 2;

            state.nodes.forEach(target => {
              if (target === source || target.magnetic === false) return;
              if (target === activeNode) return; // 👈 El nodo sostenido por el usuario no es empujado

              const w2 = target.el.offsetWidth || 240;
              const h2 = target.el.offsetHeight || 110;
              const c2x = target.x + w2 / 2;
              const c2y = target.y + h2 / 2;

              const gapX = 35; // Margen de resguardo libre entre bordes
              const gapY = 22;

              const minCenterX = (w1 + w2) / 2 + gapX;
              const minCenterY = (h1 + h2) / 2 + gapY;

              const dx = c2x - c1x;
              const dy = c2y - c1y;

              const nx = dx / minCenterX;
              const ny = dy / minCenterY;
              const normDist = Math.hypot(nx, ny);

              if (normDist < 1) {
                const overlap = (1 - normDist);
                const pushAmount = overlap * 18;
                const safeDist = normDist || 0.1;

                const pushX = (nx / safeDist) * pushAmount * (minCenterX / 180);
                const pushY = (ny / safeDist) * pushAmount * (minCenterY / 180);

                target.x += pushX;
                target.y += pushY;
                target.el.style.left = target.x + 'px';
                target.el.style.top = target.y + 'px';
                movedAny = true;
              }
            });
          });

          if (!movedAny) break;
        }
      }

      function bindNodeDrag(node) {
        node.el.addEventListener('pointerdown', e => {
          const isHeader = !!e.target.closest('.node-header');
          const targetArea = isHeader ? 'header' : 'body';
          const eventPayload = { node, targetArea, isHeader, isBody: !isHeader, event: e, x: e.clientX, y: e.clientY };

          if (e.button === 0) {
            emitEvent('nodeClick', Object.assign({ button: 'left' }, eventPayload));
          } else if (e.button === 2) {
            emitEvent('nodeRightClick', Object.assign({ button: 'right' }, eventPayload));
          }

          if (e.button !== 0) return;
          e.stopPropagation();
          selectNode(node);
          node.el.classList.add('dragging');
          const startX = e.clientX, startY = e.clientY;
          const ox = node.x, oy = node.y;
          const move = ev => {
            node.x = ox + (ev.clientX - startX) / state.view.k;
            node.y = oy + (ev.clientY - startY) / state.view.k;
            node.el.style.left = node.x + 'px';
            node.el.style.top = node.y + 'px';

            // Activar repulsión magnética
            applyMagneticRepulsion(node);

            renderEdges();
          };
          const up = () => {
            node.el.classList.remove('dragging');
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
        });

        // Menú Contextual / Clic Derecho sobre el Nodo
        node.el.addEventListener('contextmenu', e => {
          e.preventDefault();
        });

        // Doble Clic sobre el Nodo
        node.el.addEventListener('dblclick', e => {
          e.stopPropagation();
          const isHeader = !!e.target.closest('.node-header');
          const targetArea = isHeader ? 'header' : 'body';
          emitEvent('nodeDblClick', { node, targetArea, isHeader, isBody: !isHeader, event: e, x: e.clientX, y: e.clientY });
        });

        // Eventos Táctiles (Touch Events) para Dispositivos Móviles
        node.el.addEventListener('touchstart', e => {
          const isHeader = !!e.target.closest('.node-header');
          const targetArea = isHeader ? 'header' : 'body';
          emitEvent('nodeTouchStart', { node, targetArea, isHeader, isBody: !isHeader, event: e, touches: e.touches });
        }, { passive: true });

        node.el.addEventListener('touchend', e => {
          const isHeader = !!e.target.closest('.node-header');
          const targetArea = isHeader ? 'header' : 'body';
          emitEvent('nodeTouchEnd', { node, targetArea, isHeader, isBody: !isHeader, event: e, touches: e.changedTouches });
        }, { passive: true });
      }

      function selectNode(node) {
        state.nodes.forEach(n => n.el.classList.toggle('selected', n === node));
        state.selected = node;
      }

      function isTypeCompatible(fromType, toType) {
        if (!state.strictTypes) return true;
        const t1 = String(fromType || 'any').toLowerCase().trim();
        const t2 = String(toType || 'any').toLowerCase().trim();
        if (t1 === 'any' || t2 === 'any') return true;
        return t1 === t2;
      }

      // ---------- conexiones ----------
      function bindNodeHandles(node) {
        Object.values(node.handles).forEach(handle => {
          if (handle.classList.contains('disabled')) return;
          handle.addEventListener('pointerdown', e => {
            e.stopPropagation();
            const portId = handle.dataset.portId;
            const kind = handle.dataset.kind;
            startConnection(e, node, portId, kind);
          });
        });
      }

      function startConnection(e, node, portId, kind) {
        const handleEl = node.handles[portId];
        if (!handleEl || handleEl.classList.contains('disabled')) return;

        const r = handleEl.getBoundingClientRect();
        const origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        let hovered = null, hoverNode = null;

        const temp = document.createElementNS(NS, 'path');
        svgTemp.appendChild(temp);

        function paint(sx, sy) {
          const p = toLocal(sx, sy);
          const o = toLocal(origin.x, origin.y);
          temp.setAttribute('d', edgePath(o.x, o.y, p.x, p.y));
        }

        function move(ev) {
          if (hovered) {
            hovered.classList.remove('active');
            hovered.classList.remove('invalid');
            hovered = null;
          }
          if (hoverNode) { hoverNode.classList.remove('connect-target'); hoverNode = null; }
          const targetEl = document.elementFromPoint(ev.clientX, ev.clientY);
          const h = targetEl && targetEl.closest('.handle');

          if (h && !h.classList.contains('disabled')) {
            const targetNodeId = h.dataset.nodeId;
            const targetPortId = h.dataset.portId;
            const targetKind = h.dataset.kind;

            if (targetNodeId !== String(node.id) && kind !== targetKind) {
              const targetNode = state.nodes.find(n => String(n.id) === targetNodeId);
              const sourcePortDef = (kind === 'source' ? (node.salidas || []) : (node.entradas || [])).find(p => p.id === portId);
              const targetPortDef = (kind === 'source' ? (targetNode.entradas || []) : (targetNode.salidas || [])).find(p => p.id === targetPortId);

              const sourceType = sourcePortDef ? sourcePortDef.tipo : 'any';
              const targetType = targetPortDef ? targetPortDef.tipo : 'any';

              const compatible = kind === 'source' ? isTypeCompatible(sourceType, targetType) : isTypeCompatible(targetType, sourceType);

              hovered = h;
              if (compatible) {
                h.classList.add('active');
              } else {
                h.classList.add('invalid');
              }
            }
          }
          const nEl = targetEl && targetEl.closest('.node');
          if (nEl && nEl !== node.el) { hoverNode = nEl; nEl.classList.add('connect-target'); }
          paint(ev.clientX, ev.clientY);
        }

        function finish() {
          if (hovered) {
            hovered.classList.remove('active');
            hovered.classList.remove('invalid');
          }
          if (hoverNode) hoverNode.classList.remove('connect-target');
          temp.remove();
          renderEdges();
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', finish);
        }

        function up(ev) {
          const targetEl = document.elementFromPoint(ev.clientX, ev.clientY);
          const h = targetEl && targetEl.closest('.handle');

          if (h && !h.classList.contains('disabled')) {
            const otherNodeId = h.dataset.nodeId;
            const otherPortId = h.dataset.portId;
            const otherKind = h.dataset.kind;

            if (otherNodeId !== String(node.id) && kind !== otherKind) {
              const otherNode = state.nodes.find(n => String(n.id) === otherNodeId);
              const sourcePortDef = (kind === 'source' ? (node.salidas || []) : (node.entradas || [])).find(p => p.id === portId);
              const targetPortDef = (kind === 'source' ? (otherNode.entradas || []) : (otherNode.salidas || [])).find(p => p.id === otherPortId);

              const sourceType = sourcePortDef ? sourcePortDef.tipo : 'any';
              const targetType = targetPortDef ? targetPortDef.tipo : 'any';

              const compatible = kind === 'source' ? isTypeCompatible(sourceType, targetType) : isTypeCompatible(targetType, sourceType);

              if (!compatible) {
                console.warn(`[Grafo] Conexión rechazada: tipo '${sourceType}' no coincide con '${targetType}'`);
                finish();
                return;
              }

              const fromNode = kind === 'source' ? node.id : otherNodeId;
              const fromPort = kind === 'source' ? portId : otherPortId;
              const toNode = kind === 'source' ? otherNodeId : node.id;
              const toPort = kind === 'source' ? otherPortId : portId;

              const exists = state.edges.some(ed => String(ed.from) === String(fromNode) && ed.fromPort === fromPort && String(ed.to) === String(toNode) && ed.toPort === toPort);
              if (!exists) {
                const newEdge = {
                  id: 'e_' + uuidv4(),
                  from: fromNode,
                  fromPort,
                  to: toNode,
                  toPort
                };
                state.edges.push(newEdge);
                emitEvent('connected', newEdge);
                emitEvent('edgeCreated', newEdge);
          saveHistory('Conectar');
              }
            }
          }
          finish();
        }

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', finish);
        paint(e.clientX, e.clientY);
      }

      function edgePath(x1, y1, x2, y2) {
        const dx = Math.max(Math.abs(x2 - x1) * .5, 40);
        return 'M ' + x1 + ' ' + y1 +
          ' C ' + (x1 + dx) + ' ' + y1 + ', ' + (x2 - dx) + ' ' + y2 + ', ' + x2 + ' ' + y2;
      }

      function deleteNode(nodeId) {
        const idStr = String(nodeId);
        const n = state.nodes.find(node => String(node.id) === idStr);
        if (n) {
          const removedEdges = state.edges.filter(e => String(e.from) === idStr || String(e.to) === idStr);
          state.nodes = state.nodes.filter(node => String(node.id) !== idStr);
          state.edges = state.edges.filter(e => String(e.from) !== idStr && String(e.to) !== idStr);
          n.el.remove();
          if (state.selected && String(state.selected.id) === idStr) state.selected = null;
          renderEdges();

          removedEdges.forEach(ed => {
            emitEvent('disconnected', ed);
            emitEvent('edgeRemoved', ed);
          });

          emitEvent('nodeDeleted', { id: idStr, node: n });
          emitEvent('nodeRemoved', { id: idStr, node: n });
        }
      }

      function getHandlePos(node, portId, defaultKind) {
        let handle = node.handles && node.handles[portId];
        if (handle && handle.offsetHeight > 0) {
          const r = handle.getBoundingClientRect();
          return toLocal(r.left + r.width / 2, r.top + r.height / 2);
        }
        // Fallback si el nodo está minimizado o la manija no está visible
        const r = node.el.getBoundingClientRect();
        const isSource = defaultKind === 'source';
        const x = isSource ? r.right : r.left;
        const y = r.top + 18;
        return toLocal(x, y);
      }

      function renderEdges() {
        svgEdges.innerHTML = '';
        state.edges.forEach(edge => {
          const from = state.nodes.find(n => String(n.id) === String(edge.from));
          const to = state.nodes.find(n => String(n.id) === String(edge.to));
          if (!from || !to) return;

          const p1 = getHandlePos(from, edge.fromPort, 'source');
          const p2 = getHandlePos(to, edge.toPort, 'target');

          const fromPortDef = (from.salidas || []).find(p => p.id === edge.fromPort);
          const edgeColor = edge.color || (fromPortDef && fromPortDef.color) || null;

          // Jerarquía de evaluación para animación de la línea:
          // 1. edge.animated / edge.solid
          // 2. Puerto de salida (fromPortDef.animated)
          // 3. Nodo de origen (from.animated)
          // 4. Default: true
          let isAnimated = true;
          if (typeof edge.animated === 'boolean') {
            isAnimated = edge.animated;
          } else if (edge.solid) {
            isAnimated = false;
          } else if (fromPortDef && typeof fromPortDef.animated === 'boolean') {
            isAnimated = fromPortDef.animated;
          } else if (typeof from.animated === 'boolean') {
            isAnimated = from.animated;
          }

          const d = edgePath(p1.x, p1.y, p2.x, p2.y);

          const g = document.createElementNS(NS, 'g');
          g.setAttribute('class', 'edge');

          // Configuración del campo de acción (hit target area):
          const rawHit = edge.hitArea || edge.hitTarget || state.hitArea || {};
          const hitCfg = typeof rawHit === 'string' ? { mode: rawHit } : Object.assign({}, rawHit);

          const isInvisible = hitCfg.invisible === true || hitCfg.mode === 'invisible' || hitCfg.hidden === true;
          if (isInvisible) {
            hitCfg.color = 'transparent';
            hitCfg.hoverColor = 'transparent';
          }

          const hitWidth = hitCfg.width || hitCfg.size || state.hitArea.width || 36;
          const hitColor = hitCfg.color !== undefined ? hitCfg.color : (state.hitArea.color || 'rgba(255, 255, 255, 0.01)');
          const hitHoverColor = hitCfg.hoverColor !== undefined ? hitCfg.hoverColor : (state.hitArea.hoverColor || 'rgba(255, 255, 255, 0.18)');
          const hitOpacity = typeof hitCfg.opacity === 'number' ? hitCfg.opacity : (state.hitArea.opacity !== undefined ? state.hitArea.opacity : 1);

          const hitPath = document.createElementNS(NS, 'path');
          hitPath.setAttribute('d', d);
          hitPath.setAttribute('class', 'edge-hit');
          hitPath.setAttribute('stroke', hitColor);
          hitPath.setAttribute('stroke-width', hitWidth);
          hitPath.setAttribute('fill', 'none');
          hitPath.style.opacity = hitOpacity;

          hitPath.addEventListener('mouseenter', () => {
            hitPath.style.stroke = hitHoverColor;
          });
          hitPath.addEventListener('mouseleave', () => {
            hitPath.style.stroke = hitColor;
          });

          const linePath = document.createElementNS(NS, 'path');
          linePath.setAttribute('d', d);
          linePath.setAttribute('class', 'edge-line' + (isAnimated ? '' : ' solid'));
          if (edgeColor) {
            linePath.style.stroke = edgeColor;
          }

          g.append(hitPath, linePath);

          const deleteEdge = e => {
            e.stopPropagation();
            const targetEdge = state.edges.find(ed => ed.id === edge.id);
            state.edges = state.edges.filter(ed => ed.id !== edge.id);
            renderEdges();
            if (targetEdge) {
              emitEvent('disconnected', targetEdge);
              emitEvent('edgeRemoved', targetEdge);
            saveHistory('Desconectar');
            }
          };

          g.addEventListener('pointerdown', e => e.stopPropagation());
          g.addEventListener('click', deleteEdge);
          svgEdges.appendChild(g);
        });
      }

      // API pública para interactuar con el grafo
      window.graph = {
        addNode: (config, x, y) => createNode(config, x, y),
        updateNode: (nodeId, updates) => updateNode(nodeId, updates),
        getNode: (nodeId) => state.nodes.find(n => String(n.id) === String(nodeId)) || null,
        setPosition: (nodeId, x, y) => updateNode(nodeId, { posicion: { x, y } }),
        setStyle: (nodeId, styleNode) => updateNode(nodeId, { style_node: styleNode }),
        setTitle: (nodeId, title) => updateNode(nodeId, { nombre: title }),
        setIcon: (nodeId, icon) => updateNode(nodeId, { icon: icon }),
        setStrictTypes: (enable) => {
          state.strictTypes = !!enable;
          const btn = $('btn-toggle-strict');
          if (btn) btn.textContent = state.strictTypes ? '🔒 tipos: estrictos' : '🔓 tipos: libres';
        },
        getStrictTypes: () => state.strictTypes,
        setHitArea: (config) => {
          if (!config) return;
          state.hitArea = Object.assign(state.hitArea || {}, config);
          renderEdges();
        },
        getHitArea: () => Object.assign({}, state.hitArea || {}),
        connect: (fromId, fromPort, toId, toPort, color, options) => {
          const opts = typeof options === 'object' ? options : (typeof options === 'boolean' ? { animated: options } : {});
          
          const checkStrict = opts.strictTypes !== undefined ? opts.strictTypes : state.strictTypes;
          if (checkStrict) {
            const fromNode = state.nodes.find(n => String(n.id) === String(fromId));
            const toNode   = state.nodes.find(n => String(n.id) === String(toId));
            if (fromNode && toNode) {
              const fromPortDef = (fromNode.salidas || []).find(p => p.id === fromPort);
              const toPortDef   = (toNode.entradas || []).find(p => p.id === toPort);
              const fromType = fromPortDef ? fromPortDef.tipo : 'any';
              const toType   = toPortDef ? toPortDef.tipo : 'any';
              if (!isTypeCompatible(fromType, toType)) {
                console.warn(`[Grafo] Conexión cancelada: tipo '${fromType}' no coincide con '${toType}'`);
                return false;
              }
            }
          }

          const newEdge = {
            id: 'e_' + uuidv4(),
            from: fromId,
            fromPort,
            to: toId,
            toPort,
            color,
            animated: opts.animated,
            solid: opts.solid
          };
          state.edges.push(newEdge);
          renderEdges();
          emitEvent('connected', newEdge);
          emitEvent('edgeCreated', newEdge);
          saveHistory('Conectar');
          return true;
        },
        disconnect: (edgeId) => {
          const targetEdge = state.edges.find(ed => String(ed.id) === String(edgeId));
          state.edges = state.edges.filter(ed => String(ed.id) !== String(edgeId));
          renderEdges();
          if (targetEdge) {
            emitEvent('disconnected', targetEdge);
            emitEvent('edgeRemoved', targetEdge);
            saveHistory('Desconectar');
          }
        },
        removeNode: (nodeId) => deleteNode(nodeId),
        clear: () => {
          state.nodes.forEach(n => n.el.remove());
          state.nodes = []; state.edges = []; state.selected = null;
          renderEdges();
          emitEvent('cleared');
          saveHistory('Limpiar Todo');
        },
        getNodes: () => state.nodes,
        getEdges: () => state.edges,
        // ESTADOS
        setNodeState: (nodeId, key, value, type='interno') => {
            const node = window.graph.getNode(nodeId);
            if (!node) return;
            if (type === 'interno') node.estadoInterno[key] = value;
            else node.estadoOculto[key] = value;
        },
        getNodeState: (nodeId, key, type='interno') => {
            const node = window.graph.getNode(nodeId);
            if (!node) return null;
            return type === 'interno' ? node.estadoInterno[key] : node.estadoOculto[key];
        },
        
        // EXPORT & IMPORT
        export: (withChecksum = true) => {
            const data = {
                nodes: state.nodes.map(n => ({
                    id: n.id, nombre: n.nombre, tipo: n.tipo, icon: n.icon,
                    animated: n.animated, magnetic: n.magnetic,
                    posicion: {x: n.x, y: n.y}, entradas: n.entradas, salidas: n.salidas,
                    style_node: n.style_node, controles: n.controles, htmlPersonalizado: n.htmlPersonalizado,
                    estadoInterno: n.estadoInterno, estadoOculto: n.estadoOculto
                })),
                edges: state.edges
            };
            const jsonStr = JSON.stringify(data);
            if (withChecksum) {
                const checksum = hashCode(jsonStr);
                return JSON.stringify({ data: data, checksum: checksum });
            }
            return jsonStr;
        },
        import: (jsonString) => {
            try {
                const parsed = JSON.parse(jsonString);
                let dataToLoad = parsed;
                // Verificar Checksum si existe
                if (parsed.checksum !== undefined) {
                    const calculated = hashCode(JSON.stringify(parsed.data));
                    if (calculated !== parsed.checksum) {
                        console.error('ERROR: Archivo corrupto o manipulado. Checksum no coincide.');
                        emitEvent('importError', 'Checksum no coincide');
                        return false;
                    }
                    dataToLoad = parsed.data;
                }
                
                state.isRestoring = true;
                window.graph.clear();
                
                // Revisor de coherencia
                const validNodes = {};
                dataToLoad.nodes.forEach(nData => {
                    const newNode = window.graph.addNode(nData, nData.posicion.x, nData.posicion.y);
                    validNodes[newNode.id] = true;
                });
                
                dataToLoad.edges.forEach(e => {
                    // Validar si los nodos existen antes de conectar
                    if (validNodes[e.from] && validNodes[e.to]) {
                        window.graph.connect(e.from, e.fromPort, e.to, e.toPort, e.color, {animated: e.animated, solid: e.solid, strictTypes: false});
                    } else {
                        console.warn(`Cable huérfano ignorado: ${e.from} -> ${e.to}`);
                    }
                });
                state.isRestoring = false;
                emitEvent('imported', { nodes: dataToLoad.nodes.length, edges: dataToLoad.edges.length });
                return true;
            } catch (err) {
                console.error('Error importando:', err);
                state.isRestoring = false;
                return false;
            }
        },
        
        // HISTORY (UNDO/REDO)
        undo: () => {
            if (state.historyIndex > 0) {
                state.historyIndex--;
                const prev = state.history[state.historyIndex];
                window.graph.import(prev.snapshot);
                emitEvent('undo', prev.action);
            }
        },
        redo: () => {
            if (state.historyIndex < state.history.length - 1) {
                state.historyIndex++;
                const next = state.history[state.historyIndex];
                window.graph.import(next.snapshot);
                emitEvent('redo', next.action);
            }
        },
        
        // TELEMETRY
        getGraphSize: () => {
            const snap = window.graph.export(false);
            return new Blob([snap]).size;
        },
        getHistorySize: () => {
            return new Blob([JSON.stringify(state.history)]).size;
        },
        getTotalSize: () => {
            const total = window.graph.export(false) + JSON.stringify(state.history);
            return new Blob([total]).size;
        },

        on: (event, callback) => {
          if (typeof callback !== 'function') return;
          if (!state.listeners[event]) state.listeners[event] = [];
          state.listeners[event].push(callback);
        },
        off: (event, callback) => {
          if (!state.listeners[event]) return;
          state.listeners[event] = state.listeners[event].filter(fn => fn !== callback);
        },
        emit: (event, data) => emitEvent(event, data),

        // Utilidades internas expuestas para código externo (demo, plugins)
        _internal: {
          state,
          createNode,
          renderEdges,
          applyView,
          $: (id) => document.getElementById(id),
          toLocal
        }
      };

      // ---------- pan / zoom ----------
      let panning = false, panStart = null;

      app.addEventListener('pointerdown', e => {
        if (e.target !== canvas) return;
        clearSelection();
        panning = true;
        panStart = { x: e.clientX, y: e.clientY, vx: state.view.x, vy: state.view.y };
        canvas.style.cursor = 'grabbing';
      });

      window.addEventListener('pointermove', e => {
        if (!panning || !panStart) return;
        state.view.x = panStart.vx + (e.clientX - panStart.x);
        state.view.y = panStart.vy + (e.clientY - panStart.y);
        applyView();
      });

      window.addEventListener('pointerup', () => {
        panning = false; panStart = null;
        canvas.style.cursor = 'grab';
      });

      app.addEventListener('wheel', e => {
        e.preventDefault();
        const r = app.getBoundingClientRect();
        const mx = e.clientX - r.left, my = e.clientY - r.top;
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        const k2 = Math.min(2.5, Math.max(.3, state.view.k * factor));
        const wx = (mx - state.view.x) / state.view.k;
        const wy = (my - state.view.y) / state.view.k;
        state.view.x = mx - wx * k2;
        state.view.y = my - wy * k2;
        state.view.k = k2;
        applyView();
      }, { passive: false });

      // ---------- acciones ----------
      function clearSelection() {
        state.nodes.forEach(n => n.el.classList.remove('selected'));
        state.selected = null;
      }

      function deleteSelected() {
        if (!state.selected) return;
        deleteNode(state.selected.id);
      }

      window.addEventListener('keydown', e => {
        if (e.target.tagName === 'INPUT') return;
        if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected();
      });

      // ---------- inicialización del canvas ----------
      window.addEventListener('resize', resizeCanvas);
      resizeCanvas();
    })();
