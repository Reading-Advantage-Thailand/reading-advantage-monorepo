// Generated from typing-duel-2d.css (the stylesheet text; installed once by installCss).
export default `/* Typing Duel 2D: the DOM HUD over the live canvas. The kit styles are scoped to the 3D layer, so
   the panel buttons need their own look here. Sizes are CSS pixels, so a 44 px touch target stays
   at the composition minimum. */
.td-game {
  overflow: hidden;
}
.td-game .td-status button {
  box-sizing: border-box;
  padding: 4px 10px;
  border: 2px solid rgba(255, 255, 255, 0.75);
  border-radius: 22px;
  background: rgba(18, 26, 44, 0.88);
  color: #fff;
  font:
    700 15px/1 'Fredoka',
    'Mitr',
    'Noto Sans Thai',
    system-ui,
    sans-serif;
  cursor: pointer;
}
.td-game .td-status button.on {
  border-color: #ffd84a;
  background: #ffd84a;
  color: #2b1d3a;
}
.td-game .td-status button:focus-visible,
.td-game .td-tile:focus-visible {
  outline: 3px solid #ffd84a;
  outline-offset: 2px;
}
.td-game .td-tile {
  font-family: 'Fredoka', 'Mitr', system-ui, sans-serif;
  cursor: pointer;
}
`;
