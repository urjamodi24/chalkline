'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Circle,
  Diamond,
  Eraser,
  Hand,
  Minus,
  MousePointer2,
  Pencil,
  Redo2,
  Square,
  LayoutTemplate,
  Network,
  PanelBottom,
  PanelLeft,
  StickyNote,
  Type,
  Undo2,
  Zap,
} from 'lucide-react';
import { TEMPLATES } from '@/lib/templates';
import { useToolbarPlace } from '@/lib/toolbarPlace';

/** Ink colours in the colour popover. */
export const INK_COLORS = [
  '#1f1f1f',
  '#4f46e5',
  '#2e86ab',
  '#3bb273',
  '#f29e4c',
  '#e4572e',
  '#e84855',
  '#9b5de5',
];
/** Stroke widths: thin, medium, thick, extra thick. */
export const WIDTHS = [2, 4, 8, 12];

export const SHAPES = [
  { id: 'rect', label: 'Rectangle', key: 'R', Icon: Square },
  { id: 'ellipse', label: 'Ellipse', key: 'O', Icon: Circle },
  { id: 'diamond', label: 'Diamond', key: 'D', Icon: Diamond },
  { id: 'arrow', label: 'Arrow', key: 'A', Icon: ArrowUpRight },
  { id: 'line', label: 'Line', key: 'L', Icon: Minus },
];

/** Closes a popover when the user clicks outside it or presses Escape. */
function useDismiss(open, setOpen) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);
  return ref;
}

function ToolButton({ active, label, shortcut, onClick, children, testId, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-tip={shortcut ? `${label} · ${shortcut}` : label}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      aria-pressed={active}
      data-testid={testId}
      className={`tip rail:tip-right relative grid h-11 w-11 place-items-center rounded-control transition-colors duration-150 disabled:pointer-events-none disabled:opacity-30 ${
        active
          ? 'bg-primary text-white shadow-primary'
          : 'text-ink-soft hover:bg-stone-100 hover:text-ink'
      }`}
      {...rest}
    >
      {children}
    </button>
  );
}

function Cluster({ children, label, className = '' }) {
  return (
    <div
      className={`flex items-center gap-0.5 rail:flex-col ${className}`}
      role="group"
      aria-label={label}
    >
      {children}
    </div>
  );
}

function Divider({ className = '' }) {
  return (
    <div
      className={`mx-1.5 h-7 w-px shrink-0 bg-line rail:mx-0 rail:my-1.5 rail:h-px rail:w-7 ${className}`}
      aria-hidden="true"
    />
  );
}

/** Moves the toolbar between the bottom and the left side (tablets and computers only). */
function MoveToolbarButton() {
  const [place, setPlace] = useToolbarPlace();
  const side = place === 'side';
  return (
    <div className="hidden items-center md:flex rail:flex-col">
      <Divider />
      <ToolButton
        label={side ? 'Move toolbar to the bottom' : 'Move toolbar to the side'}
        onClick={() => setPlace(side ? 'bottom' : 'side')}
        testId="move-toolbar"
        data-place={place}
      >
        {side ? (
          <PanelBottom size={20} strokeWidth={1.8} />
        ) : (
          <PanelLeft size={20} strokeWidth={1.8} />
        )}
      </ToolButton>
    </div>
  );
}

/**
 * Opens above the bottom bar on small screens (fixed, so the scrolling bar can't clip it)
 * and beside the button on the left rail.
 */
function Popover({ children, className = '', end = false }) {
  return (
    <div
      className={`fixed bottom-24 left-1/2 z-40 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-card border border-line bg-paper p-2 shadow-float rail:absolute rail:left-full rail:ml-3 rail:max-w-none rail:translate-x-0 ${
        end ? 'rail:bottom-0' : 'rail:bottom-auto rail:top-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}

function ShapesButton({ tool, setTool }) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState('rect');
  const ref = useDismiss(open, setOpen);
  const current = SHAPES.find((s) => s.id === tool) || SHAPES.find((s) => s.id === last);
  const active = SHAPES.some((s) => s.id === tool);

  return (
    <div ref={ref} className="relative">
      <ToolButton
        active={active}
        label="Shapes"
        onClick={() => {
          if (!active) setTool(current.id);
          setOpen((o) => !o);
        }}
        testId="tool-shapes"
        aria-expanded={open}
      >
        <current.Icon size={22} strokeWidth={1.8} />
        <span className="absolute bottom-1 right-1 h-0 w-0 border-l-[4px] border-t-[4px] border-l-transparent border-t-current opacity-60" />
      </ToolButton>
      {open && (
        <Popover className="flex gap-1">
          {SHAPES.map(({ id, label, key, Icon }) => (
            <ToolButton
              key={id}
              active={tool === id}
              label={label}
              shortcut={key}
              testId={`tool-${id}`}
              onClick={() => {
                setTool(id);
                setLast(id);
                setOpen(false);
              }}
            >
              <Icon size={22} strokeWidth={1.8} />
            </ToolButton>
          ))}
        </Popover>
      )}
    </div>
  );
}

function TemplatesButton({ onTemplate }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, setOpen);
  return (
    <div ref={ref} className="relative">
      <ToolButton
        label="Templates"
        onClick={() => setOpen((o) => !o)}
        testId="templates"
        aria-expanded={open}
      >
        <LayoutTemplate size={22} strokeWidth={1.8} />
      </ToolButton>
      {open && (
        <Popover className="w-64">
          <p className="px-2 pb-1 pt-1 text-12 font-medium text-ink-muted">Add a template</p>
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onTemplate(t.id);
                setOpen(false);
              }}
              data-testid={`template-${t.id}`}
              className="block w-full rounded-control px-2 py-2 text-left hover:bg-stone-100"
            >
              <span className="block text-14 font-medium text-ink">{t.label}</span>
              <span className="block text-12 text-ink-muted">{t.hint}</span>
            </button>
          ))}
        </Popover>
      )}
    </div>
  );
}

function ColorButton({ color, setColor, width, setWidth }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, setOpen);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        data-tip="Colour and width"
        aria-label="Colour and width"
        aria-expanded={open}
        data-testid="color-button"
        className="tip rail:tip-right grid h-11 w-11 place-items-center rounded-control hover:bg-stone-100"
      >
        <span
          className="h-7 w-7 rounded-full shadow-inner ring-2 ring-white ring-offset-1 ring-offset-stone-300"
          style={{ background: color }}
        />
      </button>
      {open && (
        <Popover end className="w-56">
          <p className="px-1 pb-2 text-12 font-medium text-ink-muted">Colour</p>
          <div className="grid grid-cols-4 gap-2 px-1">
            {INK_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Colour ${c}`}
                aria-pressed={color === c}
                className={`h-9 w-9 rounded-full transition-transform hover:scale-110 ${
                  color === c ? 'ring-2 ring-primary ring-offset-2' : ''
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
          <p className="px-1 pb-2 pt-3 text-12 font-medium text-ink-muted">Stroke width</p>
          <div className="flex gap-1 px-1">
            {WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWidth(w)}
                aria-label={`Width ${w}`}
                aria-pressed={width === w}
                className={`grid h-9 flex-1 place-items-center rounded-lg ${
                  width === w ? 'bg-primary-tint ring-1 ring-primary/30' : 'hover:bg-stone-100'
                }`}
              >
                <span className="rounded-full bg-ink" style={{ width: w + 3, height: w + 3 }} />
              </button>
            ))}
          </div>
        </Popover>
      )}
    </div>
  );
}

export default function Toolbar({
  tool,
  setTool,
  color,
  setColor,
  width,
  setWidth,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  disabled,
  onTemplate,
}) {
  // On phones the bar scrolls sideways; fade the edge where more tools are hidden.
  const barRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const update = () => {
      // Only when the bar scrolls (phones); on the side rail open menus overflow on purpose.
      const scrollable =
        getComputedStyle(bar).overflowX !== 'visible' && bar.scrollWidth > bar.clientWidth + 1;
      setEdges({
        left: scrollable && bar.scrollLeft > 1,
        right: scrollable && bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 1,
      });
    };
    update();
    bar.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    return () => {
      bar.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, []);

  const simple = (id, label, key, Icon) => (
    <ToolButton
      active={tool === id}
      label={label}
      shortcut={key}
      testId={`tool-${id}`}
      onClick={() => setTool(id)}
    >
      <Icon size={22} strokeWidth={1.8} />
    </ToolButton>
  );

  // The fades sit over the bar rather than masking it, so open menus are never hidden.
  const fade = 'pointer-events-none absolute inset-y-px w-10 from-paper to-transparent';
  return (
    <div className="relative" data-more-left={edges.left} data-more-right={edges.right}>
      {edges.left && (
        <span className={`${fade} left-px z-10 rounded-l-card bg-gradient-to-r`} aria-hidden />
      )}
      {edges.right && (
        <span className={`${fade} right-px z-10 rounded-r-card bg-gradient-to-l`} aria-hidden />
      )}
      <div
        ref={barRef}
        className={`flex max-w-[calc(100vw-2rem)] items-center overflow-x-auto rounded-card border border-line bg-paper/95 p-1.5 shadow-float [scrollbar-width:none] rail:max-w-none rail:flex-col rail:overflow-visible rail:backdrop-blur ${
          disabled ? 'pointer-events-none opacity-40' : ''
        }`}
        role="toolbar"
        aria-label="Drawing tools"
      >
        <Cluster label="Navigate">
          {simple('select', 'Select', 'V', MousePointer2)}
          {simple('pan', 'Pan', 'H', Hand)}
        </Cluster>
        <Divider />
        <Cluster label="Draw">
          {simple('pen', 'Pen', 'P', Pencil)}
          {simple('eraser', 'Eraser', 'E', Eraser)}
          {simple('laser', 'Laser pointer', 'K', Zap)}
        </Cluster>
        <Divider />
        <Cluster label="Shapes and text">
          <ShapesButton tool={tool} setTool={setTool} />
          {simple('text', 'Text', 'T', Type)}
        </Cluster>
        <Divider />
        <Cluster label="Notes and diagrams">
          {simple('sticky', 'Sticky note', 'S', StickyNote)}
          {simple('node', 'Mind map node', 'N', Network)}
          <TemplatesButton onTemplate={onTemplate} />
        </Cluster>
        {/* On phones Undo, Redo and colour come first, so they are on screen without scrolling. */}
        <Divider className="max-md:-order-1" />
        <Cluster label="History and colour" className="max-md:-order-2">
          <ToolButton
            label="Undo"
            shortcut="Ctrl+Z"
            onClick={onUndo}
            disabled={!canUndo}
            testId="undo"
          >
            <Undo2 size={22} strokeWidth={1.8} />
          </ToolButton>
          <ToolButton
            label="Redo"
            shortcut="Ctrl+Shift+Z"
            onClick={onRedo}
            disabled={!canRedo}
            testId="redo"
          >
            <Redo2 size={22} strokeWidth={1.8} />
          </ToolButton>
          <ColorButton color={color} setColor={setColor} width={width} setWidth={setWidth} />
        </Cluster>
        <MoveToolbarButton />
      </div>
    </div>
  );
}
