// SPDX-License-Identifier: Apache-2.0
import * as React from '@theia/core/shared/react';
import { OnboardingStep } from './onboarding-steps.js';

const CARD_WIDTH = 380;
const GAP = 16;

export interface OnboardingTourProps {
    steps: OnboardingStep[];
    onClose(command?: string): void;
}

interface Box { left: number, top: number, width: number, height: number }

function findTarget(step: OnboardingStep): Box | undefined {
    const rect = step.target ? document.querySelector(step.target)?.getBoundingClientRect() : undefined;
    return rect?.width && rect.height ? { left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 } : undefined;
}

export function OnboardingTour({ steps, onClose }: OnboardingTourProps): React.ReactElement {
    const [index, setIndex] = React.useState(0);
    const [target, setTarget] = React.useState<Box>();
    const [position, setPosition] = React.useState<React.CSSProperties>({ visibility: 'hidden' });
    const card = React.useRef<HTMLDivElement>(null);
    const step = steps[index];
    const last = index === steps.length - 1;

    const place = React.useCallback(() => {
        const box = findTarget(steps[index]);
        const height = card.current?.offsetHeight ?? 240;
        const width = Math.min(CARD_WIDTH, window.innerWidth - 2 * GAP);
        setTarget(box);
        if (!box) {
            setPosition({ width, left: (window.innerWidth - width) / 2, top: Math.max(GAP, (window.innerHeight - height) / 2) });
            return;
        }
        const fitsRight = box.left + box.width + GAP + width < window.innerWidth;
        const below = box.top > window.innerHeight / 2;
        setPosition({
            width,
            left: fitsRight ? box.left + box.width + GAP : Math.max(GAP, box.left - GAP - width),
            top: Math.min(Math.max(GAP, below ? box.top - height - GAP : box.top), window.innerHeight - height - GAP)
        });
    }, [steps, index]);

    React.useLayoutEffect(() => {
        place();
        card.current?.querySelector<HTMLElement>('.main')?.focus();
        window.addEventListener('resize', place);
        return () => window.removeEventListener('resize', place);
    }, [place]);

    const onKeyDown = (event: React.KeyboardEvent): void => {
        // Keep keys away from the editor behind the tour.
        event.stopPropagation();
        if (event.key === 'Escape') {
            onClose();
        } else if (event.key === 'ArrowRight' && !last) {
            setIndex(index + 1);
        } else if (event.key === 'ArrowLeft' && index > 0) {
            setIndex(index - 1);
        } else if (event.key === 'Tab') {
            const buttons = Array.from(card.current!.querySelectorAll('button'));
            const next = buttons.indexOf(document.activeElement as HTMLButtonElement) + (event.shiftKey ? -1 : 1);
            event.preventDefault();
            buttons[(next + buttons.length) % buttons.length].focus();
        }
    };

    return <div className='kh-tour' onKeyDown={onKeyDown}>
        {target ? <div className='kh-tour-spot' style={target} /> : <div className='kh-tour-shade' />}
        <div ref={card} className='kh-tour-card' style={position} role='dialog' aria-modal='true' aria-labelledby='kh-tour-title' aria-describedby='kh-tour-text'>
            {index === 0 && <div className='kh-logo' aria-hidden='true' />}
            <h2 id='kh-tour-title'>{step.title}</h2>
            <p id='kh-tour-text'>{step.text}</p>
            {step.points && <ul>{step.points.map(point => <li key={point}>{point}</li>)}</ul>}
            {step.actions && <div className='kh-tour-actions'>
                {step.actions.map((action, i) =>
                    <button key={action.command} type='button' className={`theia-button ${i ? 'secondary' : 'main'}`} onClick={() => onClose(action.command)}>{action.label}</button>)}
            </div>}
            <footer>
                <span>{index + 1} of {steps.length}</span>
                <button type='button' className='theia-button secondary' onClick={() => onClose()}>{last ? 'Close' : 'Skip Tour'}</button>
                {index > 0 && <button type='button' className='theia-button secondary' onClick={() => setIndex(index - 1)}>Back</button>}
                {!last && <button type='button' className='theia-button main' onClick={() => setIndex(index + 1)}>{index ? 'Next' : 'Start Tour'}</button>}
            </footer>
        </div>
    </div>;
}
