/** The 2D (Phaser) view kit: the shared camera, forge sheets, sprite actors, and HUD pieces. */
export {
  DIRECTION_NAMES_8,
  depthOf,
  directionRow,
  fitGameSize,
  project,
  type Point2D,
  type Projection2D,
} from './projection.js';
export {
  animationKeyOf,
  registerSheetAnimations,
  sheetBinding,
  sheetBindings,
  textureKeyOf,
  type SemanticBinding,
} from './sheets.js';
export { Actor2D, type Actor2DOptions } from './actor.js';
export { Figure2D, figureTexture, silhouetteCanvas, SPRITE_PPM, type FigureSource } from './figure.js';
export {
  banner,
  button,
  COLORS,
  FONT,
  popup,
  recolorTag,
  StatusBar2D,
  tag,
  text,
  WordPanel2D,
} from './hud2d.js';
export { Arena2D, type Arena2DOptions } from './arena.js';
export { Joystick2D, type Joystick2DOptions } from './joystick.js';
export {
  Card2D,
  readCanvasGeometry,
  type ArrangeLabels,
  type CanvasGeometry,
  type CardAction,
  type CardOption,
  type CardTarget,
  type Rect,
} from './card2d.js';
export { Board2D, type BoardCell, type Cell } from './board2d.js';
