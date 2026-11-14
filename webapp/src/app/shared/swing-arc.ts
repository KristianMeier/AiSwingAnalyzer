/**
 * The landing page's one moving part: the path of the hands through a swing, seen from behind, in the three colours
 * of the app icon. It draws itself once (the animation is in styles.css and is off with "reduce motion"), and the
 * four positions the app compares appear in swing order.
 */
import { Component } from '@angular/core';

@Component({
  selector: 'app-swing-arc',
  template: `
    <figure aria-label="The four positions compared: address, top, impact and finish">
      <svg viewBox="0 0 520 440" aria-hidden="true">
        <line x1="40" y1="400" x2="480" y2="400" stroke="#24453f" stroke-width="1.5" />
        @for (x of ticks; track x) {
          <line [attr.x1]="x" y1="400" [attr.x2]="x" y2="408" stroke="#24453f" stroke-width="1.5" />
        }
        <circle cx="251" cy="392" r="6" fill="#eef4f0" />
        @for (part of parts; track part.color) {
          <path
            class="arc"
            [attr.d]="part.d"
            pathLength="1"
            fill="none"
            [attr.stroke]="part.color"
            [attr.stroke-width]="part.width"
            stroke-linecap="round"
            [style.animation-delay]="part.delay + 's'"
          />
        }
        @for (p of positions; track p.label) {
          <g class="arc-dot" [style.animation-delay]="p.delay + 's'">
            <circle [attr.cx]="p.x" [attr.cy]="p.y" r="9" fill="#08171c" stroke="#a6e35a" stroke-width="3" />
            <text [attr.x]="p.x + p.dx" [attr.y]="p.y + p.dy" fill="#c4d4cb" font-size="17" font-weight="600">{{ p.label }}</text>
          </g>
        }
      </svg>
    </figure>
  `,
  styles: `
    figure {
      margin: 0 auto;
      width: 100%;
      max-width: 520px;
    }
    svg {
      width: 100%;
      height: auto;
      overflow: visible;
    }
  `,
})
export class SwingArc {
  protected readonly ticks = [80, 160, 240, 320, 400];
  // The hands' path: up and back to the top (teal), a shallower way down (lime), then up into the finish (orange).
  protected readonly parts = [
    { d: 'M250 368 C 320 350, 440 250, 432 104', color: '#43c6bf', width: 5, delay: 0 },
    { d: 'M432 104 C 420 190, 320 320, 252 370', color: '#a6e35a', width: 6, delay: 0.55 },
    { d: 'M252 370 C 170 392, 70 290, 96 116', color: '#f2a04a', width: 4, delay: 1.0 },
  ];
  protected readonly positions = [
    { label: 'Address', x: 250, y: 368, dx: 20, dy: 30, delay: 0.1 },
    { label: 'Top', x: 432, y: 104, dx: 16, dy: -10, delay: 0.7 },
    { label: 'Impact', x: 252, y: 370, dx: -78, dy: 30, delay: 1.1 },
    { label: 'Finish', x: 96, y: 116, dx: -20, dy: -18, delay: 1.5 },
  ];
}
