'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  STICKY_SIZE,
  applyUpdate,
  attachTarget,
  boardAt,
  bounds,
  compressGaps,
  hitTest,
  layerRange,
  parseEvent,
  randomId,
  textSize,
  timelineBounds,
} from '@chalkline/shared';
import { addEvent, addEvents, useRoom } from '@/lib/useRoom';
import { placeTemplate } from '@/lib/templates';
import { takeSeed } from '@/lib/templateSeed';
import { useIdentity } from '@/lib/identity';
import { useAuth } from '@/lib/auth';
import {
  LASER_LIFE,
  drawBackground,
  drawLaser,
  drawMark,
  drawMindMapEdges,
  drawSelection,
} from '@/lib/draw';
import Toolbar, { INK_COLORS, WIDTHS } from './Toolbar';
import TopBar from './TopBar';
import ReplayBar from './ReplayBar';
import NamePrompt from './NamePrompt';
import Avatar from './Avatar';
import PropertiesPanel from './PropertiesPanel';
import ZoomControls from './ZoomControls';
import PrivateNotice from './PrivateNotice';
import HelpButton from './HelpButton';
import { BoardSkeleton, EmptyBoardHint } from './BoardChrome';
import { useSavedRoom } from '@/lib/useSavedRoom';
import { claimRoomStatus } from '@/lib/syncApi';
import { useMyItems } from '@/lib/localStore';
import { SLOW_MESSAGE, useSlow } from '@/lib/useSlow';
import { useFirstTour } from '@/lib/tour';

const SHORTCUTS = {
  v: 'select',
  h: 'pan',
  p: 'pen',
  e: 'eraser',
  k: 'laser',
  r: 'rect',
  o: 'ellipse',
  d: 'diamond',
  a: 'arrow',
  l: 'line',
  t: 'text',
  s: 'sticky',
  n: 'node',
};
const LABELLED = new Set(['rect', 'ellipse', 'diamond']);
const BRANCH_COLORS = ['#2e86ab', '#3bb273', '#f29e4c', '#9b5de5', '#e84855', '#4f46e5'];
const SHAPE_TOOLS = new Set(['rect', 'ellipse', 'diamond', 'line', 'arrow']);
const ERASER_RADIUS = 10;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;
const STICKY_DEFAULT = '#f29e4c';
// A flowchart step added with a "+" button, and the space left between it and the last one.
const STEP = { width: 180, height: 64, gap: 70 };
const NOTE_GAP = 24;

/** Wall-clock time in ms. Only called from event handlers, never while rendering. */
const now = () => Date.now();

/** Rounds to one decimal place so stored points stay small. */
const round = (n) => Math.round(n * 10) / 10;
const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** True when a board point is on a mark, for the select tool. Closed shapes count inside too. */
function picks(mark, p, zoom) {
  if (mark.tool === 'pen' || mark.tool === 'line' || mark.tool === 'arrow') {
    return hitTest(mark, p, 8 / zoom);
  }
  const box = bounds(mark);
  const pad = 4 / zoom;
  return (
    p[0] >= box.x - pad &&
    p[0] <= box.x + box.width + pad &&
    p[1] >= box.y - pad &&
    p[1] <= box.y + box.height + pad
  );
}

export default function Board({ roomId }) {
  const [user, setName, identityLoaded] = useIdentity();
  // Guests change their name and picture by clicking their own face in the top bar;
  // signed-in people do it from the account menu.
  const isMember = useAuth().status === 'signedIn';
  const [editingMe, setEditingMe] = useState(false);
  const { room, events, status, synced, readOnly, peers, canUndo, canRedo } = useRoom(roomId, user);
  // Say so when the board cannot connect, instead of showing "Connecting…" forever.
  const slow = useSlow(
    Boolean(user) &&
      !(status === 'connected' && synced) &&
      status !== 'denied' &&
      status !== 'invalid',
  );
  const { saved, save, refresh: refreshSaved } = useSavedRoom('board', roomId);
  const [saveError, setSaveError] = useState(null);
  const saveBoard = async () => {
    setSaveError(null);
    const err = await save();
    if (err) setSaveError(err);
  };

  // Keep this board in "My boards" for this browser, so guests can find it again.
  const { remember } = useMyItems('boards');
  const isLive = status === 'connected' && synced;
  useEffect(() => {
    if (isLive) remember(roomId);
  }, [isLive, roomId, remember]);

  // Signed in and not saved yet: save it to the account without asking. The server only
  // allows this for the browser that started the board; otherwise the Save button stays.
  // A refusal (started in another browser, or saved by someone else) is expected and stays
  // quiet. Any other failure, such as a "New board" that could not be saved and still can't,
  // is shown.
  const triedAutoSave = useRef(false);
  useEffect(() => {
    if (saved !== false || !isLive || readOnly || triedAutoSave.current) return;
    triedAutoSave.current = true;
    claimRoomStatus('board', roomId).then(({ status, error }) => {
      if (status === 200) refreshSaved();
      else if (status !== 403 && status !== 409)
        setSaveError(error || 'the server did not answer.');
    });
  }, [saved, isLive, readOnly, roomId, refreshSaved]);

  const [tool, setToolState] = useState('pen');
  const [color, setColor] = useState(INK_COLORS[0]);
  const [width, setWidth] = useState(WIDTHS[1]);
  const [copied, setCopied] = useState(false);
  // The mark clicked last. If it belongs to a group (a template) the whole group is selected,
  // unless it was picked on its own with Alt held ("solo").
  const [selection, setSelection] = useState({ id: null, solo: false });
  const selectedId = selection.id;
  const setSelectedId = (id, solo = false) => setSelection({ id, solo });
  const [panning, setPanning] = useState(false);
  const [dragging, setDragging] = useState(false); // moving a mark: hide its "+" buttons
  const [spaceHeld, setSpaceHeld] = useState(false);

  // Text or sticky note being typed: { kind, x, y, value, editingId? } in board coordinates.
  const [editor, setEditorState] = useState(null);
  const editorRef = useRef(null);
  const setEditor = (value) => {
    editorRef.current = value;
    setEditorState(value);
  };

  // The view onto the infinite board: top-left corner in board units, and zoom.
  const [cam, setCamState] = useState({ x: 0, y: 0, zoom: 1 });
  const camRef = useRef(cam);
  const setCam = useCallback((next) => {
    camRef.current = typeof next === 'function' ? next(camRef.current) : next;
    setCamState(camRef.current);
  }, []);

  // Replay state
  const [mode, setMode] = useState('live');
  const [time, setTimeState] = useState(0);
  const timeRef = useRef(0);
  const setTime = useCallback((t) => {
    timeRef.current = t;
    setTimeState(t);
  }, []);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const canvasRef = useRef(null);
  const sizeRef = useRef({ width: 0, height: 0 });
  const draftRef = useRef(null); // the mark this user is drawing right now
  const eraseRef = useRef(null); // Set of ids the eraser has touched in this drag
  const dragRef = useRef(null); // { ids, start, dx, dy } while moving the selection
  const panRef = useRef(null); // { x, y, cam } while panning
  const laserRef = useRef([]); // this user's laser trail: [x, y, time]
  const frameRef = useRef(0);

  // ---------- What to draw ----------

  const liveMarks = useMemo(() => boardAt(events), [events]);
  const replayEvents = useMemo(() => compressGaps(events), [events]);
  const timeline = useMemo(() => timelineBounds(replayEvents), [replayEvents]);
  const replayMarks = useMemo(
    () => (mode === 'replay' ? boardAt(replayEvents, time) : []),
    [mode, replayEvents, time],
  );
  const selected = useMemo(
    () => (selectedId ? liveMarks.find((m) => m.id === selectedId) || null : null),
    [liveMarks, selectedId],
  );
  // Everything the selection covers: the clicked mark, or its whole group.
  const selectedMarks = useMemo(() => {
    if (!selected) return [];
    if (!selected.group || selection.solo) return [selected];
    return liveMarks.filter((m) => m.group === selected.group);
  }, [liveMarks, selected, selection.solo]);

  // The canvas is drawn outside React, so the latest scene is kept in a ref.
  const sceneRef = useRef({});

  const render = useCallback(() => {
    frameRef.current = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width: w, height: h } = sizeRef.current;
    const { x, y, zoom } = camRef.current;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, -x * zoom * dpr, -y * zoom * dpr);
    drawBackground(ctx, { x, y, width: w / zoom, height: h / zoom }, zoom);

    const scene = sceneRef.current;
    if (scene.mode === 'replay') {
      drawMindMapEdges(ctx, scene.replayMarks);
      for (const m of scene.replayMarks) {
        const complete = !(m.tool === 'pen' && scene.time < m.ts + (m.duration || 0));
        drawMark(ctx, m, { complete });
      }
      return;
    }

    const erasing = eraseRef.current;
    const drag = dragRef.current;
    drawMindMapEdges(ctx, scene.liveMarks || []);
    for (const m of scene.liveMarks || []) {
      const shown = drag?.ids.has(m.id) ? applyUpdate(m, { move: [drag.dx, drag.dy] }) : m;
      drawMark(ctx, shown, { alpha: erasing?.has(m.id) ? 0.2 : 1 });
    }
    if (scene.selectedMarks?.length) {
      const shown = scene.selectedMarks.map((m) =>
        drag?.ids.has(m.id) ? applyUpdate(m, { move: [drag.dx, drag.dy] }) : m,
      );
      drawSelection(ctx, shown, zoom);
    }
    // Other people's strokes in progress and laser pointers, shared through presence.
    for (const p of scene.peers || []) {
      if (p.draft) drawMark(ctx, p.draft, { complete: false, alpha: 0.85 });
      if (p.laser?.points?.length) drawLaser(ctx, p.laser.points, p.laser.now, zoom, p.user.color);
    }
    if (draftRef.current) drawMark(ctx, draftRef.current, { complete: false });

    const t = now();
    const hadLaser = laserRef.current.length > 0;
    laserRef.current = laserRef.current.filter((pt) => t - pt[2] < LASER_LIFE);
    if (laserRef.current.length) drawLaser(ctx, laserRef.current, t, zoom);
    if (hadLaser) scene.onLaserFrame?.();
  }, []);

  const requestRender = useCallback(() => {
    if (!frameRef.current) frameRef.current = requestAnimationFrame(render);
  }, [render]);

  useLayoutEffect(() => {
    sceneRef.current = {
      ...sceneRef.current,
      mode,
      liveMarks,
      replayMarks,
      time,
      peers,
      selectedMarks,
    };
    requestRender();
  }, [requestRender, mode, liveMarks, replayMarks, time, peers, selectedMarks, cam]);

  // Keep the canvas the size of the window, sharp on high-density screens.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      sizeRef.current = { width: rect.width, height: rect.height };
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return () => observer.disconnect();
  }, [render, user]);

  // ---------- Coordinates ----------

  /** Screen position (relative to the canvas) to board position. */
  const toBoard = (sx, sy) => {
    const { x, y, zoom } = camRef.current;
    return [sx / zoom + x, sy / zoom + y];
  };
  /** Board position to screen position, for overlays positioned by React. */
  const toScreen = (bx, by) => [(bx - cam.x) * cam.zoom, (by - cam.y) * cam.zoom];

  /** Zooms by a factor, keeping the board point under (sx, sy) still. */
  const zoomAt = useCallback(
    (factor, sx, sy) => {
      setCam((c) => {
        const zoom = clampZoom(c.zoom * factor);
        const bx = sx / c.zoom + c.x;
        const by = sy / c.zoom + c.y;
        return { zoom, x: bx - sx / zoom, y: by - sy / zoom };
      });
    },
    [setCam],
  );

  const zoomAtCenter = useCallback(
    (factor) => zoomAt(factor, sizeRef.current.width / 2, sizeRef.current.height / 2),
    [zoomAt],
  );

  // Scroll to move around the board in x and y; Ctrl/Cmd + scroll (or pinch) to zoom.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - rect.left, e.clientY - rect.top);
        return;
      }
      const scale = e.deltaMode === 1 ? 16 : 1; // lines vs pixels
      let dx = e.deltaX * scale;
      let dy = e.deltaY * scale;
      if (e.shiftKey && dx === 0) [dx, dy] = [dy, 0]; // Shift + wheel scrolls sideways
      setCam((c) => ({ ...c, x: c.x + dx / c.zoom, y: c.y + dy / c.zoom }));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [zoomAt, setCam, user]);

  // ---------- Presence (cursor, in-progress stroke, laser) ----------

  const presenceRef = useRef({ pending: null, frame: 0 });
  const sharePresence = useCallback(
    (fields) => {
      const awareness = room?.provider.awareness;
      if (!awareness) return;
      const p = presenceRef.current;
      p.pending = { ...p.pending, ...fields };
      if (p.frame) return;
      // Send at most once per animation frame.
      p.frame = requestAnimationFrame(() => {
        p.frame = 0;
        const current = awareness.getLocalState() || {};
        awareness.setLocalState({ ...current, ...p.pending });
        p.pending = null;
      });
    },
    [room],
  );

  // Our cursor is shared wherever the pointer is on the board, including over the toolbar,
  // panels and text boxes, so others do not lose it. Hidden only when it leaves the board.
  const pointerRef = useRef(null); // last pointer position relative to the canvas, in px
  const shareCursor = useCallback(() => {
    const at = pointerRef.current;
    if (!at) return sharePresence({ cursor: null });
    const { x, y, zoom } = camRef.current;
    sharePresence({ cursor: { x: round(at[0] / zoom + x), y: round(at[1] / zoom + y) } });
  }, [sharePresence]);
  const onBoardPointerMove = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerRef.current = [e.clientX - rect.left, e.clientY - rect.top];
    shareCursor();
  };
  const onBoardPointerLeave = () => {
    pointerRef.current = null;
    shareCursor();
  };
  // Panning, scrolling or zooming moves the board under a still pointer: keep peers in step.
  useEffect(() => {
    if (pointerRef.current) shareCursor();
  }, [cam, shareCursor]);

  // While our laser trail is fading, keep drawing frames and keep peers updated.
  useEffect(() => {
    sceneRef.current.onLaserFrame = () => {
      const points = laserRef.current;
      sharePresence({ laser: points.length ? { now: now(), points } : null });
      if (points.length) requestRender();
    };
  }, [requestRender, sharePresence]);

  // Peers' laser trails fade on our screen too.
  useEffect(() => {
    if (!peers.some((p) => p.laser?.points?.length)) return;
    let frame = requestAnimationFrame(function loop() {
      requestRender();
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [peers, requestRender]);

  // ---------- Editing ----------

  const commitEditor = () => {
    const ed = editorRef.current;
    setEditor(null); // clears the ref at once, so a blur right after Enter does not commit twice
    if (!ed || !room) return;
    if (ed.editingId) {
      const mark = liveMarks.find((m) => m.id === ed.editingId);
      if (mark?.tool === 'node') {
        setSelectedId(mark.id);
        setToolState('select');
      }
      if (!mark || (mark.text || '') === ed.value) {
        // A brand-new node left empty is removed again.
        if (mark?.tool === 'node' && !ed.value.trim()) {
          addEvent(room, {
            id: randomId(),
            author: user.id,
            tool: 'eraser',
            ts: now(),
            targets: [mark.id],
          });
          setSelectedId(mark.parent || null);
        }
        return;
      }
      if ((mark.tool === 'text' || mark.tool === 'node') && !ed.value.trim()) {
        if (mark.tool === 'node') setSelectedId(mark.parent || null);
        addEvent(room, {
          id: randomId(),
          author: user.id,
          tool: 'eraser',
          ts: now(),
          targets: [mark.id],
        });
      } else {
        addEvent(room, {
          id: randomId(),
          author: user.id,
          tool: 'update',
          ts: now(),
          targets: [mark.id],
          props: { text: ed.value },
        });
      }
      return;
    }
    if (!ed.value.trim()) return; // an empty new note or text adds nothing
    addEvent(
      room,
      parseEvent({
        id: randomId(),
        author: user.id,
        tool: ed.kind,
        color: ed.kind === 'sticky' && color === INK_COLORS[0] ? STICKY_DEFAULT : color,
        width,
        ts: now(),
        points: [[round(ed.x), round(ed.y)]],
        text: ed.value,
        // A note added with "+" keeps the colour and group of the note it was added from.
        ...(ed.color ? { color: ed.color } : {}),
        ...(ed.group ? { group: ed.group } : {}),
      }),
    );
  };

  /**
   * Adds a mind map node. With a parent it becomes that node's child; without one it is
   * the centre of a new map at the given point. Opens the editor on it straight away.
   */
  const addNode = (parent, at) => {
    if (!room) return;
    const id = randomId();
    addEvent(
      room,
      parseEvent({
        id,
        author: user.id,
        tool: 'node',
        color: nodeColor(parent),
        width: 2,
        ts: now(),
        points: [parent ? parent.points[0] : [round(at[0]), round(at[1])]],
        text: '',
        ...(parent ? { parent: parent.id } : {}),
        ...(parent?.group ? { group: parent.group } : {}),
      }),
    );
    setSelectedId(id);
    setToolState('select');
    setEditor({ kind: 'node', editingId: id, value: '' });
  };

  /** Centre nodes use the current ink; each first-level branch gets its own colour. */
  const nodeColor = (parent) => {
    if (!parent) return color === INK_COLORS[0] ? '#4f46e5' : color;
    if (parent.parent) return parent.color;
    const siblings = liveMarks.filter((m) => m.parent === parent.id).length;
    return BRANCH_COLORS[siblings % BRANCH_COLORS.length];
  };

  /** True when a w × h box centred on (cx, cy) would overlap a shape, note or node. */
  const blocked = (cx, cy, w, h) => {
    const corners = [
      [cx, cy],
      [cx - w / 2, cy - h / 2],
      [cx + w / 2, cy - h / 2],
      [cx - w / 2, cy + h / 2],
      [cx + w / 2, cy + h / 2],
    ];
    return corners.some((p) => attachTarget(liveMarks, p));
  };

  /** Adds a node next to a mind map node: a child, or a sibling under the same parent. */
  const addBranch = (node, kind) => {
    commitEditor();
    const parent = kind === 'sibling' ? liveMarks.find((m) => m.id === node.parent) : null;
    addNode(parent || node);
  };

  /**
   * Adds a flowchart step below (or to the right of) a shape, joined to it by an arrow,
   * and opens its label. Both go in as one change, so one undo removes them.
   */
  const addStep = (shape, dir) => {
    if (!room) return;
    commitEditor();
    const box = bounds(shape);
    const { width: w, height: h, gap } = STEP;
    let cx = dir === 'right' ? box.x + box.width + gap + w / 2 : box.x + box.width / 2;
    let cy = dir === 'right' ? box.y + box.height / 2 : box.y + box.height + gap + h / 2;
    // Never drop the new step on top of an old one: slide along until there is room.
    for (let i = 0; i < 10 && blocked(cx, cy, w, h); i++) {
      if (dir === 'right') cy += h + 30;
      else cx += w + 40;
    }
    const t = now();
    const step = parseEvent({
      id: randomId(),
      author: user.id,
      tool: 'rect',
      color: shape.color,
      width: shape.width,
      ts: t,
      ...(shape.group ? { group: shape.group } : {}),
      points: [
        [round(cx - w / 2), round(cy - h / 2)],
        [round(cx + w / 2), round(cy + h / 2)],
      ],
    });
    const arrow = parseEvent({
      id: randomId(),
      author: user.id,
      tool: 'arrow',
      color: shape.color,
      width: 2,
      ts: t + 1,
      points: [
        [round(box.x + box.width / 2), round(box.y + box.height / 2)],
        [round(cx), round(cy)],
      ],
      from: shape.id,
      to: step.id,
      ...(shape.group ? { group: shape.group } : {}),
    });
    addEvents(room, [step, arrow]);
    setSelectedId(step.id);
    setToolState('select');
    setEditor({
      kind: 'label',
      editingId: step.id,
      value: '',
      x: step.points[0][0],
      y: step.points[0][1],
      color: step.color,
      width: step.width,
    });
  };

  /** Opens a new sticky note under another one, in the same colour, ready to type in. */
  const addNoteBelow = (note) => {
    commitEditor();
    const [x] = note.points[0];
    let y = note.points[0][1] + STICKY_SIZE + NOTE_GAP;
    const half = STICKY_SIZE / 2;
    for (let i = 0; i < 10 && blocked(x + half, y + half, STICKY_SIZE, STICKY_SIZE); i++) {
      y += STICKY_SIZE + NOTE_GAP;
    }
    setSelectedId(null);
    setToolState('select');
    setEditor({ kind: 'sticky', x, y, value: '', color: note.color, group: note.group });
  };

  const viewCentre = () => {
    const { width: w, height: h } = sizeRef.current;
    return toBoard(w / 2, h / 2);
  };

  const insertTemplate = (kind) => {
    if (!room) return;
    commitEditor();
    // Put it in free space near the middle of the view, never on top of existing work.
    const { events: added, box } = placeTemplate(kind, viewCentre(), liveMarks, user.id, now());
    addEvents(room, added);
    setSelectedId(added[0].id); // selects the whole template, ready to drag
    setToolState('select');
    // If the free space is off screen, bring it into view.
    const { x, y, zoom } = camRef.current;
    const { width: w, height: h } = sizeRef.current;
    const inView =
      box.x >= x &&
      box.y >= y &&
      box.x + box.width <= x + w / zoom &&
      box.y + box.height <= y + h / zoom;
    if (!inView) {
      setCam({
        zoom,
        x: box.x + box.width / 2 - w / 2 / zoom,
        y: box.y + box.height / 2 - h / 2 / zoom,
      });
    }
  };

  // A copy of a template starts empty: add its layout once synced (see lib/templateSeed.js).
  const boardReady = Boolean(room && user) && !readOnly && status === 'connected' && synced;
  const boardEmpty = events.length === 0;
  useEffect(() => {
    if (!boardReady || !boardEmpty) return;
    const template = takeSeed(roomId, 'board');
    if (template) insertTemplate(template.content.board);
    // insertTemplate is rebuilt every render; the seed is used once, so it is not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardReady, boardEmpty, roomId]);

  /** Takes the selected group apart, so each piece can be moved on its own. */
  const ungroupSelected = () => {
    if (selectedMarks.length < 2) return;
    addEvent(room, {
      id: randomId(),
      author: user.id,
      tool: 'update',
      ts: now(),
      targets: selectedMarks.map((m) => m.id),
      props: { group: '' },
    });
  };

  const setTool = (t) => {
    commitEditor();
    if (t !== 'select') setSelectedId(null);
    setToolState(t);
  };

  const updateSelected = (props) => {
    if (!selected) return;
    addEvent(room, {
      id: randomId(),
      author: user.id,
      tool: 'update',
      ts: now(),
      targets: selectedMarks.map((m) => m.id),
      props,
    });
  };

  const deleteSelected = () => {
    if (!selected) return;
    addEvent(room, {
      id: randomId(),
      author: user.id,
      tool: 'eraser',
      ts: now(),
      targets: selectedMarks.map((m) => m.id),
    });
    setSelectedId(null);
  };

  // ---------- Pointer input ----------

  const pointFrom = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const [x, y] = toBoard(e.clientX - rect.left, e.clientY - rect.top);
    const pressure = e.pointerType === 'pen' ? round(e.pressure || 0.5) : 0.5;
    return [round(x), round(y), pressure];
  };

  const eraseAt = (point) => {
    const radius = ERASER_RADIUS / camRef.current.zoom;
    for (const m of liveMarks) {
      if (hitTest(m, point, radius)) eraseRef.current.add(m.id);
    }
  };

  const onPointerDown = (e) => {
    if (!room) return;
    // View-only visitors can look around but not draw: every drag pans.
    const wantsPan =
      e.button === 1 ||
      spaceHeld ||
      tool === 'pan' ||
      ((mode === 'replay' || readOnly) && e.button === 0);
    if (wantsPan) {
      e.preventDefault();
      canvasRef.current.setPointerCapture(e.pointerId);
      panRef.current = { x: e.clientX, y: e.clientY, cam: camRef.current };
      setPanning(true);
      return;
    }
    if (mode !== 'live' || e.button !== 0) return;
    const point = pointFrom(e);

    if (tool === 'node') {
      e.preventDefault();
      commitEditor();
      // On an existing node, branch off it; on empty board, start a new map.
      const zoom = camRef.current.zoom;
      const onNode = [...liveMarks]
        .reverse()
        .find((m) => m.tool === 'node' && picks(m, point, zoom));
      addNode(onNode || null, point);
      return;
    }

    if (tool === 'text' || tool === 'sticky') {
      e.preventDefault(); // keep focus on the editor we are about to open
      commitEditor();
      const at = tool === 'sticky' ? [point[0] - STICKY_SIZE / 2, point[1] - 30] : point;
      setEditor({ kind: tool, x: at[0], y: at[1], value: '' });
      return;
    }

    canvasRef.current.setPointerCapture(e.pointerId);
    if (tool === 'select') {
      const zoom = camRef.current.zoom;
      const hit = [...liveMarks].reverse().find((m) => picks(m, point, zoom));
      // Alt + click picks one piece of a group on its own.
      const solo = e.altKey;
      setSelectedId(hit?.id ?? null, solo);
      const grouped = hit?.group && !solo;
      const laidOut = hit?.tool === 'node' && hit.parent; // placed by the map layout
      if (hit && (grouped || !laidOut)) {
        const ids = grouped
          ? liveMarks.filter((m) => m.group === hit.group).map((m) => m.id)
          : [hit.id];
        dragRef.current = { ids: new Set(ids), start: point, dx: 0, dy: 0 };
        setDragging(true);
      }
    } else if (tool === 'eraser') {
      eraseRef.current = new Set();
      eraseAt(point);
    } else if (tool === 'laser') {
      laserRef.current.push([point[0], point[1], now()]);
    } else {
      draftRef.current = {
        id: randomId(),
        author: user.id,
        tool,
        color,
        width,
        ts: now(),
        duration: 0,
        points: tool === 'pen' ? [point] : [point.slice(0, 2), point.slice(0, 2)],
      };
    }
    requestRender();
  };

  const onPointerMove = (e) => {
    if (panRef.current) {
      const { x, y, cam: start } = panRef.current;
      setCam({
        ...start,
        x: start.x - (e.clientX - x) / start.zoom,
        y: start.y - (e.clientY - y) / start.zoom,
      });
      return;
    }
    const point = pointFrom(e);
    const draft = draftRef.current;
    if (draft) {
      if (draft.tool === 'pen') {
        // Use every sample the browser collected since the last event, for smooth lines.
        const samples = e.nativeEvent.getCoalescedEvents?.() || [e.nativeEvent];
        for (const s of samples) draft.points.push(pointFrom(s));
      } else {
        draft.points[1] = point.slice(0, 2);
      }
      sharePresence({ draft: { ...draft, points: [...draft.points] } });
      requestRender();
      return;
    }
    if (dragRef.current) {
      dragRef.current.dx = round(point[0] - dragRef.current.start[0]);
      dragRef.current.dy = round(point[1] - dragRef.current.start[1]);
      requestRender();
    } else if (eraseRef.current) {
      eraseAt(point);
      requestRender();
    } else if (tool === 'laser' && e.buttons === 1) {
      laserRef.current.push([point[0], point[1], now()]);
      requestRender();
    }
  };

  const onPointerUp = () => {
    if (panRef.current) {
      panRef.current = null;
      setPanning(false);
      return;
    }
    const draft = draftRef.current;
    draftRef.current = null;
    if (draft) {
      const [a, b] = draft.points;
      const tooSmall = SHAPE_TOOLS.has(draft.tool) && Math.hypot(b[0] - a[0], b[1] - a[1]) < 3;
      if (!tooSmall) {
        draft.duration = now() - draft.ts;
        if (draft.tool === 'arrow' || draft.tool === 'line') {
          const from = attachTarget(liveMarks, a);
          const to = attachTarget(liveMarks, b);
          if (from) draft.from = from.id;
          if (to && to.id !== from?.id) draft.to = to.id;
        }
        addEvent(room, parseEvent(draft));
      }
      sharePresence({ draft: null });
    }
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag) setDragging(false);
    if (drag && (drag.dx || drag.dy)) {
      addEvent(room, {
        id: randomId(),
        author: user.id,
        tool: 'update',
        ts: now(),
        targets: [...drag.ids],
        props: { move: [drag.dx, drag.dy] },
      });
    }
    const erased = eraseRef.current;
    eraseRef.current = null;
    if (erased?.size) {
      addEvent(room, {
        id: randomId(),
        author: user.id,
        tool: 'eraser',
        ts: now(),
        targets: [...erased],
      });
    }
    requestRender();
  };

  // Double-click text or a sticky note to edit it.
  const onDoubleClick = (e) => {
    if (mode !== 'live' || tool !== 'select' || readOnly) return;
    const point = pointFrom(e);
    const zoom = camRef.current.zoom;
    const hit = [...liveMarks]
      .reverse()
      .find(
        (m) =>
          (m.tool === 'text' || m.tool === 'sticky' || m.tool === 'node' || LABELLED.has(m.tool)) &&
          picks(m, point, zoom),
      );
    if (!hit) return;
    setSelectedId(hit.id);
    setEditor({
      kind: LABELLED.has(hit.tool) ? 'label' : hit.tool,
      x: hit.points[0][0],
      y: hit.points[0][1],
      value: hit.text || '',
      editingId: hit.id,
      color: hit.color,
      width: hit.width,
    });
  };

  const undo = useCallback(() => room?.undoManager.undo(), [room]);
  const redo = useCallback(() => room?.undoManager.redo(), [room]);

  // Keyboard shortcuts, ignored while typing. The handler reads the latest values from a ref.
  const keyRef = useRef({});
  useEffect(() => {
    keyRef.current = {
      undo,
      redo,
      mode,
      selected,
      deleteSelected,
      setTool,
      zoomAtCenter,
      setCam,
      addNode,
      viewCentre,
      liveMarks,
      readOnly,
    };
  });
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      const k = keyRef.current;
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const viewing =
        key === ' ' || key === 'escape' || (mod && ['0', '=', '+', '-'].includes(key));
      if (k.readOnly && !viewing) return; // view only: no drawing or editing shortcuts
      if (key === ' ') {
        e.preventDefault();
        setSpaceHeld(true);
      } else if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) k.redo();
        else k.undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        k.redo();
      } else if (mod && key === '0') {
        e.preventDefault();
        k.setCam({ x: 0, y: 0, zoom: 1 });
      } else if (mod && (key === '=' || key === '+')) {
        e.preventDefault();
        k.zoomAtCenter(1.2);
      } else if (mod && key === '-') {
        e.preventDefault();
        k.zoomAtCenter(1 / 1.2);
      } else if ((key === 'delete' || key === 'backspace') && k.selected) {
        e.preventDefault();
        k.deleteSelected();
      } else if (key === 'tab' && k.selected?.tool === 'node' && k.mode === 'live') {
        e.preventDefault();
        k.addNode(k.selected);
      } else if (key === 'enter' && k.selected?.tool === 'node' && k.mode === 'live') {
        e.preventDefault();
        const parent = k.liveMarks.find((m) => m.id === k.selected.parent);
        k.addNode(parent || k.selected);
      } else if (key === 'm' && !mod && k.mode === 'live') {
        e.preventDefault(); // so the M is not typed into the new node
        k.addNode(null, k.viewCentre());
      } else if (key === 'escape') {
        setSelectedId(null);
      } else if (!mod && !e.altKey && SHORTCUTS[key] && k.mode === 'live') {
        k.setTool(SHORTCUTS[key]);
      }
    };
    const onKeyUp = (e) => e.key === ' ' && setSpaceHeld(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // ---------- Replay ----------

  const startReplay = () => {
    commitEditor();
    setSelectedId(null);
    setMode('replay');
    setTime(timeline.start);
    setSpeed(1);
    setPlaying(true);
  };

  const exitReplay = () => {
    setPlaying(false);
    setMode('live');
  };

  useEffect(() => {
    if (mode !== 'replay' || !playing) return;
    let last = performance.now();
    let frame;
    const tick = (t) => {
      const next = Math.min(timeRef.current + (t - last) * speed, timeline.end);
      last = t;
      setTime(next);
      if (next >= timeline.end) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode, playing, speed, timeline.end, setTime]);

  // ---------- Sharing ----------

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      window.prompt('Copy this link to invite someone', window.location.href);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // The first time someone opens a board, once they have a name and the board is live.
  useFirstTour('board', Boolean(user) && status === 'connected' && synced && mode === 'live');

  // ---------- Layout ----------

  if (!identityLoaded) return <BoardSkeleton />;
  if (status === 'invalid') return <PrivateNotice what="board" reason="invalid" />;
  if (status === 'denied') return <PrivateNotice what="board" />;

  let cursorClass = 'cursor-crosshair';
  if (panning) cursorClass = 'cursor-grabbing';
  else if (spaceHeld || tool === 'pan' || mode === 'replay' || readOnly)
    cursorClass = 'cursor-grab';
  else if (tool === 'select') cursorClass = 'cursor-default';
  else if (tool === 'text' || tool === 'sticky') cursorClass = 'cursor-text';

  // "+" buttons beside the selected node, flowchart shape or sticky note, so a map, a
  // flowchart or a pros and cons list can be grown with the mouse or a finger, not only keys.
  const addButtons = [];
  if (mode === 'live' && selected && !readOnly && !editor && !dragging && !panning) {
    const box = bounds(selected);
    const [bx, by] = toScreen(box.x, box.y);
    const bw = box.width * cam.zoom;
    const bh = box.height * cam.zoom;
    const right = [bx + bw + 18, by + bh / 2];
    const below = [bx + bw / 2, by + bh + 18];
    if (selected.tool === 'node') {
      addButtons.push({
        id: 'child',
        at: right,
        tip: 'Add a branch (Tab)',
        run: () => addBranch(selected, 'child'),
      });
      if (selected.parent) {
        addButtons.push({
          id: 'sibling',
          at: below,
          tip: 'Add an idea at this level (Enter)',
          run: () => addBranch(selected, 'sibling'),
        });
      }
    } else if (LABELLED.has(selected.tool)) {
      addButtons.push(
        {
          id: 'step-right',
          at: right,
          tip: 'Add a step to the right',
          run: () => addStep(selected, 'right'),
        },
        {
          id: 'step-below',
          at: below,
          tip: 'Add a step below',
          run: () => addStep(selected, 'down'),
        },
      );
    } else if (selected.tool === 'sticky') {
      addButtons.push({
        id: 'note-below',
        at: below,
        tip: 'Add a note below',
        run: () => addNoteBelow(selected),
      });
    }
  }

  const connected = status === 'connected' && synced;
  const editorScreen = editor?.x !== undefined ? toScreen(editor.x, editor.y) : null;
  // Node and label editors sit on the mark they edit, wherever the layout put it.
  const editedMark = editor?.editingId ? liveMarks.find((m) => m.id === editor.editingId) : null;
  let editedBox = null;
  let editedFont = 16;
  if (editedMark && (editor.kind === 'node' || editor.kind === 'label')) {
    const box = bounds(editedMark);
    const [sx, sy] = toScreen(box.x, box.y);
    editedBox = [sx, sy, box.width * cam.zoom, box.height * cam.zoom];
    if (editedMark.tool === 'node') editedFont = editedMark.parent ? 15 : 18;
  }
  const editorColor = editor?.color || color;
  const editorWidth = editor?.width || width;
  const stickyColor = editor?.color
    ? editor.color
    : color === INK_COLORS[0]
      ? STICKY_DEFAULT
      : color;

  // overflow-clip (not hidden) so focus or tooltips can never scroll the board sideways.
  return (
    <div
      className="relative h-dvh w-full overflow-clip bg-cream select-none"
      onPointerMove={onBoardPointerMove}
      onPointerLeave={onBoardPointerLeave}
    >
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full touch-none ${cursorClass}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
        data-testid="board-canvas"
        data-event-count={events.length}
        data-mark-count={liveMarks.length}
        data-cam={`${Math.round(cam.x)},${Math.round(cam.y)},${cam.zoom.toFixed(2)}`}
        aria-label="Whiteboard"
      />

      {editor && editor.kind === 'text' && (
        <textarea
          autoFocus
          value={editor.value}
          onChange={(e) => setEditor({ ...editor, value: e.target.value })}
          onBlur={commitEditor}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              commitEditor();
            } else if (e.key === 'Escape') {
              setEditor(null);
            }
          }}
          data-testid="text-input"
          placeholder="Type, then Enter"
          rows={Math.max(1, editor.value.split('\n').length)}
          className="absolute z-10 resize-none border-0 bg-transparent p-0 leading-[1.25] outline-none"
          style={{
            left: editorScreen[0],
            top: editorScreen[1],
            right: 16,
            color: editorColor,
            fontSize: textSize(editorWidth) * cam.zoom,
          }}
        />
      )}

      {editor && (editor.kind === 'node' || editor.kind === 'label') && editedBox && (
        <textarea
          autoFocus
          value={editor.value}
          onChange={(e) => setEditor({ ...editor, value: e.target.value })}
          onBlur={commitEditor}
          onKeyDown={(e) => {
            if (e.key === 'Tab' && editor.kind === 'node') {
              // Finish this node and branch straight off it.
              e.preventDefault();
              const node = liveMarks.find((m) => m.id === editor.editingId);
              commitEditor();
              if (node && editor.value.trim()) addNode({ ...node, text: editor.value });
            } else if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
              e.preventDefault();
              commitEditor();
            }
          }}
          data-testid="node-input"
          placeholder={editor.kind === 'node' ? 'Idea' : 'Label'}
          rows={Math.max(1, editor.value.split('\n').length)}
          className="absolute z-10 resize-none overflow-hidden rounded-lg border-0 bg-white/90 text-center font-medium text-stone-800 shadow-md outline-none ring-2 ring-indigo-400"
          style={{
            left: editedBox[0],
            top: editedBox[1] + editedBox[3] / 2 - (editedFont * cam.zoom * 1.6) / 2,
            width: Math.max(editedBox[2], 140 * cam.zoom),
            fontSize: editedFont * cam.zoom,
            lineHeight: 1.3,
            padding: `${2 * cam.zoom}px ${8 * cam.zoom}px`,
          }}
        />
      )}

      {editor && editor.kind === 'sticky' && (
        <textarea
          autoFocus
          value={editor.value}
          onChange={(e) => setEditor({ ...editor, value: e.target.value })}
          onBlur={commitEditor}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
              e.preventDefault();
              commitEditor();
            }
          }}
          data-testid="sticky-input"
          placeholder="Write a note…"
          className="absolute z-10 resize-none rounded-md border-0 text-stone-800 shadow-lg outline-none ring-2 ring-indigo-400"
          style={{
            left: editorScreen[0],
            top: editorScreen[1],
            width: STICKY_SIZE * cam.zoom,
            height: STICKY_SIZE * cam.zoom,
            padding: `${16 * cam.zoom}px ${14 * cam.zoom}px`,
            fontSize: 16 * cam.zoom,
            lineHeight: 1.25,
            background: '#fffaf0',
            borderTop: `${6 * cam.zoom}px solid ${stickyColor}`,
          }}
        />
      )}

      {mode === 'live' &&
        room &&
        synced &&
        user &&
        !readOnly &&
        liveMarks.length === 0 &&
        !editor && <EmptyBoardHint />}

      {addButtons.map((b) => (
        <div
          key={b.id}
          className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
          style={{ left: b.at[0], top: b.at[1] }}
        >
          <button
            type="button"
            onClick={b.run}
            aria-label={b.tip}
            data-tip={b.tip}
            data-testid={`add-${b.id}`}
            className="tip grid h-7 w-7 place-items-center rounded-full border border-line bg-paper text-primary shadow-card transition hover:scale-110 hover:bg-primary hover:text-white"
          >
            <Plus size={16} strokeWidth={2.4} />
          </button>
        </div>
      ))}

      {/* Other people's cursors. One that is outside our view is pinned to the nearest edge,
          faded, so it is never simply gone. */}
      {mode === 'live' &&
        peers.map((p) => {
          if (!p.cursor) return null;
          const [px, py] = toScreen(p.cursor.x, p.cursor.y);
          const vw = window.innerWidth; // the board fills the window
          const vh = window.innerHeight;
          const sx = vw ? Math.min(Math.max(px, 4), vw - 24) : px;
          const sy = vh ? Math.min(Math.max(py, 4), vh - 40) : py;
          const away = sx !== px || sy !== py;
          return (
            <div
              key={p.clientId}
              className={`pointer-events-none absolute left-0 top-0 z-40 transition-transform duration-75 ease-linear ${
                away ? 'opacity-60' : ''
              }`}
              style={{ transform: `translate(${sx}px, ${sy}px)` }}
              data-testid="peer-cursor"
              data-away={away || undefined}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M2 2l5 14 2-6 6-2z" fill={p.user.color} stroke="white" strokeWidth="1.5" />
              </svg>
              <span
                className="-mt-1 ml-3 flex items-center gap-1 whitespace-nowrap rounded-pill border-2 border-paper py-0.5 pl-0.5 pr-2 text-12 font-semibold text-white shadow-card"
                style={{ background: p.user.color }}
              >
                <Avatar user={p.user} className="h-5 w-5 text-[10px] ring-1 ring-white/70" />
                {p.user.name}
              </span>
            </div>
          );
        })}

      <TopBar
        user={user}
        peers={peers}
        connected={connected}
        mode={mode}
        canReplay={events.length > 0}
        onToggleReplay={mode === 'live' ? startReplay : exitReplay}
        onShare={share}
        copied={copied}
        saved={saved}
        onSave={saveBoard}
        onEditMe={user && !isMember ? () => setEditingMe(true) : undefined}
      />

      {saveError && (
        <p
          className="absolute left-1/2 top-20 z-40 flex -translate-x-1/2 items-center gap-2 rounded-pill bg-red-50 py-1.5 pl-3 pr-1.5 text-12 font-medium text-red-700 shadow-card"
          role="alert"
          data-testid="board-save-error"
        >
          <span>
            Could not save this board to your account: {saveError} Use &ldquo;Save to my
            boards&rdquo; to try again.
          </span>
          <button
            type="button"
            onClick={() => setSaveError(null)}
            aria-label="Dismiss"
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-red-100"
          >
            ×
          </button>
        </p>
      )}

      {slow && (
        <p
          className="pointer-events-none absolute left-1/2 top-20 z-30 -translate-x-1/2 rounded-pill bg-amber-50 px-3 py-1.5 text-12 font-medium text-amber-800 shadow-card"
          role="status"
          data-testid="board-slow"
        >
          {SLOW_MESSAGE}
        </p>
      )}

      {mode === 'live' && selected && !readOnly && (
        <PropertiesPanel
          key={selected.id}
          mark={selected}
          groupSize={selectedMarks.length}
          onUngroup={ungroupSelected}
          onChange={updateSelected}
          onFront={() => updateSelected({ z: layerRange(liveMarks).max + 1 })}
          onBack={() => updateSelected({ z: layerRange(liveMarks).min - 1 })}
          onDelete={deleteSelected}
          onClose={() => setSelectedId(null)}
        />
      )}

      {/* Tools: a bar along the bottom on small screens, a rail on the left on larger ones.
          In replay the timeline takes the bottom. */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-center p-4 ${
          mode === 'live'
            ? 'rail:inset-x-auto rail:bottom-auto rail:left-0 rail:top-1/2 rail:-translate-y-1/2'
            : ''
        }`}
      >
        <div className="pointer-events-auto">
          {mode === 'live' && readOnly ? (
            <p
              className="rounded-card border border-line bg-paper px-4 py-2.5 text-14 font-medium text-ink-soft shadow-float"
              data-testid="view-only"
            >
              View only · drag to look around, or press Replay
            </p>
          ) : mode === 'live' ? (
            <Toolbar
              tool={tool}
              setTool={setTool}
              color={color}
              setColor={setColor}
              width={width}
              setWidth={setWidth}
              onUndo={undo}
              onRedo={redo}
              canUndo={canUndo}
              canRedo={canRedo}
              disabled={!room}
              onTemplate={insertTemplate}
            />
          ) : (
            <ReplayBar
              start={timeline.start}
              end={timeline.end}
              time={time}
              setTime={setTime}
              playing={playing}
              setPlaying={setPlaying}
              speed={speed}
              setSpeed={setSpeed}
              onExit={exitReplay}
            />
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 right-4 z-30 hidden lg:block">
        <ZoomControls
          zoom={cam.zoom}
          onZoomIn={() => zoomAtCenter(1.2)}
          onZoomOut={() => zoomAtCenter(1 / 1.2)}
          onReset={() => setCam({ x: 0, y: 0, zoom: 1 })}
        />
      </div>

      {mode === 'replay' && (
        <div className="pointer-events-none absolute left-1/2 top-20 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-pill bg-ink/85 px-3 py-1.5 text-12 font-medium text-white shadow-card backdrop-blur">
          <span
            className="h-1.5 w-1.5 rounded-full bg-coral motion-safe:animate-pulse"
            aria-hidden="true"
          />
          Replaying the lesson
          <span className="hidden sm:inline">
            · drag to look around · long pauses are shortened
          </span>
        </div>
      )}

      {mode === 'live' && (
        <div className="hidden rail:block">
          <HelpButton placement="left" showShortcuts tour="board" />
        </div>
      )}

      {!user && <NamePrompt onSubmit={setName} />}
      {user && editingMe && !isMember && (
        <NamePrompt
          initialName={user.name}
          initialAvatar={user.avatar}
          color={user.color}
          onSubmit={(name, avatar) => {
            setName(name, avatar);
            setEditingMe(false);
          }}
          onCancel={() => setEditingMe(false)}
        />
      )}
    </div>
  );
}
