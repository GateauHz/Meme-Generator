/* eslint-disable no-use-before-define */

/** @typedef {{id:string,text:string,x:number,y:number,fontSize:number,align:'left'|'center'|'right',fillColor:string,strokeColor:string,rotation:number,boxWidth:number}} TextBox */

const state = {
  uploadedImage: /** @type {HTMLImageElement|null} */ (null),
  imageScale: 1.0,
  canvas: /** @type {HTMLCanvasElement|null} */ (null),
  ctx: /** @type {CanvasRenderingContext2D|null} */ (null),
  textBoxes: /** @type {TextBox[]} */ ([]),
  activeTextId: /** @type {string|null} */ (null),
  defaultFontSize: 50,
  drag: {
    active: false,
    textId: /** @type {string|null} */ (null),
    pointerId: /** @type {number|null} */ (null),
    startX: 0,
    startY: 0,
    startTextX: 0,
    startTextY: 0,
  },
  resize: {
    active: false,
    textId: /** @type {string|null} */ (null),
    pointerId: /** @type {number|null} */ (null),
    corner: /** @type {'tl'|'tr'|'bl'|'br'|null} */ (null),
    startX: 0,
    startY: 0,
    startRect: /** @type {{x:number,y:number,w:number,h:number}|null} */ (null),
  },
};

// Initialize when DB is ready
function initEditor() {
  if (!window.db || !window.auth) {
    console.log('Waiting for dependencies...');
    setTimeout(initEditor, 100);
    return;
  }

  // Initialize auth
  window.auth.init();

  // Set up editor
  document.addEventListener("DOMContentLoaded", () => {
    state.canvas = /** @type {HTMLCanvasElement | null} */ (document.getElementById("memeCanvas"));
    if (!state.canvas) return;
    state.ctx = state.canvas.getContext("2d");
    if (!state.ctx) return;

    wireControls();
    syncUI();
    render();
  });

  // If DOM already loaded, run immediately
  if (document.readyState !== 'loading') {
    state.canvas = /** @type {HTMLCanvasElement | null} */ (document.getElementById("memeCanvas"));
    if (state.canvas) {
      state.ctx = state.canvas.getContext("2d");
      if (state.ctx) {
        wireControls();
        syncUI();
        render();
      }
    }
  }
}

initEditor();

function wireControls() {
  const imageUpload = /** @type {HTMLInputElement} */ (document.getElementById("imageUpload"));
  const changeImageBtn = /** @type {HTMLButtonElement} */ (document.getElementById("changeImageBtn"));
  const imageScaleInput = /** @type {HTMLInputElement} */ (document.getElementById("imageScale"));
  const imageScaleOut = /** @type {HTMLOutputElement} */ (document.getElementById("imageScaleOut"));
  const addTextBtn = /** @type {HTMLButtonElement} */ (document.getElementById("addTextBtn"));
  const downloadBtn = /** @type {HTMLButtonElement} */ (document.getElementById("downloadBtn"));
  const postBtn = /** @type {HTMLButtonElement} */ (document.getElementById("postBtn"));

  // Image upload
  imageUpload.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleImageUpload(file);
  });

  changeImageBtn.addEventListener("click", () => {
    imageUpload.click();
  });

  // Image scale control
  imageScaleInput.addEventListener("input", () => {
    state.imageScale = Number(imageScaleInput.value) / 100;
    imageScaleOut.textContent = imageScaleInput.value + "%";
    render();
  });

  addTextBtn.addEventListener("click", () => {
    if (!state.uploadedImage) return;
    const box = createTextBox("YOUR TEXT");
    state.textBoxes.push(box);
    state.activeTextId = box.id;
    syncUI();
    render();
  });

  downloadBtn.addEventListener("click", async () => {
    if (!state.canvas || !state.uploadedImage) return;
    await downloadCanvasPng(state.canvas, "meme.png");
  });

  postBtn.addEventListener("click", async () => {
    if (!state.canvas || !state.uploadedImage) return;
    
    // Require authentication to post
    if (!window.auth || !window.auth.isSignedIn()) {
      window.auth.showAuthModal();
      return;
    }

    await postMemeToGallery();
  });

  // Canvas interactions
  state.canvas.addEventListener("pointerdown", onPointerDown);
  state.canvas.addEventListener("pointermove", onPointerMove);
  state.canvas.addEventListener("pointerup", onPointerUpOrCancel);
  state.canvas.addEventListener("pointercancel", onPointerUpOrCancel);
}

async function handleImageUpload(file) {
  try {
    const dataUrl = await fileToDataUrl(file);
    const img = await loadImage(dataUrl);
    state.uploadedImage = img;

    // Reset canvas to image size (with a sensible max width)
    const maxW = 1000;
    const scale = img.width > maxW ? maxW / img.width : 1;
    const w = Math.max(1, Math.floor(img.width * scale));
    const h = Math.max(1, Math.floor(img.height * scale));
    state.canvas.width = w;
    state.canvas.height = h;

    // Reset text boxes when new image is uploaded
    state.textBoxes = [];
    state.activeTextId = null;

    // Update preview
    const uploadPreview = document.getElementById("uploadPreview");
    const previewImg = /** @type {HTMLImageElement} */ (document.getElementById("previewImg"));
    const previewName = document.getElementById("previewName");
    const imageControls = document.getElementById("imageControls");
    
    if (uploadPreview && previewImg && previewName) {
      previewImg.src = dataUrl;
      previewName.textContent = file.name;
      uploadPreview.style.display = "block";
    }

    if (imageControls) {
      imageControls.style.display = "block";
    }

    // Reset image scale to 100%
    state.imageScale = 1.0;
    const imageScaleInput = /** @type {HTMLInputElement} */ (document.getElementById("imageScale"));
    const imageScaleOut = /** @type {HTMLOutputElement} */ (document.getElementById("imageScaleOut"));
    if (imageScaleInput && imageScaleOut) {
      imageScaleInput.value = "100";
      imageScaleOut.textContent = "100%";
    }

    syncUI();
    render();
  } catch (err) {
    console.error("Failed to load image:", err);
    alert("Failed to load image. Please try another file.");
  }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function syncUI() {
  const addTextBtn = /** @type {HTMLButtonElement} */ (document.getElementById("addTextBtn"));
  const downloadBtn = /** @type {HTMLButtonElement} */ (document.getElementById("downloadBtn"));
  const postBtn = /** @type {HTMLButtonElement} */ (document.getElementById("postBtn"));

  const enabled = Boolean(state.uploadedImage);
  addTextBtn.disabled = !enabled;
  downloadBtn.disabled = !enabled;
  if (postBtn) postBtn.disabled = !enabled;

  renderTextList();
  renderActiveBadge();
}

function renderActiveBadge() {
  const badge = /** @type {HTMLDivElement} */ (document.getElementById("activeBadge"));
  const active = state.textBoxes.find((t) => t.id === state.activeTextId) || null;
  if (!active) {
    badge.className = "badge badge--muted";
    badge.textContent = "None selected";
    return;
  }
  badge.className = "badge badge--active";
  badge.textContent = `Selected: ${active.id}`;
}

function renderTextList() {
  const textList = /** @type {HTMLDivElement} */ (document.getElementById("textList"));
  textList.innerHTML = "";

  for (const box of state.textBoxes) {
    const item = document.createElement("div");
    item.className = "textItem" + (box.id === state.activeTextId ? " textItem--active" : "");

    const row1 = document.createElement("div");
    row1.className = "textItem__row";

    const label = document.createElement("div");
    label.className = "label";
    label.textContent = box.id;

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "8px";

    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "iconBtn";
    selectBtn.textContent = "Select";
    selectBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.activeTextId = box.id;
      renderActiveBadge();
      render();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "iconBtn iconBtn--danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.textBoxes = state.textBoxes.filter((t) => t.id !== box.id);
      if (state.activeTextId === box.id) state.activeTextId = null;
      syncUI();
      render();
    });

    actions.appendChild(selectBtn);
    actions.appendChild(delBtn);
    row1.appendChild(label);
    row1.appendChild(actions);

    const textInput = document.createElement("textarea");
    textInput.className = "input";
    textInput.value = box.text;
    textInput.placeholder = "Enter text…";
    textInput.rows = 2;
    textInput.spellcheck = false;
    textInput.addEventListener("focus", () => {
      state.activeTextId = box.id;
      renderActiveBadge();
      render();
    });
    textInput.addEventListener("input", () => {
      box.text = textInput.value;
      render();
    });

    const row2 = document.createElement("div");
    row2.className = "textItem__row";

    const sizeLabel = document.createElement("div");
    sizeLabel.className = "label";
    sizeLabel.textContent = "Size";

    const sizeOut = document.createElement("div");
    sizeOut.className = "output";
    sizeOut.textContent = String(box.fontSize);

    row2.appendChild(sizeLabel);
    row2.appendChild(sizeOut);

    const sizeRange = document.createElement("input");
    sizeRange.className = "range";
    sizeRange.type = "range";
    sizeRange.min = "12";
    sizeRange.max = "120";
    sizeRange.step = "1";
    sizeRange.value = String(box.fontSize);
    sizeRange.addEventListener("input", (e) => {
      e.stopPropagation();
      box.fontSize = clampInt(Number(sizeRange.value), 12, 120);
      sizeOut.textContent = String(box.fontSize);
      render();
    });

    // Rotation control
    const rowRotation = document.createElement("div");
    rowRotation.className = "textItem__row";

    const rotationLabel = document.createElement("div");
    rotationLabel.className = "label";
    rotationLabel.textContent = "Rotation";

    const rotationOut = document.createElement("div");
    rotationOut.className = "output";
    rotationOut.textContent = String(box.rotation) + "°";

    rowRotation.appendChild(rotationLabel);
    rowRotation.appendChild(rotationOut);

    const rotationRange = document.createElement("input");
    rotationRange.className = "range";
    rotationRange.type = "range";
    rotationRange.min = "-180";
    rotationRange.max = "180";
    rotationRange.step = "1";
    rotationRange.value = String(box.rotation);
    rotationRange.addEventListener("input", (e) => {
      e.stopPropagation();
      box.rotation = Number(rotationRange.value);
      rotationOut.textContent = String(box.rotation) + "°";
      render();
    });

    // Color controls
    const row3 = document.createElement("div");
    row3.className = "textItem__row";

    const fillLabel = document.createElement("div");
    fillLabel.className = "label";
    fillLabel.textContent = "Text Color";

    const fillInput = document.createElement("input");
    fillInput.type = "color";
    fillInput.className = "colorPicker";
    fillInput.value = box.fillColor;
    fillInput.addEventListener("input", (e) => {
      e.stopPropagation();
      box.fillColor = fillInput.value;
      render();
    });

    row3.appendChild(fillLabel);
    row3.appendChild(fillInput);

    const row4 = document.createElement("div");
    row4.className = "textItem__row";

    const strokeLabel = document.createElement("div");
    strokeLabel.className = "label";
    strokeLabel.textContent = "Outline Color";

    const strokeInput = document.createElement("input");
    strokeInput.type = "color";
    strokeInput.className = "colorPicker";
    strokeInput.value = box.strokeColor;
    strokeInput.addEventListener("input", (e) => {
      e.stopPropagation();
      box.strokeColor = strokeInput.value;
      render();
    });

    row4.appendChild(strokeLabel);
    row4.appendChild(strokeInput);

    item.appendChild(row1);
    item.appendChild(textInput);
    item.appendChild(row2);
    item.appendChild(sizeRange);
    item.appendChild(rowRotation);
    item.appendChild(rotationRange);
    item.appendChild(row3);
    item.appendChild(row4);
    textList.appendChild(item);
  }
}

function createTextBox(text) {
  const canvas = state.canvas;
  const w = canvas ? canvas.width : 800;
  const h = canvas ? canvas.height : 450;

  /** @type {TextBox} */
  return {
    id: `text${String(state.textBoxes.length + 1)}`,
    text,
    x: Math.floor(w * 0.5),
    y: Math.floor(h * 0.1 + state.textBoxes.length * 60),
    fontSize: state.defaultFontSize,
    align: "center",
    fillColor: "#ffffff",
    strokeColor: "#000000",
    rotation: 0,
    boxWidth: Math.max(140, Math.floor(w * 0.6)),
  };
}

function computeWrapWidth(canvasWidth, box) {
  // Respect user-resized box width, but keep it within the canvas.
  const margin = Math.floor(canvasWidth * 0.04);
  const maxWithinCanvas = Math.max(120, canvasWidth - margin * 2);
  const minW = 120;
  return Math.max(minW, Math.min(maxWithinCanvas, Math.floor(box.boxWidth || maxWithinCanvas)));
}

function wrapTextLines(ctx, rawText, maxWidth) {
  const text = String(rawText || "");
  const paragraphs = text.split(/\r?\n/);
  /** @type {string[]} */
  const lines = [];

  for (const paragraph of paragraphs) {
    // Preserve empty lines
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }

    const words = paragraph.trim().split(/\s+/);
    let current = "";

    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
        continue;
      }

      if (current) lines.push(current);

      // If a single word is too long, break it by characters.
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = "";
        for (const ch of word) {
          const candidate = chunk + ch;
          if (ctx.measureText(candidate).width <= maxWidth) {
            chunk = candidate;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }

    if (current) lines.push(current);
  }

  return lines.length ? lines : [""];
}

function render() {
  if (!state.canvas || !state.ctx) return;
  const ctx = state.ctx;
  const canvas = state.canvas;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background/uploaded image
  if (state.uploadedImage) {
    // Calculate scaled dimensions
    const scaledWidth = canvas.width * state.imageScale;
    const scaledHeight = canvas.height * state.imageScale;
    
    // Center the image
    const offsetX = (canvas.width - scaledWidth) / 2;
    const offsetY = (canvas.height - scaledHeight) / 2;
    
    ctx.drawImage(state.uploadedImage, offsetX, offsetY, scaledWidth, scaledHeight);
  } else {
    // Minimal placeholder
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.font = "30px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Upload an image to start", canvas.width / 2, canvas.height / 2 + 40);
  }

  // Text
  for (const box of state.textBoxes) {
    drawOutlinedText(ctx, box);
  }

  // Selected highlight (subtle)
  const active = state.textBoxes.find((t) => t.id === state.activeTextId);
  if (active) {
    const rect = getTextRect(ctx, active);
    ctx.save();
    // Outline
    ctx.strokeStyle = "rgba(138,255,193,0.65)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    ctx.setLineDash([]);

    // Resize handles (4 corners)
    const r = 6;
    const corners = [
      { x: rect.x, y: rect.y },
      { x: rect.x + rect.w, y: rect.y },
      { x: rect.x, y: rect.y + rect.h },
      { x: rect.x + rect.w, y: rect.y + rect.h },
    ];
    ctx.fillStyle = "rgba(15, 22, 32, 0.9)";
    ctx.strokeStyle = "rgba(138,255,193,0.85)";
    ctx.lineWidth = 2;
    for (const c of corners) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Delete button (X) at top-right
    const del = getDeleteRect(rect);
    ctx.fillStyle = "rgba(15, 22, 32, 0.9)";
    ctx.strokeStyle = "rgba(255,106,106,0.85)";
    ctx.lineWidth = 2;
    pathRoundRect(ctx, del.x, del.y, del.w, del.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 180, 180, 0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(del.x + 5, del.y + 5);
    ctx.lineTo(del.x + del.w - 5, del.y + del.h - 5);
    ctx.moveTo(del.x + del.w - 5, del.y + 5);
    ctx.lineTo(del.x + 5, del.y + del.h - 5);
    ctx.stroke();
    ctx.restore();
  }
}

function drawOutlinedText(ctx, box) {
  const text = (box.text || "").toUpperCase();
  if (!text) return;

  ctx.save();
  
  // Apply rotation (negated so positive = left, negative = right)
  ctx.translate(box.x, box.y);
  ctx.rotate((-box.rotation * Math.PI) / 180);
  
  ctx.font = `${box.fontSize}px Impact, Arial Black, system-ui`;
  ctx.textAlign = box.align;
  ctx.textBaseline = "top";
  ctx.lineJoin = "round";

  const stroke = Math.max(2, Math.floor(box.fontSize * 0.1));
  ctx.lineWidth = stroke;
  ctx.strokeStyle = box.strokeColor;
  ctx.fillStyle = box.fillColor;

  const maxWidth = computeWrapWidth(ctx.canvas.width, box);
  const lines = wrapTextLines(ctx, text, maxWidth);
  const lineHeight = Math.max(12, Math.floor(box.fontSize * 1.15));

  for (let i = 0; i < lines.length; i++) {
    const y = i * lineHeight;
    ctx.strokeText(lines[i], 0, y);
    ctx.fillText(lines[i], 0, y);
  }
  ctx.restore();
}

function pathRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function getDeleteRect(rect) {
  const size = 18;
  return {
    x: rect.x + rect.w - size - 2,
    y: rect.y + 2,
    w: size,
    h: size,
  };
}

function hitCornerHandle(px, py, rect) {
  const r = 10; // hit radius
  const corners = [
    { id: "tl", x: rect.x, y: rect.y },
    { id: "tr", x: rect.x + rect.w, y: rect.y },
    { id: "bl", x: rect.x, y: rect.y + rect.h },
    { id: "br", x: rect.x + rect.w, y: rect.y + rect.h },
  ];
  for (const c of corners) {
    const dx = px - c.x;
    const dy = py - c.y;
    if (dx * dx + dy * dy <= r * r) return /** @type {'tl'|'tr'|'bl'|'br'} */ (c.id);
  }
  return null;
}

function onPointerDown(e) {
  if (!state.ctx || !state.canvas) return;
  if (!state.uploadedImage) return;
  const { x, y } = canvasPointFromEvent(e, state.canvas);

  // Top-most text wins: iterate from end
  const ctx = state.ctx;
  let hitId = null;
  for (let i = state.textBoxes.length - 1; i >= 0; i--) {
    const box = state.textBoxes[i];
    const rect = getTextRect(ctx, box);
    if (pointInRect(x, y, rect)) {
      hitId = box.id;
      break;
    }
  }

  state.activeTextId = hitId;
  syncUI();
  render();

  if (!hitId) return;

  const hit = state.textBoxes.find((t) => t.id === hitId);
  if (!hit) return;

  const rect = getTextRect(ctx, hit);
  const del = getDeleteRect(rect);
  if (pointInRect(x, y, del)) {
    state.textBoxes = state.textBoxes.filter((t) => t.id !== hitId);
    if (state.activeTextId === hitId) state.activeTextId = null;
    syncUI();
    render();
    return;
  }

  const corner = hitCornerHandle(x, y, rect);
  if (corner) {
    state.resize.active = true;
    state.resize.textId = hitId;
    state.resize.pointerId = e.pointerId;
    state.resize.corner = corner;
    state.resize.startX = x;
    state.resize.startY = y;
    state.resize.startRect = rect;
    state.canvas.setPointerCapture(e.pointerId);
    return;
  }

  state.drag.active = true;
  state.drag.textId = hitId;
  state.drag.pointerId = e.pointerId;
  state.drag.startX = x;
  state.drag.startY = y;
  state.drag.startTextX = hit.x;
  state.drag.startTextY = hit.y;

  state.canvas.setPointerCapture(e.pointerId);
}

function onPointerMove(e) {
  if (!state.canvas) return;

  if (state.resize.active) {
    if (state.resize.pointerId !== e.pointerId) return;
    const ctx = state.ctx;
    if (!ctx) return;
    const box = state.textBoxes.find((t) => t.id === state.resize.textId);
    const startRect = state.resize.startRect;
    const corner = state.resize.corner;
    if (!box || !startRect || !corner) return;

    const { x, y } = canvasPointFromEvent(e, state.canvas);

    let left = startRect.x;
    let right = startRect.x + startRect.w;

    if (corner === "tl" || corner === "bl") left = x;
    else right = x;

    // Clamp within canvas
    left = Math.max(0, Math.min(left, state.canvas.width));
    right = Math.max(0, Math.min(right, state.canvas.width));

    let newW = Math.max(120, Math.abs(right - left));
    const margin = Math.floor(state.canvas.width * 0.04);
    const maxW = Math.max(120, state.canvas.width - margin * 2);
    newW = Math.min(newW, maxW);

    // Keep orientation by ensuring left <= right
    if (left > right) {
      const tmp = left;
      left = right;
      right = tmp;
    }

    // Update anchor point based on alignment
    if (box.align === "center") box.x = Math.round(left + newW / 2);
    else if (box.align === "right") box.x = Math.round(left + newW);
    else box.x = Math.round(left);

    box.boxWidth = Math.round(newW);
    render();
    return;
  }

  if (!state.drag.active) return;
  if (state.drag.pointerId !== e.pointerId) return;

  const text = state.textBoxes.find((t) => t.id === state.drag.textId);
  if (!text) return;

  const { x, y } = canvasPointFromEvent(e, state.canvas);
  const dx = x - state.drag.startX;
  const dy = y - state.drag.startY;

  text.x = clampInt(Math.round(state.drag.startTextX + dx), 0, state.canvas.width);
  text.y = clampInt(Math.round(state.drag.startTextY + dy), 0, state.canvas.height);
  render();
}

function onPointerUpOrCancel(e) {
  if (!state.canvas) return;
  if (state.resize.pointerId === e.pointerId) {
    state.resize.active = false;
    state.resize.textId = null;
    state.resize.pointerId = null;
    state.resize.corner = null;
    state.resize.startRect = null;
    return;
  }
  if (state.drag.pointerId === e.pointerId) {
    state.drag.active = false;
    state.drag.textId = null;
    state.drag.pointerId = null;
  }
}

function canvasPointFromEvent(e, canvas) {
  const rect = canvas.getBoundingClientRect();
  // Map CSS pixels -> canvas pixels
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  };
}

function getTextRect(ctx, box) {
  const text = (box.text || "").toUpperCase();
  ctx.save();
  ctx.font = `${box.fontSize}px Impact, Arial Black, system-ui`;
  ctx.textAlign = box.align;
  ctx.textBaseline = "top";

  const maxWidth = computeWrapWidth(ctx.canvas.width, box);
  const lines = wrapTextLines(ctx, text || " ", maxWidth);
  const w = Math.max(10, maxWidth);
  const lineHeight = Math.max(12, Math.floor(box.fontSize * 1.15));
  const h = Math.max(12, lineHeight * Math.max(1, lines.length));
  const pad = Math.max(6, Math.floor(box.fontSize * 0.15));

  let x = box.x;
  if (box.align === "center") x = box.x - w / 2;
  if (box.align === "right") x = box.x - w;

  const rect = { x: x - pad, y: box.y - pad, w: w + pad * 2, h: h + pad * 2 };
  ctx.restore();
  return rect;
}

function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

function clampInt(v, min, max) {
  return Math.max(min, Math.min(max, Math.floor(v)));
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function downloadCanvasPng(canvas, filename) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function postMemeToGallery() {
  if (!state.canvas) return;

  const postBtn = /** @type {HTMLButtonElement} */ (document.getElementById("postBtn"));
  const originalText = postBtn.textContent;
  
  try {
    postBtn.disabled = true;
    postBtn.textContent = "Posting...";

    // Convert canvas to base64
    const imageData = state.canvas.toDataURL("image/png");

    // Save to InstantDB
    const memeId = window.instantId();
    await window.db.transact(
      window.instantTx.memes[memeId].update({
        imageData,
        title: "",
        createdBy: window.auth.user.id,
        createdAt: Date.now(),
        upvoteCount: 0,
      })
    );

    // Show success message
    const success = document.createElement("div");
    success.className = "toast toast--success";
    success.textContent = "Meme posted successfully!";
    document.body.appendChild(success);

    setTimeout(() => {
      success.remove();
      // Redirect to feed after 1 second
      window.location.href = "index.html";
    }, 1000);
  } catch (err) {
    console.error("Failed to post meme:", err);
    alert("Failed to post meme. Please try again.");
    postBtn.disabled = false;
    postBtn.textContent = originalText;
  }
}
