// Buoyant Type: the sound of the tank (from Pelagic Lab v8, hydroAudio.ts). All synthesised with Web Audio, no files.
// A slosh bed that follows the wave energy, a hydrophone thump for splashes and swells, plops for bubble bursts.
export class HydroFlumeAudio {
    ctx = null;
    masterGain = null;
    noiseBuffer = null;
    lowSloshFilter = null;
    highWashFilter = null;
    lowSloshGain = null;
    highWashGain = null;
    unlocked = false;
    lastBubbleSoundMs = 0;
    unlockFromGesture() {
        if (this.unlocked) {
            if (this.ctx && this.ctx.state === 'suspended') {
                void this.ctx.resume();
            }
            return;
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx)
            return;
        this.unlocked = true;
        const ctx = new AudioCtx();
        this.ctx = ctx;
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.18;
        const master = ctx.createGain();
        master.gain.value = 0.26;
        compressor.connect(master);
        master.connect(ctx.destination);
        this.masterGain = compressor;
        // Synthesize 3-second seamless pink/brown hydro-noise buffer
        const sampleRate = ctx.sampleRate;
        const length = sampleRate * 3;
        const buf = ctx.createBuffer(1, length, sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.997 * b0 + white * 0.029;
            b1 = 0.985 * b1 + white * 0.032;
            b2 = 0.950 * b2 + white * 0.048;
            let sample = (b0 + b1 + b2 + white * 0.018) * 1.45;
            // Smooth loop crossfade near endpoints
            const fadeSamples = 2400;
            if (i < fadeSamples) {
                sample *= i / fadeSamples;
            }
            else if (i > length - fadeSamples) {
                sample *= (length - i) / fadeSamples;
            }
            data[i] = sample;
        }
        this.noiseBuffer = buf;
        // Continuous dual-bandpass water-slosh engine modulated by wave kinetic energy
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = buf;
        noiseSrc.loop = true;
        const lowFilter = ctx.createBiquadFilter();
        lowFilter.type = 'bandpass';
        lowFilter.frequency.value = 210;
        lowFilter.Q.value = 2.5;
        const lowGain = ctx.createGain();
        lowGain.gain.value = 0.002;
        const highFilter = ctx.createBiquadFilter();
        highFilter.type = 'bandpass';
        highFilter.frequency.value = 520;
        highFilter.Q.value = 3.6;
        const highGain = ctx.createGain();
        highGain.gain.value = 0.001;
        noiseSrc.connect(lowFilter);
        lowFilter.connect(lowGain);
        lowGain.connect(compressor);
        noiseSrc.connect(highFilter);
        highFilter.connect(highGain);
        highGain.connect(compressor);
        noiseSrc.start();
        this.lowSloshFilter = lowFilter;
        this.highWashFilter = highFilter;
        this.lowSloshGain = lowGain;
        this.highWashGain = highGain;
        if (ctx.state === 'suspended') {
            void ctx.resume();
        }
    }
    /** v2: go quiet with the tab, pick up again when it comes back */
    setSuspended(suspended) {
        if (!this.ctx)
            return;
        if (suspended && this.ctx.state === 'running')
            void this.ctx.suspend();
        if (!suspended && this.ctx.state === 'suspended')
            void this.ctx.resume();
    }
    updateSloshEnergy(kineticEnergy) {
        if (!this.ctx || !this.lowSloshFilter || !this.highWashFilter || !this.lowSloshGain || !this.highWashGain) {
            return;
        }
        const now = this.ctx.currentTime;
        const norm = Math.min(Math.max(kineticEnergy - 0.04, 0.0) / 1.45, 1.0);
        this.lowSloshFilter.frequency.setTargetAtTime(195 + norm * 370, now, 0.08);
        this.highWashFilter.frequency.setTargetAtTime(480 + norm * 920, now, 0.08);
        this.lowSloshGain.gain.setTargetAtTime(0.004 + norm * 0.24, now, 0.09);
        this.highWashGain.gain.setTargetAtTime(0.001 + norm * norm * 0.16, now, 0.09);
    }
    playHydrophoneThump(intensity = 0.85) {
        if (!this.ctx || !this.masterGain)
            return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const clamped = Math.min(Math.max(intensity, 0.15), 1.0);
        // Sub-aquatic glass-wall hydrophone thump
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118 * (0.85 + clamped * 0.25), now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.42 * clamped, now + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.36);
        // Filtered splash surge wash
        if (this.noiseBuffer) {
            const splashSrc = ctx.createBufferSource();
            splashSrc.buffer = this.noiseBuffer;
            const lp = ctx.createBiquadFilter();
            lp.type = 'bandpass';
            lp.frequency.setValueAtTime(360, now);
            lp.frequency.exponentialRampToValueAtTime(740, now + 0.18);
            lp.Q.value = 1.9;
            const sGain = ctx.createGain();
            sGain.gain.setValueAtTime(0.001, now);
            sGain.gain.linearRampToValueAtTime(0.32 * clamped, now + 0.03);
            sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
            splashSrc.connect(lp);
            lp.connect(sGain);
            sGain.connect(this.masterGain);
            splashSrc.start(now, Math.random() * 1.5, 0.46);
        }
    }
    playBubblePlops(sizeNorm, panX) {
        if (!this.ctx || !this.masterGain)
            return;
        const perfNow = performance.now();
        if (perfNow - this.lastBubbleSoundMs < 46)
            return;
        this.lastBubbleSoundMs = perfNow;
        const ctx = this.ctx;
        const count = sizeNorm > 0.65 ? 3 : 2;
        for (let k = 0; k < count; k++) {
            const delay = k * (0.028 + Math.random() * 0.035);
            const t0 = ctx.currentTime + delay;
            // Minnaert underwater bubble acoustic chirp: f0 sweeps upward by ~1.85x as cavity pinches off
            const baseFreq = (940 - sizeNorm * 420) * (0.82 + Math.random() * 0.44);
            const endFreq = Math.min(2400, baseFreq * (1.72 + Math.random() * 0.28));
            const dur = 0.048 + sizeNorm * 0.032;
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(baseFreq, t0);
            osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
            const env = ctx.createGain();
            env.gain.setValueAtTime(0.0001, t0);
            env.gain.linearRampToValueAtTime(0.11 + sizeNorm * 0.08, t0 + 0.006);
            env.gain.exponentialRampToValueAtTime(0.0005, t0 + dur + 0.01);
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.95, Math.min(0.95, panX + (Math.random() - 0.5) * 0.16));
            osc.connect(env);
            env.connect(panner);
            panner.connect(this.masterGain);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
        }
    }
}
