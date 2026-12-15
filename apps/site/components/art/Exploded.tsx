import { Text } from '@able.online/design/react';
import { Parallax, ParallaxLayer } from '@able.online/design/marketing';

const parts = [
  { part: 'window', name: 'Window', text: 'Hard-coated glass over a display that stays readable at −30 °C and draws power only when the figure changes.' },
  { part: 'board', name: 'Board', text: 'Long-range radio that reaches through a steel cold-room door, and memory for 90 days of readings.' },
  { part: 'cell', name: 'Cell', text: 'One lithium cell. Five years at a reading every five minutes, replaced with a coin and no tools.' },
  { part: 'probe', name: 'Probe', text: 'A platinum element in an aluminium plate, so it follows the stock and not every draught from the door.' },
  { part: 'back', name: 'Back', text: 'Four magnets and a food-safe gasket. It holds on steel, and sits flat on glass or wire.' },
];

/**
 * The tag taken apart. The parts are a real list with the drawing beside it;
 * the layers close up as they reach the middle of the window and are
 * complete, evenly spaced, with motion off.
 */
export function Exploded() {
  return (
    <Parallax as="ol" className="tw-Exploded">
      {parts.map(({ part, name, text }, i) => (
        <li key={part} className="tw-Exploded-part">
          <div className="tw-Exploded-drawing" aria-hidden="true">
            <ParallaxLayer depth={(i - 2) * -0.035}>
              <div className="tw-Plate" data-part={part}><i /><i /><i /><i /></div>
            </ParallaxLayer>
          </div>
          <div className="tw-Exploded-copy">
            <Text as="h3" role="headline">{name}</Text>
            <Text as="p" tone="secondary">{text}</Text>
          </div>
        </li>
      ))}
    </Parallax>
  );
}
