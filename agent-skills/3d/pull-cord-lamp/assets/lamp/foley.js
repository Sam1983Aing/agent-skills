export class LampFoleyAudio {
    ctx = null;
    noiseBuffer = null;
    humGain = null;
    humFilter = null;
    unlocked = false;
    lastBeadClinkMs = 0;
    currentMode = 'off';
    unlock() {
        if (typeof window === 'undefined')
            return;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext ||
                window.webkitAudioContext;
            if (!AudioCtx)
                return;
            this.ctx = new AudioCtx();
            this.buildNoiseBuffer();
            this.buildFilamentHumGraph();
        }
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
        this.unlocked = true;
        this.syncHumTarget();
    }
    buildNoiseBuffer() {
        if (!this.ctx)
            return;
        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * 0.25);
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
    }
    buildFilamentHumGraph() {
        if (!this.ctx)
            return;
        const now = this.ctx.currentTime;
        const humGain = this.ctx.createGain();
        humGain.gain.setValueAtTime(0.0001, now);
        const lowpass = this.ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.setValueAtTime(210, now);
        lowpass.Q.setValueAtTime(0.9, now);
        // Subtle 60Hz fundamental + 120Hz & 180Hz vintage transformer core harmonics
        const osc60 = this.ctx.createOscillator();
        osc60.type = 'sine';
        osc60.frequency.setValueAtTime(60, now);
        const osc120 = this.ctx.createOscillator();
        osc120.type = 'triangle';
        osc120.frequency.setValueAtTime(120, now);
        const g120 = this.ctx.createGain();
        g120.gain.setValueAtTime(0.32, now);
        const osc180 = this.ctx.createOscillator();
        osc180.type = 'sine';
        osc180.frequency.setValueAtTime(180, now);
        const g180 = this.ctx.createGain();
        g180.gain.setValueAtTime(0.14, now);
        osc60.connect(lowpass);
        osc120.connect(g120);
        g120.connect(lowpass);
        osc180.connect(g180);
        g180.connect(lowpass);
        lowpass.connect(humGain);
        humGain.connect(this.ctx.destination);
        osc60.start(now);
        osc120.start(now);
        osc180.start(now);
        this.humGain = humGain;
        this.humFilter = lowpass;
    }
    setLampMode(mode) {
        this.currentMode = mode;
        this.syncHumTarget();
    }
    syncHumTarget() {
        if (!this.ctx || !this.humGain || !this.humFilter || !this.unlocked)
            return;
        const now = this.ctx.currentTime;
        let targetGain = 0.0;
        let cutoff = 190;
        if (this.currentMode === 'tungsten') {
            targetGain = 0.011;
            cutoff = 230;
        }
        else if (this.currentMode === 'candle') {
            targetGain = 0.0085;
            cutoff = 175;
        }
        else if (this.currentMode === 'daylight') {
            targetGain = 0.0125;
            cutoff = 270;
        }
        this.humGain.gain.setTargetAtTime(targetGain, now, 0.09);
        this.humFilter.frequency.setTargetAtTime(cutoff, now, 0.12);
    }
    /**
     * Stage 1: Mechanical pull-down rotary detent CLICK inside the solid brass canopy socket
     */
    playSwitchDetentClick() {
        if (!this.ctx || !this.unlocked || this.ctx.state !== 'running')
            return;
        const now = this.ctx.currentTime;
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(0.32, now);
        panner.connect(this.ctx.destination);
        // 1. Sharp microswitch contact transient burst
        if (this.noiseBuffer) {
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffer;
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(3250, now);
            bp.Q.setValueAtTime(5.2, now);
            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.28, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
            noise.connect(bp);
            bp.connect(nGain);
            nGain.connect(panner);
            noise.start(now);
            noise.stop(now + 0.026);
        }
        // 2. Brass socket body thud-click
        const bodyOsc = this.ctx.createOscillator();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(680, now);
        bodyOsc.frequency.exponentialRampToValueAtTime(195, now + 0.032);
        const bodyGain = this.ctx.createGain();
        bodyGain.gain.setValueAtTime(0.18, now);
        bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(panner);
        bodyOsc.start(now);
        bodyOsc.stop(now + 0.04);
        // 3. Inharmonic brass leaf-spring ring
        const partials = [1940, 4680];
        partials.forEach((freq, idx) => {
            if (!this.ctx)
                return;
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(idx === 0 ? 0.075 : 0.042, now);
            g.gain.exponentialRampToValueAtTime(0.0005, now + 0.048);
            osc.connect(g);
            g.connect(panner);
            osc.start(now);
            osc.stop(now + 0.052);
        });
    }
    /**
     * Stage 2: Crisp spring-loaded plunger return SNICK when pull tension releases
     */
    playSwitchReturnSnick(delaySec = 0) {
        if (!this.ctx || !this.unlocked || this.ctx.state !== 'running')
            return;
        const t0 = this.ctx.currentTime + delaySec;
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(0.32, t0);
        panner.connect(this.ctx.destination);
        if (this.noiseBuffer) {
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffer;
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(4450, t0);
            bp.Q.setValueAtTime(6.8, t0);
            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.19, t0);
            nGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.017);
            noise.connect(bp);
            bp.connect(nGain);
            nGain.connect(panner);
            noise.start(t0);
            noise.stop(t0 + 0.02);
        }
        const collarOsc = this.ctx.createOscillator();
        collarOsc.type = 'sine';
        collarOsc.frequency.setValueAtTime(2680, t0);
        collarOsc.frequency.exponentialRampToValueAtTime(1420, t0 + 0.024);
        const cGain = this.ctx.createGain();
        cGain.gain.setValueAtTime(0.085, t0);
        cGain.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.028);
        collarOsc.connect(cGain);
        cGain.connect(panner);
        collarOsc.start(t0);
        collarOsc.stop(t0 + 0.032);
    }
    /**
     * Delicate metallic solid-brass bead-chain clink grains proportional to chain curvature velocity
     */
    triggerBeadChainGrain(curvatureVelocity) {
        if (!this.ctx || !this.unlocked || this.ctx.state !== 'running')
            return;
        if (curvatureVelocity < 1.15)
            return;
        const nowMs = performance.now();
        const minIntervalMs = Math.max(24, 78 - Math.min(50, curvatureVelocity * 7));
        if (nowMs - this.lastBeadClinkMs < minIntervalMs)
            return;
        this.lastBeadClinkMs = nowMs;
        const now = this.ctx.currentTime;
        const energy = Math.min(1.0, (curvatureVelocity - 1.0) / 11.0);
        const amp = 0.009 + energy * 0.036;
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(0.36 + (Math.random() - 0.5) * 0.08, now);
        panner.connect(this.ctx.destination);
        const jitter = 0.92 + Math.random() * 0.17;
        const f1 = 6350 * jitter;
        const f2 = 9180 * jitter;
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(f1, now);
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(f2, now);
        const g1 = this.ctx.createGain();
        g1.gain.setValueAtTime(amp, now);
        g1.gain.exponentialRampToValueAtTime(0.0002, now + 0.026);
        const g2 = this.ctx.createGain();
        g2.gain.setValueAtTime(amp * 0.55, now);
        g2.gain.exponentialRampToValueAtTime(0.0002, now + 0.018);
        osc1.connect(g1);
        g1.connect(panner);
        osc2.connect(g2);
        g2.connect(panner);
        osc1.start(now);
        osc1.stop(now + 0.03);
        osc2.start(now);
        osc2.stop(now + 0.022);
    }
}
