import { SCREEN_W, SCREEN_H, BACKDROP_EDGE, TICK } from '../config.js';
import { mainMenu } from '../ui/menus.js';
import { Attract, darknessLevel } from './attract.js';

/** Rows darkened under the logo and over the prompt, so the text reads over the moving picture. */
const TOP_SHADE = 64;
const BOTTOM_SHADE = 28;

/**
 * The title screen. Any key opens the main menu. With content
 * `config.titleScene`, a level runs behind the logo, seen from a camera
 * flown along a path (scenes/attract.js); without it, or if that level
 * fails to build, the `title` picture.
 */
export class TitleScene {
  constructor(game) {
    this.game = game;
    this.time = 0;
  }

  enter() {
    const g = this.game;
    g.playMusic(g.registry.config.titleMusic ?? 'title');
    g.input.unlockPointer();
    this.attract = titleAttract(g);
  }

  update(dt, input) {
    this.time += dt;
    this.attract?.update(dt);
    if (!this.game.menu.active && this.time > 0.4 && (input.anyPressed || input.clicks.length)) {
      this.game.menu.open(mainMenu(this.game));
    }
  }

  /** Behind a menu, the flight goes on. */
  idle(dt) {
    this.attract?.update(dt);
  }

  render() {
    const g = this.game;
    const s = g.surface;
    const pal = g.palette;
    s.clear(0);
    const a = this.attract;
    if (a) {
      g.renderer.render(a.world, a.camera(g.loop.alpha * TICK), { skip: a.world.player });
      const dark = darknessLevel(a.darkness());
      if (dark > 0) s.shadeRect(s.left, 0, s.w, SCREEN_H, pal.colormap(dark));
      // A soft dark band under the logo and another along the bottom.
      for (let y = 0; y < TOP_SHADE; y++) {
        const k = Math.round(22 * (1 - y / TOP_SHADE) ** 1.5);
        if (k > 0) s.shadeRect(s.left, y, s.w, 1, pal.colormap(k));
      }
      for (let y = 0; y < BOTTOM_SHADE; y++) {
        const k = Math.round(16 * (y / BOTTOM_SHADE) ** 1.5);
        if (k > 0) s.shadeRect(s.left, SCREEN_H - BOTTOM_SHADE + y, s.w, 1, pal.colormap(k));
      }
      const logo = g.assets.image('title-logo');
      if (logo) s.blit(logo, (SCREEN_W - logo.width) >> 1, 4);
    } else {
      const img = g.assets.image('title');
      if (img) s.blitBackdrop(img, pal.colormap(BACKDROP_EDGE));
    }
    // Dim the picture behind the menu so the items stay readable.
    if (g.menu.active) s.shadeRect(s.left, 0, s.w, SCREEN_H, pal.colormap(g.menu.stack.length > 1 ? 20 : 12));
    if (!g.menu.active && Math.floor(this.time * 2) % 2 === 0) {
      const small = g.font('small');
      const text = g.registry.strings.pressAnyKey ?? 'PRESS ANY KEY';
      small?.draw(s, text, SCREEN_W / 2, SCREEN_H - 14, {
        align: 'center',
        remap: pal.tint('gray', 'glow-yellow'),
        shadow: 0,
      });
    }
  }
}

/**
 * The title's running level, built once and kept for the next visit to the
 * title (the flight carries on where it was). Null without `titleScene`, or
 * if it fails to build.
 */
function titleAttract(g) {
  const spec = g.registry.config.titleScene;
  if (!spec) return null;
  if (g.titleAttract === undefined) {
    try {
      g.titleAttract = new Attract({ registry: g.registry, assets: g.assets }, spec);
    } catch (e) {
      console.warn(`Title scene: ${e.message}`);
      g.titleAttract = null;
    }
  }
  return g.titleAttract;
}
