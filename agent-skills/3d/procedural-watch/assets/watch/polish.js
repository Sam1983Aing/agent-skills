// Small, broken polishing traces in a 12 mm square. Roughness samples their
// filtered coverage. The crystal picks up only a few submillimetre motes.
import * as T from 'three';
let result;
export function polishTraces() {
    if (result)
        return result;
    const size = 768, c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, size, size);
    let state = 117;
    const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    g.lineCap = 'round';
    for (let i = 0; i < 240; i++) {
        const x = rand() * size, y = rand() * size, length = 3 + 90 * rand() ** 3;
        const angle = (i % 8 === 0 ? -1.02 : .17) + (rand() - .5) * .43;
        const dx = Math.cos(angle) * length, dy = Math.sin(angle) * length;
        g.strokeStyle = `rgb(${Math.round(45 + rand() * 110)},0,0)`;
        g.lineWidth = .34 + rand() * .60;
        for (const ox of [0, -size, size])
            for (const oy of [0, -size, size]) {
                g.beginPath();
                g.moveTo(ox + x, oy + y);
                g.quadraticCurveTo(ox + x + dx * .48, oy + y + dy * .48 + length * .029, ox + x + dx, oy + y + dy);
                g.stroke();
            }
    }
    for (let i = 0; i < 15; i++) {
        g.fillStyle = 'rgb(0,125,0)';
        g.beginPath();
        g.ellipse(12 + rand() * (size - 24), 12 + rand() * (size - 24), .44 + rand() * .68, .42 + rand() * .33, rand() * 6.28, 0, 2 * Math.PI);
        g.fill();
    }
    result = new T.CanvasTexture(c);
    result.colorSpace = T.NoColorSpace;
    result.wrapS = result.wrapT = T.RepeatWrapping;
    result.anisotropy = 8;
    return result;
}
