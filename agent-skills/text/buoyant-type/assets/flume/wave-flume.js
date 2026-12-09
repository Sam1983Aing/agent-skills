// Buoyant Type: the water and the floating bodies (from Pelagic Lab v8, waveFlumePhysics.ts).
// A 256-column shallow-water height field runs along the glass, and every letter is a rigid body that
// samples it under seven strips of its base. Each strip is pushed up by how deep it sits (Archimedes, with
// the letters at half the density of water), so a wave lifts the letter, heels it by the difference
// across its width and rocks it as the crest goes by. Plunging bodies push water back into the field.
import * as THREE from 'three';
export const WAVE_COLS = 256;
export const MAX_BUBBLES = 300;
export class WaveFlumeSimulation {
    flumeHalfWidth = 5.35;
    baseWaterY = 0.0;
    targetBaseWaterY = 0.0;
    eta = new Float32Array(WAVE_COLS);
    vel = new Float32Array(WAVE_COLS);
    slope = new Float32Array(WAVE_COLS);
    foam = new Float32Array(WAVE_COLS);
    zPhase = new Float32Array(WAVE_COLS);
    // Scratch buffers for zero-GC substep integration
    acc = new Float32Array(WAVE_COLS);
    velTmp = new Float32Array(WAVE_COLS);
    // Packed RGBA float data (eta, slope, foam, zPhase) for GPU Catmull-Rom meniscus & refraction
    waveTexData = new Float32Array(WAVE_COLS * 4);
    waveTexture;
    bodies = [];
    grabbedBodyIndex = -1;
    grabTargetX = 0;
    grabTargetY = 0;
    // v2: 1 = the gentle wave-maker breathing and the slow oxygen stream run, 0 = still tank (reduced motion)
    ambientScale = 1;
    // v2: tank floor height. Portrait screens get a deeper tank so the water fills the lower screen
    floorY = -2.62;
    // v3: how far a floating body may wander from its mooring, and the half width of the glass
    // a dragged body has to stay inside, so nothing is ever thrown out of frame
    maxDrift = 0.32;
    visibleHalfX = 5.2;
    visibleTopY = 2.4;
    // v3: the steepest a body may heel over (radians); portrait keeps it a little lower so the end letters stay on screen
    maxTilt = 0.52;
    // v5: the lowest a held body's centre may be pulled, so a dunk never drags a letter across the dock's words
    grabFloorY = -2.15;
    // v6: deepest the entrance starts a body from (portrait keeps it above the dock's words)
    startDepth = 3.4;
    // Zero-GC typed arrays for 300 rising helical air bubbles
    bActive = new Uint8Array(MAX_BUBBLES);
    bX = new Float32Array(MAX_BUBBLES);
    bY = new Float32Array(MAX_BUBBLES);
    bZ = new Float32Array(MAX_BUBBLES);
    bVy = new Float32Array(MAX_BUBBLES);
    bRadius = new Float32Array(MAX_BUBBLES);
    bPhase = new Float32Array(MAX_BUBBLES);
    bWobbleFreq = new Float32Array(MAX_BUBBLES);
    bWobbleAmp = new Float32Array(MAX_BUBBLES);
    bubbleCursor = 0;
    ambientBubbleAccum = 0;
    dummyMat = new THREE.Matrix4();
    dummyPos = new THREE.Vector3();
    dummyQuat = new THREE.Quaternion();
    dummyScale = new THREE.Vector3();
    zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    simTime = 0;
    // 'train' is the approved swell (v8). 'crest' is the first try (v7): one smaller crest, which Sam
    // called "just a little wave". Kept for the demo's switch.
    swellProfile = 'train';
    waveKineticEnergy = 0;
    callbacks = {};
    constructor() {
        this.waveTexture = new THREE.DataTexture(this.waveTexData, WAVE_COLS, 1, THREE.RGBAFormat, THREE.FloatType);
        this.waveTexture.minFilter = THREE.NearestFilter;
        this.waveTexture.magFilter = THREE.NearestFilter;
        this.waveTexture.wrapS = THREE.ClampToEdgeWrapping;
        this.waveTexture.wrapT = THREE.ClampToEdgeWrapping;
        this.waveTexture.generateMipmaps = false;
        this.seedCalmIdleState();
    }
    registerBody(config) {
        const isSpar = Boolean(config.isSpar);
        const localEta = this.sampleEtaAtWorldX(config.anchorX);
        this.bodies.push({
            id: config.id,
            anchorX: config.anchorX,
            x: config.anchorX,
            y: this.baseWaterY + localEta,
            z: isSpar ? 0.06 : 0.0,
            vx: 0,
            vy: 0,
            rotZ: 0,
            omegaZ: 0,
            rotX: 0,
            rotY: 0,
            width: config.width,
            draftHalfHeight: config.draftHalfHeight,
            torqueGain: isSpar ? 22.0 : 18.5,
            slopeStiffness: isSpar ? 18.0 : 14.5,
            isSpar,
            mesh: config.mesh,
            releaseAt: 0,
            disabled: false,
            wasDeep: false,
            tuckLeft: config.tuckLeft ?? 0,
        });
    }
    /**
     * v2 entrance: every body starts resting on the tank floor and is let go one after another,
     * so the word surfaces by its own buoyancy. The spar goes last.
     */
    beginSurfacing(floorY, firstRelease = 0.55, stagger = 0.11) {
        let order = 0;
        for (let idx = 0; idx < this.bodies.length; idx++) {
            const b = this.bodies[idx];
            if (b.disabled)
                continue;
            b.x = b.anchorX;
            // v4: in a very deep tank (portrait) the word is let go from mid-water, not from a floor 10 units down
            b.y = Math.max(floorY + (b.isSpar ? 1.42 : b.draftHalfHeight + 0.06), this.baseWaterY - this.startDepth);
            b.vx = 0;
            b.vy = 0;
            b.rotZ = Math.sin(idx * 2.3 + 0.4) * 0.07;
            b.omegaZ = 0;
            b.releaseAt = this.simTime + firstRelease + order * stagger + (b.isSpar ? 0.16 : 0);
            b.wasDeep = true;
            b.mesh.position.set(b.x, b.y, b.z);
            b.mesh.rotation.set(b.rotX, b.rotY, b.rotZ);
            order++;
        }
    }
    /** v2 keyboard path for "grab a letter and dunk it": shove one body down and let it bob back. */
    dunkBody(index) {
        const b = this.bodies[index];
        if (!b || b.disabled)
            return;
        b.vy = -7.2;
        b.omegaZ += (index % 2 === 0 ? 1 : -1) * 1.6;
        const waterY = this.baseWaterY + this.sampleEtaAtWorldX(b.x);
        this.spawnBubbleCluster(b.x, waterY - 0.2, 14, b.width * 0.45, 0.4, 1.0, true);
        this.callbacks.onSplashThump?.(0.6);
    }
    /** v2: true when nothing in the tank is moving enough to be worth a new frame (reduced motion idles here). */
    isSettled() {
        if (this.grabbedBodyIndex >= 0)
            return false;
        if (Math.abs(this.baseWaterY - this.targetBaseWaterY) > 0.002)
            return false;
        if (this.waveKineticEnergy > 0.012)
            return false;
        for (let i = 0; i < MAX_BUBBLES; i++)
            if (this.bActive[i])
                return false;
        for (const b of this.bodies) {
            if (b.disabled)
                continue;
            if (Math.abs(b.vy) > 0.01 || Math.abs(b.omegaZ) > 0.01 || Math.abs(b.vx) > 0.01)
                return false;
            if (b.releaseAt > this.simTime)
                return false;
        }
        return true;
    }
    seedCalmIdleState() {
        for (let i = 0; i < WAVE_COLS; i++) {
            const u = i / (WAVE_COLS - 1);
            const s = u * 2.0 - 1.0;
            this.eta[i] = 0.044 * Math.sin(s * Math.PI * 1.65) + 0.016 * Math.cos(s * Math.PI * 3.1 + 0.6);
            this.vel[i] = -0.055 * Math.cos(s * Math.PI * 1.65);
            this.foam[i] = 0.0;
            this.zPhase[i] = 0.025 * Math.sin(s * Math.PI * 2.2 + 0.4);
        }
        this.recomputeSlopesAndTexture();
        // Seed 28 subtle lazy micro-bubbles in deep water for living idle aquarium depth
        this.bActive.fill(0);
        const seeded = Math.round(18 * this.ambientScale);
        for (let k = 0; k < seeded; k++) {
            const rx = ((k / Math.max(seeded, 1)) * 2.0 - 1.0) * 4.4 + Math.sin(k * 7.3) * 0.25;
            const ry = -0.35 - ((k * 0.37) % 1.95);
            const rz = Math.cos(k * 3.9) * 0.45;
            this.spawnSingleBubble(rx, ry, rz, 0.016 + (k % 4) * 0.006, 0.45);
        }
    }
    worldXToNormU(worldX) {
        return THREE.MathUtils.clamp((worldX / this.flumeHalfWidth) * 0.5 + 0.5, 0.0, 1.0);
    }
    sampleArrayAtWorldX(arr, worldX) {
        const f = this.worldXToNormU(worldX) * (WAVE_COLS - 1);
        const i0 = Math.max(0, Math.min(WAVE_COLS - 1, Math.floor(f)));
        const i1 = Math.min(WAVE_COLS - 1, i0 + 1);
        const t = f - i0;
        return arr[i0] * (1.0 - t) + arr[i1] * t;
    }
    sampleEtaAtWorldX(worldX) {
        return this.sampleArrayAtWorldX(this.eta, worldX);
    }
    sampleSlopeAtWorldX(worldX) {
        return this.sampleArrayAtWorldX(this.slope, worldX);
    }
    sampleVelAtWorldX(worldX) {
        return this.sampleArrayAtWorldX(this.vel, worldX);
    }
    spawnBubbleCluster(worldX, worldY, count, spreadX = 0.38, spreadY = 0.32, sizeScale = 1.0, emitSound = true) {
        const waterSurface = this.baseWaterY + this.sampleEtaAtWorldX(worldX);
        const clampedTopY = Math.min(worldY, waterSurface - 0.09);
        for (let n = 0; n < count; n++) {
            const bx = worldX + (Math.random() - 0.5) * spreadX * 2.0;
            const by = clampedTopY - Math.random() * spreadY;
            const bz = (Math.random() - 0.42) * 0.92;
            const r = (0.017 + Math.pow(Math.random(), 1.7) * 0.046) * sizeScale;
            this.spawnSingleBubble(bx, by, bz, r, 0.8 + Math.random() * 0.5);
        }
        if (emitSound && count >= 3) {
            const pan = THREE.MathUtils.clamp(worldX / this.flumeHalfWidth, -0.92, 0.92);
            this.callbacks.onBubbleBurst?.(THREE.MathUtils.clamp(sizeScale * 0.65, 0.2, 1.0), pan);
        }
    }
    spawnSingleBubble(x, y, z, radius, speedMult) {
        const idx = this.bubbleCursor;
        this.bubbleCursor = (this.bubbleCursor + 1) % MAX_BUBBLES;
        this.bActive[idx] = 1;
        this.bX[idx] = x;
        this.bY[idx] = Math.max(this.floorY - 0.13, y);
        this.bZ[idx] = z;
        this.bRadius[idx] = radius;
        this.bVy[idx] = (0.62 + radius * 18.5) * speedMult;
        this.bPhase[idx] = Math.random() * Math.PI * 2.0;
        this.bWobbleFreq[idx] = 4.2 + Math.random() * 4.5;
        this.bWobbleAmp[idx] = 0.14 + Math.random() * 0.24;
    }
    injectPointerSlash(worldX, worldY, deltaWorldX, deltaWorldY, isPointerDown) {
        const localWaterY = this.baseWaterY + this.sampleEtaAtWorldX(worldX);
        const distToSurface = Math.abs(worldY - localWaterY);
        const proximityRange = isPointerDown ? 1.85 : 0.72;
        if (distToSurface > proximityRange)
            return;
        const falloff = 1.0 - distToSurface / proximityRange;
        const speed = Math.hypot(deltaWorldX, deltaWorldY);
        if (speed < 0.004 && !isPointerDown)
            return;
        const centerCol = this.worldXToNormU(worldX) * (WAVE_COLS - 1);
        const kernelRadius = isPointerDown ? 14 : 9;
        const gain = (isPointerDown ? 16.5 : 6.4) * falloff;
        const minI = Math.max(1, Math.floor(centerCol - kernelRadius));
        const maxI = Math.min(WAVE_COLS - 2, Math.ceil(centerCol + kernelRadius));
        for (let i = minI; i <= maxI; i++) {
            const dist = (i - centerCol) / kernelRadius;
            if (Math.abs(dist) > 1.0)
                continue;
            const w = 0.5 * (1.0 + Math.cos(dist * Math.PI));
            // Vertical plunge impulse + asymmetric directional wake bow-wave from horizontal slash
            const bow = -dist * THREE.MathUtils.clamp(deltaWorldX * 7.5, -1.8, 1.8);
            const vert = THREE.MathUtils.clamp(deltaWorldY * 5.2, -1.5, 1.5);
            this.vel[i] = THREE.MathUtils.clamp(this.vel[i] + (vert + bow) * gain * w, -9.5, 9.5);
            this.foam[i] = Math.min(1.0, this.foam[i] + Math.min(0.45, speed * 2.2) * w * falloff);
            this.zPhase[i] = THREE.MathUtils.clamp(this.zPhase[i] + (vert * 0.25 + bow * 0.3) * w * falloff, -0.45, 0.45);
        }
        if (speed > 0.035 && worldY <= localWaterY + 0.55) {
            const count = isPointerDown ? Math.min(12, Math.ceil(speed * 38)) : Math.min(5, Math.ceil(speed * 16));
            this.spawnBubbleCluster(worldX, Math.min(worldY, localWaterY - 0.06), count, 0.28, 0.34, 0.95, true);
        }
    }
    startBodyGrab(index, worldX, worldY) {
        this.grabbedBodyIndex = index;
        this.grabTargetX = worldX;
        this.grabTargetY = worldY;
    }
    updateBodyGrab(worldX, worldY) {
        // v3: a held body stays inside the glass and below the header, tilt and all
        const held = this.bodies[this.grabbedBodyIndex];
        const sideExtent = held ? (held.isSpar ? 1.0 : held.width * 0.5 + 0.45) : 1.0;
        const topExtent = held ? (held.isSpar ? 1.95 : held.draftHalfHeight + 0.35) : 1.3;
        const reach = Math.max(0.5, this.visibleHalfX - sideExtent);
        this.grabTargetX = THREE.MathUtils.clamp(worldX, -reach, reach);
        const bottomExtent = held ? (held.isSpar ? 1.6 : held.draftHalfHeight + 0.36) : 1.2;
        const lowest = Math.max(this.floorY + 0.47, this.grabFloorY + bottomExtent);
        this.grabTargetY = THREE.MathUtils.clamp(worldY, Math.min(lowest, -0.3), Math.max(0.3, this.visibleTopY - topExtent));
    }
    endBodyGrab() {
        if (this.grabbedBodyIndex >= 0) {
            const b = this.bodies[this.grabbedBodyIndex];
            const waterY = this.baseWaterY + this.sampleEtaAtWorldX(b.x);
            if (b.y < waterY + 0.35) {
                this.spawnBubbleCluster(b.x, Math.min(b.y, waterY - 0.12), 16, b.width * 0.45, 0.45, 1.05, true);
                this.callbacks.onSplashThump?.(0.55);
            }
        }
        this.grabbedBodyIndex = -1;
    }
    /** Send a swell across the tank from the left (direction 1) or the right (-1). */
    sendSwell(direction = 1) {
        if (this.swellProfile === 'crest')
            return this.sendFirstTrySwell(direction);
        const dir = direction >= 0 ? 1 : -1;
        const cWorld = (64.0 / (WAVE_COLS - 1)) * (this.flumeHalfWidth * 2.0);
        const dx = (this.flumeHalfWidth * 2.0) / (WAVE_COLS - 1);
        for (let i = 0; i < WAVE_COLS; i++) {
            const s = (i / (WAVE_COLS - 1)) * 2.0 - 1.0;
            const center = dir > 0 ? -0.55 : 0.55;
            const u = (s - center) * dir;
            // v8 (Sam: "make it like big wave, so everything is moving"): a wave train, not a ripple.
            // A tall, wide lead crest about twice the v7 height, and two smaller waves following it
            // (u + 0.42 sits behind the lead), so the whole word is lifted, heeled and set rocking.
            const env = Math.exp(-u * u * 2.6);
            const lead = (1.0 * Math.cos(u * 4.4) - 0.42 * Math.sin(u * 4.4)) * env;
            const u2 = u + 0.42;
            const env2 = Math.exp(-u2 * u2 * 4.0);
            const trail = 0.55 * Math.cos(u2 * 6.0) * env2;
            this.eta[i] = THREE.MathUtils.clamp(this.eta[i] * 0.3 + lead + trail, -1.35, 1.35);
            this.foam[i] = Math.min(1.0, this.foam[i] + (env + env2 * 0.6) * 0.9);
            this.zPhase[i] = 0.3 * Math.sin(u * 5.2) * env;
        }
        for (let i = 1; i < WAVE_COLS - 1; i++) {
            const dEtaDx = (this.eta[i + 1] - this.eta[i - 1]) / (2.0 * dx);
            this.vel[i] = THREE.MathUtils.clamp(-dir * cWorld * dEtaDx * 0.92, -8.5, 8.5);
        }
        this.vel[0] = this.vel[1];
        this.vel[WAVE_COLS - 1] = this.vel[WAVE_COLS - 2];
        const burstX = dir > 0 ? -this.flumeHalfWidth * 0.46 : this.flumeHalfWidth * 0.46;
        this.spawnBubbleCluster(burstX, this.baseWaterY - 0.15, 120, 1.7, 1.3, 1.25, true);
        this.callbacks.onSplashThump?.(1.0);
        this.recomputeSlopesAndTexture();
    }
    /** The first try (v7): one crest at about half the height, a narrower envelope, fewer bubbles. */
    sendFirstTrySwell(direction = 1) {
        const dir = direction >= 0 ? 1 : -1;
        const cWorld = (64.0 / (WAVE_COLS - 1)) * (this.flumeHalfWidth * 2.0);
        const dx = (this.flumeHalfWidth * 2.0) / (WAVE_COLS - 1);
        for (let i = 0; i < WAVE_COLS; i++) {
            const s = (i / (WAVE_COLS - 1)) * 2.0 - 1.0;
            const center = dir > 0 ? -0.48 : 0.48;
            const u = (s - center) * dir;
            const env = Math.exp(-u * u * 3.4);
            const wave = (0.52 * Math.cos(u * 4.4) - 0.22 * Math.sin(u * 4.4)) * env;
            this.eta[i] = THREE.MathUtils.clamp(this.eta[i] * 0.35 + wave, -1.35, 1.35);
            this.foam[i] = Math.min(1.0, this.foam[i] + env * 0.85);
            this.zPhase[i] = 0.22 * Math.sin(u * 5.2) * env;
        }
        for (let i = 1; i < WAVE_COLS - 1; i++) {
            const dEtaDx = (this.eta[i + 1] - this.eta[i - 1]) / (2.0 * dx);
            this.vel[i] = THREE.MathUtils.clamp(-dir * cWorld * dEtaDx * 0.92, -8.5, 8.5);
        }
        this.vel[0] = this.vel[1];
        this.vel[WAVE_COLS - 1] = this.vel[WAVE_COLS - 2];
        const burstX = dir > 0 ? -this.flumeHalfWidth * 0.46 : this.flumeHalfWidth * 0.46;
        this.spawnBubbleCluster(burstX, this.baseWaterY - 0.15, 72, 1.45, 1.15, 1.15, true);
        this.callbacks.onSplashThump?.(0.95);
        this.recomputeSlopesAndTexture();
    }
    /** The page's name for sendSwell. */
    launchInteractiveRogueSwell(direction = 1) {
        this.sendSwell(direction);
    }
    /**
     * The seven strips under a body, exactly as the buoyancy step sees them: where each strip's base is,
     * where the water is above it, and how much of the body's height is under water there (0 to 1).
     * Used by the X-ray and the checks.
     */
    stripsOf(b, out = []) {
        const STRIPS = 7;
        const cosR = Math.cos(b.rotZ);
        const sinR = Math.sin(b.rotZ);
        const halfSpan = b.width * 0.46;
        out.length = 0;
        for (let s = 0; s < STRIPS; s++) {
            const frac = s / (STRIPS - 1) - 0.5;
            const uLocal = frac * 2.0 * halfSpan;
            const x = b.x + uLocal * cosR;
            const bottomY = b.y + uLocal * sinR - b.draftHalfHeight;
            const waterY = this.baseWaterY + this.sampleEtaAtWorldX(x);
            const subFrac = THREE.MathUtils.clamp((waterY - bottomY) / (2.0 * b.draftHalfHeight), 0.0, 1.0);
            out.push({ x, bottomY, waterY, subFrac });
        }
        return out;
    }
    calmFlumeSmoothly() {
        this.endBodyGrab();
        this.targetBaseWaterY = 0.0;
        for (let i = 0; i < WAVE_COLS; i++) {
            const s = (i / (WAVE_COLS - 1)) * 2.0 - 1.0;
            const idleEta = 0.042 * Math.sin(s * Math.PI * 1.65 + this.simTime * 1.35);
            this.eta[i] = THREE.MathUtils.lerp(this.eta[i], idleEta, 0.78);
            this.vel[i] *= 0.12;
            this.foam[i] *= 0.1;
            this.zPhase[i] *= 0.2;
        }
        for (const b of this.bodies) {
            b.vx *= 0.2;
            b.vy *= 0.2;
            b.omegaZ *= 0.18;
        }
        this.recomputeSlopesAndTexture();
    }
    step(rawDt, bubbleMesh) {
        const dt = Math.min(Math.max(rawDt, 0.001), 0.033);
        this.simTime += dt;
        // Smoothly scrub Tide Depth datum and excite gentle slosh when tide shifts rapidly
        const prevBase = this.baseWaterY;
        this.baseWaterY = THREE.MathUtils.lerp(this.baseWaterY, this.targetBaseWaterY, 1.0 - Math.exp(-dt * 9.5));
        const tideVel = (this.baseWaterY - prevBase) / dt;
        if (Math.abs(tideVel) > 0.04) {
            for (let i = 0; i < WAVE_COLS; i++) {
                const s = (i / (WAVE_COLS - 1)) * 2.0 - 1.0;
                this.vel[i] += Math.sin(s * Math.PI) * tideVel * 0.045;
            }
        }
        this.stepShallowWaterPDE(dt);
        this.stepBuoyantRigidBodies(dt);
        this.recomputeSlopesAndTexture();
        this.stepBubbles(dt, bubbleMesh);
    }
    stepShallowWaterPDE(dt) {
        const substeps = 6;
        const subDt = dt / substeps;
        const cGridSq = 64.0 * 64.0;
        const biharmonicKappa = 40.0;
        const gravityRestore = 1.45;
        const baseDamping = 0.62;
        for (let step = 0; step < substeps; step++) {
            // Gentle continuous ambient wave-maker breathing across the tank
            const t = this.simTime + step * subDt;
            const paddleLeft = (0.044 * Math.sin(t * 1.65) + 0.016 * Math.cos(t * 2.55)) * this.ambientScale;
            const paddleRight = -0.038 * Math.sin(t * 1.65 - 0.9) * this.ambientScale;
            this.eta[0] = this.eta[1];
            this.eta[WAVE_COLS - 1] = this.eta[WAVE_COLS - 2];
            for (let i = 1; i < WAVE_COLS - 1; i++) {
                const laplacian = this.eta[i - 1] - 2.0 * this.eta[i] + this.eta[i + 1];
                const im2 = i > 1 ? this.eta[i - 2] : this.eta[0];
                const ip2 = i < WAVE_COLS - 2 ? this.eta[i + 2] : this.eta[WAVE_COLS - 1];
                const biharmonic = im2 - 4.0 * this.eta[i - 1] + 6.0 * this.eta[i] - 4.0 * this.eta[i + 1] + ip2;
                // Soft end-wall sponge damping (partial glass reflection + beach dissipation)
                let edgeSponge = 0.0;
                if (i < 10) {
                    const e = (10 - i) / 10;
                    edgeSponge = e * e * 2.6;
                }
                else if (i > WAVE_COLS - 11) {
                    const e = (i - (WAVE_COLS - 11)) / 10;
                    edgeSponge = e * e * 2.6;
                }
                // Gentle ambient wave-maker forcing near left/right paddles
                let ambientForce = 0.0;
                if (i < 14) {
                    ambientForce = (paddleLeft - this.eta[i]) * 2.4 * (1.0 - i / 14);
                }
                else if (i > WAVE_COLS - 15) {
                    ambientForce = (paddleRight - this.eta[i]) * 2.1 * (1.0 - (WAVE_COLS - 1 - i) / 14);
                }
                this.acc[i] =
                    cGridSq * laplacian -
                        biharmonicKappa * biharmonic -
                        gravityRestore * this.eta[i] -
                        (baseDamping + edgeSponge) * this.vel[i] +
                        ambientForce;
            }
            for (let i = 1; i < WAVE_COLS - 1; i++) {
                this.velTmp[i] = THREE.MathUtils.clamp(this.vel[i] + this.acc[i] * subDt, -10.0, 10.0);
            }
            this.velTmp[0] = this.velTmp[1] * 0.9;
            this.velTmp[WAVE_COLS - 1] = this.velTmp[WAVE_COLS - 2] * 0.9;
            // Subtle dispersive smoothing to eliminate grid-frequency Nyquist noise
            for (let i = 1; i < WAVE_COLS - 1; i++) {
                this.vel[i] = 0.972 * this.velTmp[i] + 0.014 * (this.velTmp[i - 1] + this.velTmp[i + 1]);
                this.eta[i] = THREE.MathUtils.clamp(this.eta[i] + this.vel[i] * subDt, -1.48, 1.48);
            }
            this.eta[0] = this.eta[1];
            this.eta[WAVE_COLS - 1] = this.eta[WAVE_COLS - 2];
        }
        // Update breaking crest foam, transverse 3D zPhase, and total wave kinetic energy
        let energySum = 0;
        for (let i = 1; i < WAVE_COLS - 1; i++) {
            const curv = -(this.eta[i - 1] - 2.0 * this.eta[i] + this.eta[i + 1]);
            const crestBreak = Math.max(0, curv * 18.0 + Math.abs(this.vel[i]) * 0.14 - 0.18);
            this.foam[i] = THREE.MathUtils.clamp(this.foam[i] * Math.exp(-dt * 1.45) + crestBreak * dt * 2.6, 0.0, 1.0);
            const targetZ = 0.24 * this.eta[i] * Math.cos(this.simTime * 2.3 + i * 0.065) + 0.024 * Math.sin(this.simTime * 1.7 + i * 0.09);
            this.zPhase[i] = THREE.MathUtils.lerp(this.zPhase[i], targetZ, 1.0 - Math.exp(-dt * 4.5));
            energySum += this.vel[i] * this.vel[i] + this.eta[i] * this.eta[i] * 2.5;
        }
        this.foam[0] = this.foam[1];
        this.foam[WAVE_COLS - 1] = this.foam[WAVE_COLS - 2];
        this.zPhase[0] = this.zPhase[1];
        this.zPhase[WAVE_COLS - 1] = this.zPhase[WAVE_COLS - 2];
        this.waveKineticEnergy = Math.sqrt(energySum / WAVE_COLS);
    }
    stepBuoyantRigidBodies(dt) {
        const GRAVITY = 15.8;
        const STRIPS = 7;
        for (let idx = 0; idx < this.bodies.length; idx++) {
            const b = this.bodies[idx];
            if (b.disabled)
                continue;
            // v2 entrance: resting on the floor until released
            if (this.simTime < b.releaseAt) {
                b.vx = 0;
                b.vy = 0;
                b.omegaZ = 0;
                continue;
            }
            if (idx === this.grabbedBodyIndex) {
                const prevY = b.y;
                const prevX = b.x;
                b.x = THREE.MathUtils.lerp(b.x, this.grabTargetX, 1.0 - Math.exp(-dt * 22.0));
                b.y = THREE.MathUtils.lerp(b.y, this.grabTargetY, 1.0 - Math.exp(-dt * 22.0));
                b.vx = (b.x - prevX) / dt;
                b.vy = (b.y - prevY) / dt;
                const targetTilt = THREE.MathUtils.clamp(-b.vx * 0.08, -Math.min(0.45, this.maxTilt), Math.min(0.45, this.maxTilt));
                b.rotZ = THREE.MathUtils.lerp(b.rotZ, targetTilt, 1.0 - Math.exp(-dt * 14.0));
                b.omegaZ = 0;
                // Displace water continuously while dunking or dragging block across surface
                const waterY = this.baseWaterY + this.sampleEtaAtWorldX(b.x);
                if (b.y - b.draftHalfHeight < waterY && b.y + b.draftHalfHeight > waterY - 0.8) {
                    // v7: a held letter pushes water aside more gently (it tore a deep V crater no water makes)
                    this.injectBodyRippleFeedback(b.x, b.width, b.vy * 0.18, b.vx * 0.2, dt);
                    if (Math.hypot(b.vx, b.vy) > 0.8 && Math.random() < 0.45) {
                        this.spawnBubbleCluster(b.x, Math.min(b.y, waterY - 0.1), 3, b.width * 0.4, 0.22, 0.85, false);
                    }
                }
                b.mesh.position.set(b.x, b.y, b.z);
                b.mesh.rotation.set(b.rotX, b.rotY, b.rotZ);
                continue;
            }
            // 7-Strip Archimedes Displaced-Volume Buoyancy & Torque Integration
            const cosR = Math.cos(b.rotZ);
            const sinR = Math.sin(b.rotZ);
            const halfSpan = b.width * 0.46;
            let totalUpAccel = -GRAVITY;
            let totalTorque = 0;
            let avgSubFrac = 0;
            let centerWaterVel = 0;
            for (let s = 0; s < STRIPS; s++) {
                const frac = s / (STRIPS - 1) - 0.5; // [-0.5, +0.5]
                const uLocal = frac * 2.0 * halfSpan;
                const stripWorldX = b.x + uLocal * cosR;
                const stripBotY = b.y + uLocal * sinR - b.draftHalfHeight;
                const waterY = this.baseWaterY + this.sampleEtaAtWorldX(stripWorldX);
                const waterVy = this.sampleVelAtWorldX(stripWorldX);
                const subFrac = THREE.MathUtils.clamp((waterY - stripBotY) / (2.0 * b.draftHalfHeight), 0.0, 1.0);
                const stripVy = b.vy + b.omegaZ * uLocal * cosR;
                // Density = 0.50 * rho_water => subFrac = 0.50 yields exact neutral equilibrium against GRAVITY
                const stripBuoyancy = 2.0 * GRAVITY * subFrac;
                const stripHydroDrag = (waterVy - stripVy) * (1.2 + subFrac * 5.6);
                const stripForce = (stripBuoyancy + stripHydroDrag) / STRIPS;
                totalUpAccel += stripForce;
                totalTorque += (uLocal / Math.max(halfSpan, 0.18)) * (stripBuoyancy / STRIPS) * (b.torqueGain * 0.055);
                avgSubFrac += subFrac / STRIPS;
                if (s === 3)
                    centerWaterVel = waterVy;
            }
            const localSlope = this.sampleSlopeAtWorldX(b.x);
            const waveAngle = Math.atan(localSlope);
            // Metacentric wave-slope restoring torque + hydrodynamic angular damping
            const angularAcc = totalTorque +
                (waveAngle * (b.isSpar ? 1.22 : 1.08) - b.rotZ) * (b.slopeStiffness * (0.25 + avgSubFrac * 0.95)) -
                b.omegaZ * (2.2 + avgSubFrac * 3.8);
            b.vy += totalUpAccel * dt;
            // Extra air/water quadratic drag to keep extreme drops bouncy yet stable
            b.vy *= Math.exp(-dt * (0.45 + avgSubFrac * 1.8));
            b.y = THREE.MathUtils.clamp(b.y + b.vy * dt, this.floorY + 0.27, 2.55);
            // v8: with no top bar, a body thrown up by a big crest is eased back before it leaves the top
            const highest = this.visibleTopY - (b.isSpar ? 1.95 : b.draftHalfHeight + 0.35);
            if (b.y > highest) {
                b.y -= (b.y - highest) * (1 - Math.exp(-dt * 14));
                if (b.vy > 0)
                    b.vy *= Math.exp(-dt * 30);
            }
            // v5: once the word has surfaced, the water under it is heavy: a body thrown down toward the
            // dock's words is slowed hard and eased back up before it reaches them
            if (this.simTime > b.releaseAt + 2.5) {
                const lowest = this.grabFloorY + b.draftHalfHeight + (b.isSpar ? 0.55 : 0.3);
                if (b.y < lowest) {
                    b.y += (lowest - b.y) * (1 - Math.exp(-dt * 12));
                    if (b.vy < 0)
                        b.vy *= Math.exp(-dt * 30);
                }
            }
            b.omegaZ = THREE.MathUtils.clamp(b.omegaZ + angularAcc * dt, -6.5, 6.5);
            // v8: the spar keeps a lower cap, its tall mast would swing out of frame
            const tiltCap = b.isSpar ? Math.min(this.maxTilt, 0.42) : this.maxTilt;
            b.rotZ = THREE.MathUtils.clamp(b.rotZ + b.omegaZ * dt, -tiltCap, tiltCap);
            // Horizontal wave-orbital surge + soft typographic station mooring tether
            const surgeForce = -localSlope * 5.2 * avgSubFrac;
            const mooringForce = (b.anchorX - b.x) * 7.2;
            b.vx = (b.vx + (surgeForce + mooringForce) * dt) * Math.exp(-dt * 3.6);
            b.x += b.vx * dt;
            // Subtle 3D cross-tank roll & yaw so bevelled 3D side extrusions shimmer dynamically
            const localZWave = this.sampleArrayAtWorldX(this.zPhase, b.x);
            const targetRotX = THREE.MathUtils.clamp(localZWave * 0.52 + Math.sin(this.simTime * 1.5 + idx) * 0.025, -0.22, 0.22);
            const targetRotY = THREE.MathUtils.clamp(localSlope * 0.24 + Math.cos(this.simTime * 1.2 + idx * 0.8) * 0.03, -0.24, 0.24);
            b.rotX = THREE.MathUtils.lerp(b.rotX, targetRotX, 1.0 - Math.exp(-dt * 6.0));
            b.rotY = THREE.MathUtils.lerp(b.rotY, targetRotY, 1.0 - Math.exp(-dt * 6.0));
            // v2: a body bursting up through the surface heaves a crest and sheds the air caught under it
            const centreWaterY = this.baseWaterY + this.sampleEtaAtWorldX(b.x);
            const isDeep = b.y < centreWaterY - b.draftHalfHeight * 0.35;
            if (b.wasDeep && !isDeep && b.vy > 0.9) {
                this.injectBodyRippleFeedback(b.x, b.width, b.vy * 0.5, 0, 1 / 30);
                this.spawnBubbleCluster(b.x, centreWaterY - 0.25, 10, b.width * 0.45, 0.5, 0.9, false);
                this.callbacks.onSplashThump?.(Math.min(0.75, b.vy * 0.22));
            }
            b.wasDeep = isDeep;
            // Two-way coupling: plunging block radiates displacement ripples & bubbles back into water
            const relPlungeVy = b.vy - centerWaterVel;
            if (relPlungeVy < -0.55 && avgSubFrac > 0.08 && avgSubFrac < 0.92) {
                this.injectBodyRippleFeedback(b.x, b.width, relPlungeVy * 0.24, b.vx * 0.15, dt);
                if (relPlungeVy < -1.45 && Math.random() < 0.35) {
                    this.spawnBubbleCluster(b.x, b.y - b.draftHalfHeight * 0.5, 4, b.width * 0.42, 0.25, 0.9, false);
                }
            }
        }
        // Soft neighbor bumper repulsion so heavily pitched blocks never overlap
        for (let i = 0; i < this.bodies.length - 1; i++) {
            const a = this.bodies[i];
            const b = this.bodies[i + 1];
            if (a.disabled || b.disabled)
                continue;
            const minGap = (a.width + b.width) * 0.5 + 0.07 - b.tuckLeft;
            const dist = b.x - a.x;
            if (dist < minGap) {
                const push = (minGap - dist) * 0.5;
                if (i !== this.grabbedBodyIndex)
                    a.x -= push;
                if (i + 1 !== this.grabbedBodyIndex)
                    b.x += push;
            }
        }
        for (let idx = 0; idx < this.bodies.length; idx++) {
            const b = this.bodies[idx];
            if (b.disabled)
                continue;
            // v3: a free body never drifts further than maxDrift from its mooring. Past the limit it loses
            // its outward speed and glides back (no snap, so a letter let go far away swims home)
            if (idx !== this.grabbedBodyIndex) {
                const drift = b.x - b.anchorX;
                if (Math.abs(drift) > this.maxDrift) {
                    if (Math.sign(b.vx) === Math.sign(drift))
                        b.vx *= -0.2;
                    const excess = drift - Math.sign(drift) * this.maxDrift;
                    b.x -= excess * (1 - Math.exp(-dt * 6));
                }
            }
            b.mesh.position.set(b.x, b.y, b.z);
            b.mesh.rotation.set(b.rotX, b.rotY, b.rotZ);
        }
    }
    injectBodyRippleFeedback(worldX, width, vyImpulse, vxImpulse, dt) {
        const centerCol = this.worldXToNormU(worldX) * (WAVE_COLS - 1);
        const halfCols = Math.max(3, Math.ceil((width / (this.flumeHalfWidth * 2.0)) * WAVE_COLS * 0.65));
        const minI = Math.max(1, Math.floor(centerCol - halfCols));
        const maxI = Math.min(WAVE_COLS - 2, Math.ceil(centerCol + halfCols));
        for (let i = minI; i <= maxI; i++) {
            const u = (i - centerCol) / halfCols;
            if (Math.abs(u) > 1.0)
                continue;
            const profile = (1.0 - 2.1 * u * u) * Math.cos(u * Math.PI * 0.5);
            this.vel[i] = THREE.MathUtils.clamp(this.vel[i] + (vyImpulse * profile - vxImpulse * u * 0.6) * dt * 16.0, -9.5, 9.5);
        }
    }
    recomputeSlopesAndTexture() {
        const dx = (this.flumeHalfWidth * 2.0) / (WAVE_COLS - 1);
        const inv2Dx = 1.0 / (2.0 * dx);
        for (let i = 1; i < WAVE_COLS - 1; i++) {
            this.slope[i] = (this.eta[i + 1] - this.eta[i - 1]) * inv2Dx;
        }
        this.slope[0] = (this.eta[1] - this.eta[0]) / dx;
        this.slope[WAVE_COLS - 1] = (this.eta[WAVE_COLS - 1] - this.eta[WAVE_COLS - 2]) / dx;
        for (let i = 0; i < WAVE_COLS; i++) {
            const base = i * 4;
            this.waveTexData[base] = this.eta[i];
            this.waveTexData[base + 1] = this.slope[i];
            this.waveTexData[base + 2] = this.foam[i];
            this.waveTexData[base + 3] = this.zPhase[i];
        }
        this.waveTexture.needsUpdate = true;
    }
    stepBubbles(dt, bubbleMesh) {
        // Gentle continuous oxygen micro-bubble stream + breaking-crest bubble entrainment
        // v3: only real wave action entrains bubbles; the faint residual slosh of a still tank does not
        const entrained = this.waveKineticEnergy > 0.05 ? this.waveKineticEnergy * 18.0 : 0;
        this.ambientBubbleAccum += dt * (1.8 * this.ambientScale + entrained);
        while (this.ambientBubbleAccum >= 1.0) {
            this.ambientBubbleAccum -= 1.0;
            const rx = (Math.random() * 2.0 - 1.0) * (this.flumeHalfWidth * 0.88);
            const localFoam = this.sampleArrayAtWorldX(this.foam, rx);
            const surfY = this.baseWaterY + this.sampleEtaAtWorldX(rx);
            if (localFoam > 0.28 && Math.random() < 0.7) {
                this.spawnSingleBubble(rx, surfY - 0.12 - Math.random() * 0.35, (Math.random() - 0.45) * 0.9, 0.018 + Math.random() * 0.032, 0.95);
            }
            else {
                this.spawnSingleBubble(rx, this.floorY + 0.17 + Math.random() * 0.55, (Math.random() - 0.45) * 0.85, 0.014 + Math.random() * 0.018, 0.65);
            }
        }
        for (let i = 0; i < MAX_BUBBLES; i++) {
            if (this.bActive[i] === 0) {
                bubbleMesh.setMatrixAt(i, this.zeroMat);
                continue;
            }
            const bx = this.bX[i];
            const r = this.bRadius[i];
            const localSlope = this.sampleSlopeAtWorldX(bx);
            const localWaveVy = this.sampleVelAtWorldX(bx);
            // Helical vortex wobble + wave orbital drift
            const angle = this.simTime * this.bWobbleFreq[i] + this.bPhase[i];
            const newX = bx + (Math.cos(angle) * this.bWobbleAmp[i] - localSlope * 0.42) * dt;
            const newZ = THREE.MathUtils.clamp(this.bZ[i] + Math.sin(angle) * this.bWobbleAmp[i] * 0.75 * dt, -1.35, 0.85);
            const newY = this.bY[i] + (this.bVy[i] + localWaveVy * 0.32) * dt;
            const surfY = this.baseWaterY + this.sampleEtaAtWorldX(newX);
            // Pop cleanly right before kissing the meniscus and emit micro-ripple
            if (newY >= surfY - r * 1.45 || Math.abs(newX) > this.flumeHalfWidth * 0.99) {
                this.bActive[i] = 0;
                const col = Math.round(this.worldXToNormU(newX) * (WAVE_COLS - 1));
                if (col > 1 && col < WAVE_COLS - 2) {
                    this.vel[col] += r * 2.4;
                }
                bubbleMesh.setMatrixAt(i, this.zeroMat);
                continue;
            }
            this.bX[i] = newX;
            this.bY[i] = newY;
            this.bZ[i] = newZ;
            // Slight oblate ellipsoid squash as real larger rising bubbles deform hydrodynamically
            const squash = 1.0 + Math.min(0.18, r * 3.2) * Math.sin(angle * 1.5);
            this.dummyPos.set(newX, newY, newZ);
            this.dummyScale.set(r * squash, r / Math.sqrt(squash), r * squash);
            this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
            bubbleMesh.setMatrixAt(i, this.dummyMat);
        }
        bubbleMesh.instanceMatrix.needsUpdate = true;
    }
}
