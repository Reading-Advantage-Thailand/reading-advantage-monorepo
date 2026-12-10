// Generated from typing-duel.css (the stylesheet text; installed once by installCss).
export default `/* Typing Duel: the top panel with the cue, and the letter tile tray. */
.apk3d-layer.td-game {
  overflow: hidden;
  overflow: clip;
}
.td-panel {
  position: absolute;
  z-index: 8;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: max(6px, env(safe-area-inset-top)) 10px 4px;
  overflow-x: hidden;
  overflow-y: auto;
  background: rgba(18, 26, 44, 0.78);
  color: #fff;
  /* A long cue scrolls by touch inside the panel. */
  pointer-events: auto;
  touch-action: pan-y;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.td-status {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-size: 13px;
  font-weight: 700;
}
.td-status button {
  min-width: var(--td-touch, 44px);
  min-height: var(--td-touch, 44px);
  pointer-events: auto;
}
.td-modes {
  display: inline-flex;
  gap: 6px;
  margin-left: auto;
}
.td-mode {
  background: #3b4560;
  color: #fff;
  box-shadow: none;
}
.td-mode.on {
  background: var(--gold, #ffd84a);
  color: #2b1d3a;
}
.td-courage {
  white-space: nowrap;
}
.td-cue {
  flex: none;
  font-size: clamp(20px, 5.4vw, 34px);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: 1px;
  overflow-wrap: anywhere;
}
.td-word {
  display: inline-block;
  margin-right: 0.3em;
  opacity: 0.55;
}
.td-word.current {
  opacity: 1;
}
.td-word.done {
  opacity: 0.4;
}
.td-ch {
  color: #fff;
}
.td-ch.key {
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
}
.td-ch.free {
  opacity: 0.7;
  text-decoration: none;
}
.td-ch.typed {
  color: #7be08a;
}
.td-cue.wrong .td-word.current .td-ch {
  color: #ffd84a;
}
.td-translation {
  flex: none;
  font-size: 15px;
  font-weight: 700;
  color: #cfe3ff;
}
.td-definition {
  flex: none;
  font-size: 13px;
  color: #b4c4dc;
}
.td-hint {
  flex: none;
  padding: 2px 8px;
  border-radius: 8px;
  background: #e0452f;
  font-size: 13px;
  font-weight: 700;
  align-self: flex-start;
}
.td-hint[hidden],
.td-definition[hidden] {
  display: none;
}
.td-tray {
  position: absolute;
  z-index: 8;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: repeat(var(--td-cols, 8), var(--td-tile, 40px));
  grid-auto-rows: var(--td-tile, 40px);
  justify-content: center;
  align-content: start;
  gap: var(--td-gap, 6px);
  padding: var(--td-pad, 14px);
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: rgba(18, 26, 44, 0.78);
  pointer-events: auto;
}
.td-tray[hidden] {
  display: none;
}
.td-tile {
  box-sizing: border-box;
  width: var(--td-tile, 40px);
  height: var(--td-tile, 40px);
  padding: 0;
  border: 2px solid #fff;
  border-radius: 10px;
  background: var(--gold, #ffd84a);
  color: #2b1d3a;
  font: 800 22px/1 var(--font, system-ui, sans-serif);
  text-transform: lowercase;
  touch-action: manipulation;
}
.td-tile.used {
  opacity: 0.3;
  border-style: dashed;
}

/* A landscape screen: the cue takes the left column and the status takes the right one, so the
   translation stays whole in the short top band. */
@media (orientation: landscape) {
  .td-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-auto-rows: min-content;
    align-content: start;
    column-gap: 12px;
  }
  .td-status {
    grid-column: 2;
    grid-row: 1 / span 4;
    align-self: start;
    justify-content: flex-end;
    max-width: 52vw;
  }
  .td-cue,
  .td-translation,
  .td-definition,
  .td-hint {
    grid-column: 1;
  }
  .td-cue {
    font-size: clamp(20px, 4.4vh, 34px);
  }
}
`;
