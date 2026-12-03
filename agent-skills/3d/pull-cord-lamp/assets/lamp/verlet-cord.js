import * as THREE from 'three';
export class VerletPullCord {
    group = new THREE.Group();
    linkCount = 28;
    nodeCount = 29;
    segLen = 0.112;
    anchorPos = new THREE.Vector3(3.16, 2.66, 1.56);
    // 18mm scaled mechanical switch plunger travel
    plungerRestOffset = 0.16;
    maxPlungerTravel = 0.34;
    detentFireTravel = 0.19;
    detentResetTravel = 0.065;
    plungerTravel = 0;
    plungerVel = 0;
    switchArmed = true;
    nodes = [];
    prevAngles;
    // Grab interaction state
    grabbedIndex = -1;
    grabTarget = new THREE.Vector3();
    pointerVelocity = new THREE.Vector3();
    lastGrabTarget = new THREE.Vector3();
    // Coupled torque output to overhead pendant
    coupledPendantTorque = 0;
    releaseAngularImpulse = 0;
    // 3D Meshes
    socketGroup = new THREE.Group();
    plungerMesh;
    beadInstanced;
    pinInstanced;
    acornGroup = new THREE.Group();
    couplingSegments = 24;
    couplingInstanced;
    couplingPoints = [];
    couplingCurve;
    curvePtA = new THREE.Vector3();
    curvePtB = new THREE.Vector3();
    // Reusable math scratch objects (zero per-frame GC churn)
    tmpVecA = new THREE.Vector3();
    tmpVecB = new THREE.Vector3();
    tmpVecC = new THREE.Vector3();
    tmpQuat = new THREE.Quaternion();
    tmpMat4 = new THREE.Matrix4();
    tmpScale = new THREE.Vector3(1, 1, 1);
    upAxis = new THREE.Vector3(0, 1, 0);
    downAxis = new THREE.Vector3(0, -1, 0);
    acornQuat = new THREE.Quaternion();
    callbacks;
    constructor(brassMaterial, darkMetalMaterial, cordFabricMaterial, callbacks) {
        this.callbacks = callbacks;
        this.prevAngles = new Float32Array(this.linkCount);
        // Initialize 29 Verlet nodes (0 = plunger eye, 1..27 = brass beads, 28 = heavy brass acorn)
        const startY = this.anchorPos.y - this.plungerRestOffset;
        for (let i = 0; i < this.nodeCount; i++) {
            const y = startY - i * this.segLen;
            const p = new THREE.Vector3(this.anchorPos.x, y, this.anchorPos.z);
            // Node 0 is pinned to plunger; Node 28 (solid brass acorn) is ~7.5x heavier than each bead link
            let invMass = 1.0;
            if (i === 0)
                invMass = 0.0;
            else if (i === this.nodeCount - 1)
                invMass = 0.135;
            else if (i === this.nodeCount - 2)
                invMass = 0.55;
            this.nodes.push({
                pos: p,
                prev: p.clone(),
                invMass,
            });
        }
        // 1. Build Machined Solid-Brass Rotary Canopy Switch Socket
        this.buildSwitchSocket(brassMaterial, darkMetalMaterial);
        // Reciprocating 18mm spring-loaded solid-brass plunger shaft + eyelet collar
        const plungerGeo = new THREE.LatheGeometry([
            new THREE.Vector2(0.0, -0.17),
            new THREE.Vector2(0.028, -0.17),
            new THREE.Vector2(0.036, -0.145),
            new THREE.Vector2(0.022, -0.12),
            new THREE.Vector2(0.022, 0.24),
            new THREE.Vector2(0.0, 0.24),
        ], 28);
        this.plungerMesh = new THREE.Mesh(plungerGeo, brassMaterial);
        this.socketGroup.add(this.plungerMesh);
        this.group.add(this.socketGroup);
        // 2. Build 28 Instanced Gleaming Brass Beads & Connecting Pins
        const beadGeo = new THREE.SphereGeometry(0.039, 24, 18);
        this.beadInstanced = new THREE.InstancedMesh(beadGeo, brassMaterial, this.linkCount);
        this.beadInstanced.receiveShadow = true;
        this.beadInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.group.add(this.beadInstanced);
        const pinGeo = new THREE.CylinderGeometry(0.011, 0.011, 1.0, 10);
        this.pinInstanced = new THREE.InstancedMesh(pinGeo, brassMaterial, this.linkCount);
        this.pinInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.group.add(this.pinInstanced);
        // 3. Build Heavy Lathe-Turned Solid Brass Acorn Weight
        this.buildBrassAcorn(brassMaterial, darkMetalMaterial);
        this.group.add(this.acornGroup);
        // 4. Braided Catenary Tension Cord Coupling to Central Pendant Cable (zero-allocation InstancedMesh)
        for (let i = 0; i < 5; i++) {
            this.couplingPoints.push(new THREE.Vector3());
        }
        this.couplingCurve = new THREE.CatmullRomCurve3(this.couplingPoints);
        const segGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.0, 10);
        this.couplingInstanced = new THREE.InstancedMesh(segGeo, cordFabricMaterial, this.couplingSegments);
        this.couplingInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.group.add(this.couplingInstanced);
        this.syncVisualMeshes(new THREE.Vector3(0, 3.45, 1.48));
    }
    buildSwitchSocket(brassMaterial, darkMetalMaterial) {
        // Upper ceiling drop stem
        const dropStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.85, 16), darkMetalMaterial);
        dropStem.position.set(0, 1.06, 0);
        this.socketGroup.add(dropStem);
        // Stepped lathe-turned solid brass rotary switch bell housing
        const housingProfile = [
            new THREE.Vector2(0.038, -0.05),
            new THREE.Vector2(0.076, -0.05),
            new THREE.Vector2(0.084, -0.02),
            new THREE.Vector2(0.084, 0.05),
            new THREE.Vector2(0.098, 0.068),
            new THREE.Vector2(0.098, 0.125),
            new THREE.Vector2(0.082, 0.145),
            new THREE.Vector2(0.082, 0.23),
            new THREE.Vector2(0.048, 0.27),
            new THREE.Vector2(0.0, 0.27),
        ];
        const housingGeo = new THREE.LatheGeometry(housingProfile, 36);
        const housingMesh = new THREE.Mesh(housingGeo, brassMaterial);
        housingMesh.receiveShadow = true;
        this.socketGroup.add(housingMesh);
        // Subtle dark anodized rotary switch band
        const bandMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.101, 0.101, 0.036, 32), darkMetalMaterial);
        bandMesh.position.set(0, 0.096, 0);
        this.socketGroup.add(bandMesh);
        this.socketGroup.position.copy(this.anchorPos);
    }
    buildBrassAcorn(brassMaterial, darkMetalMaterial) {
        // Top swivel bail torus ring
        const bailGeo = new THREE.TorusGeometry(0.034, 0.011, 14, 26);
        const bailMesh = new THREE.Mesh(bailGeo, brassMaterial);
        bailMesh.position.set(0, -0.022, 0);
        this.acornGroup.add(bailMesh);
        // Lathe-turned solid brass acorn weight with precision V-grooved collar & turned finial pip
        const acornProfile = [
            new THREE.Vector2(0.0, -0.52), // Bottom finial tip
            new THREE.Vector2(0.024, -0.512), // Turned finial pip
            new THREE.Vector2(0.032, -0.494),
            new THREE.Vector2(0.018, -0.478), // Crisp neck undercut above pip
            new THREE.Vector2(0.056, -0.43), // Lower tapered acorn cone
            new THREE.Vector2(0.098, -0.355),
            new THREE.Vector2(0.126, -0.275), // Fullest solid-brass ogee belly
            new THREE.Vector2(0.132, -0.215),
            new THREE.Vector2(0.124, -0.165),
            new THREE.Vector2(0.136, -0.148), // Knurled/stepped upper acorn cap rim
            new THREE.Vector2(0.136, -0.122),
            new THREE.Vector2(0.114, -0.112), // V-groove 1
            new THREE.Vector2(0.132, -0.102),
            new THREE.Vector2(0.132, -0.084),
            new THREE.Vector2(0.112, -0.074), // V-groove 2
            new THREE.Vector2(0.126, -0.064),
            new THREE.Vector2(0.092, -0.044),
            new THREE.Vector2(0.044, -0.036),
            new THREE.Vector2(0.0, -0.036),
        ];
        const acornGeo = new THREE.LatheGeometry(acornProfile, 48);
        acornGeo.computeVertexNormals();
        const acornMesh = new THREE.Mesh(acornGeo, brassMaterial);
        acornMesh.receiveShadow = true;
        this.acornGroup.add(acornMesh);
        // Precision dark recessed inlay ring inside upper collar groove for crisp visual machining contrast
        const inlayRing = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.012, 36), darkMetalMaterial);
        inlayRing.position.set(0, -0.112, 0);
        this.acornGroup.add(inlayRing);
    }
    setAnchorX(newX) {
        const dx = newX - this.anchorPos.x;
        if (Math.abs(dx) < 1e-4)
            return;
        this.anchorPos.x = newX;
        this.socketGroup.position.x = newX;
        for (const n of this.nodes) {
            n.pos.x += dx;
            n.prev.x += dx;
        }
    }
    get isDragging() {
        return this.grabbedIndex >= 0;
    }
    get acornWorldPosition() {
        return this.tmpVecC.set(this.nodes[this.nodeCount - 1].pos.x, this.nodes[this.nodeCount - 1].pos.y - 0.26, this.nodes[this.nodeCount - 1].pos.z);
    }
    /**
     * Hit-tests pointer ray against the solid brass acorn (extra-generous radius) and all 28 chain links
     */
    hitTestRay(ray) {
        // Check brass acorn center first with generous 0.48 world-unit tactile radius
        const acornCenter = this.tmpVecA.set(this.nodes[this.nodeCount - 1].pos.x, this.nodes[this.nodeCount - 1].pos.y - 0.24, this.nodes[this.nodeCount - 1].pos.z);
        const closestOnRay = this.tmpVecB;
        ray.closestPointToPoint(acornCenter, closestOnRay);
        const acornDistSq = closestOnRay.distanceToSquared(acornCenter);
        if (acornDistSq <= 0.48 * 0.48) {
            return {
                nodeIndex: this.nodeCount - 1,
                hitPoint: acornCenter.clone(),
                distanceSq: acornDistSq,
            };
        }
        // Check chain links 2..28 with generous 0.28 radius grab corridor
        let bestIdx = -1;
        let bestDistSq = 0.28 * 0.28;
        const bestPt = new THREE.Vector3();
        for (let i = 2; i < this.nodeCount; i++) {
            const p = this.nodes[i].pos;
            ray.closestPointToPoint(p, closestOnRay);
            const dSq = closestOnRay.distanceToSquared(p);
            if (dSq < bestDistSq) {
                bestDistSq = dSq;
                bestIdx = i;
                bestPt.copy(p);
            }
        }
        if (bestIdx >= 0) {
            return {
                nodeIndex: bestIdx,
                hitPoint: bestPt,
                distanceSq: bestDistSq,
            };
        }
        return null;
    }
    beginGrab(nodeIndex, worldPos) {
        this.grabbedIndex = THREE.MathUtils.clamp(nodeIndex, 1, this.nodeCount - 1);
        this.grabTarget.copy(worldPos);
        // Offset upward if user clicked lower body of the acorn so node[28] doesn't jump
        if (this.grabbedIndex === this.nodeCount - 1) {
            this.grabTarget.copy(this.nodes[this.grabbedIndex].pos);
        }
        this.lastGrabTarget.copy(this.grabTarget);
        this.pointerVelocity.set(0, 0, 0);
    }
    updateGrab(worldPos, dt) {
        if (this.grabbedIndex < 0)
            return;
        this.grabTarget.copy(worldPos);
        this.grabTarget.z = THREE.MathUtils.clamp(this.grabTarget.z, 0.32, 2.8);
        if (dt > 1e-4) {
            const instVx = (this.grabTarget.x - this.lastGrabTarget.x) / dt;
            const instVy = (this.grabTarget.y - this.lastGrabTarget.y) / dt;
            this.pointerVelocity.x = THREE.MathUtils.lerp(this.pointerVelocity.x, instVx, 0.42);
            this.pointerVelocity.y = THREE.MathUtils.lerp(this.pointerVelocity.y, instVy, 0.42);
        }
        this.lastGrabTarget.copy(this.grabTarget);
    }
    endGrab() {
        if (this.grabbedIndex < 0)
            return 0;
        // Impart smoothed flick velocity into lower chain nodes and coupled overhead pendant
        const idx = this.grabbedIndex;
        const vx = THREE.MathUtils.clamp(this.pointerVelocity.x, -11.0, 11.0);
        const vy = THREE.MathUtils.clamp(this.pointerVelocity.y, -9.0, 9.0);
        // Apply physical velocity profile along the chain
        const pseudoDt = 1 / 240;
        for (let i = 1; i < this.nodeCount; i++) {
            const weight = Math.pow(i / Math.max(1, idx), 1.15);
            const clampedW = Math.min(1.25, weight);
            this.nodes[i].prev.x = this.nodes[i].pos.x - vx * clampedW * pseudoDt;
            this.nodes[i].prev.y = this.nodes[i].pos.y - vy * 0.45 * clampedW * pseudoDt;
        }
        // Coupled angular velocity impulse transferred via tension cord to the pendant lamp
        const lateralOffset = this.nodes[idx].pos.x - this.anchorPos.x;
        const impulse = THREE.MathUtils.clamp(vx * 0.24 + lateralOffset * 0.42, -2.1, 2.1);
        this.grabbedIndex = -1;
        this.pointerVelocity.set(0, 0, 0);
        this.releaseAngularImpulse = impulse;
        return impulse;
    }
    /**
     * Tactile switch plunger snap + micro-ripple when user clicks a UI pill directly
     * (stays below detentFireTravel so it does not double-cycle the mode)
     */
    triggerPillSwitchTug() {
        this.plungerTravel = 0.145;
        this.plungerVel = -0.9;
        const pseudoDt = 1 / 240;
        for (let i = 1; i < this.nodeCount; i++) {
            const frac = i / (this.nodeCount - 1);
            const wave = Math.sin(frac * Math.PI) * 0.06;
            this.nodes[i].prev.x = this.nodes[i].pos.x - (0.38 * frac + wave) * pseudoDt;
            this.nodes[i].prev.y = this.nodes[i].pos.y + 0.25 * pseudoDt;
        }
    }
    /**
     * Deterministic dramatic swing setup for QA & showcase choreography:
     * Places the 28-node chain into a physical taut arc swinging outward so at t = +450ms it peaks ~25 deg
     */
    triggerDramaticSwing(initialAngleRad, outwardAngularVel) {
        this.grabbedIndex = -1;
        this.pointerVelocity.set(0, 0, 0);
        this.plungerTravel = 0.0;
        this.plungerVel = 0.0;
        this.switchArmed = true;
        const topX = this.anchorPos.x;
        const topY = this.anchorPos.y - this.plungerRestOffset;
        const topZ = this.anchorPos.z;
        const pseudoDt = 1 / 480; // matches 8 substeps @ 60fps
        let curX = topX;
        let curY = topY;
        for (let i = 0; i < this.nodeCount; i++) {
            const s = i / (this.nodeCount - 1);
            const pz = topZ + Math.sin(s * Math.PI) * 0.04;
            if (i > 0) {
                // Smooth progressive catenary tangent so every link is at exact inextensible segLen
                const segAngle = initialAngleRad * (0.76 + 0.36 * s);
                curX += Math.sin(segAngle) * this.segLen;
                curY -= Math.cos(segAngle) * this.segLen;
            }
            this.nodes[i].pos.set(curX, curY, pz);
            const radialDist = i * this.segLen;
            const localAngle = initialAngleRad * (0.76 + 0.24 * s);
            const vTangential = outwardAngularVel * radialDist;
            const vx = Math.cos(localAngle) * vTangential;
            const vy = Math.sin(localAngle) * vTangential;
            this.nodes[i].prev.set(curX - vx * pseudoDt, curY - vy * pseudoDt, pz);
        }
    }
    step(frameDt, pendantAngle, pendantAngularVel, pendantSplitterWorld) {
        const clampedDt = Math.min(frameDt, 0.033);
        const substeps = 8;
        const dt = clampedDt / substeps;
        const gravity = -21.5; // Crisp gallery scale gravity (~2.2x world-unit meter scale)
        // 1. Update 18mm spring-loaded rotary canopy microswitch plunger
        const restTopY = this.anchorPos.y - this.plungerRestOffset;
        if (this.grabbedIndex > 0) {
            const chainSpan = this.grabbedIndex * this.segLen;
            const dx = this.grabTarget.x - this.anchorPos.x;
            const dy = this.grabTarget.y - restTopY;
            const dz = this.grabTarget.z - this.anchorPos.z;
            const pullDist = Math.hypot(dx, dy, dz);
            // Only downward pull components actuate the canopy plunger
            const rawExtension = dy < 0 ? Math.max(0, pullDist - chainSpan) : 0;
            // Tactile mechanical leaf-spring detent resistance curve
            let targetTravel = 0;
            if (rawExtension < 0.21) {
                // Firm pre-detent spring build-up
                targetTravel = rawExtension * 0.78;
            }
            else {
                // Cam snaps past detent threshold up to 18mm hard stop
                targetTravel = Math.min(this.maxPlungerTravel, 0.195 + (rawExtension - 0.21) * 0.85);
            }
            this.plungerTravel = THREE.MathUtils.lerp(this.plungerTravel, targetTravel, 0.48);
            this.plungerVel = 0;
            // Coupled torque onto overhead pendant while user pulls/tugs the cord
            const lateralPull = THREE.MathUtils.clamp(dx, -2.4, 2.4);
            const downwardTensionTorque = (this.plungerTravel / this.maxPlungerTravel) * 0.26;
            this.coupledPendantTorque = lateralPull * 0.78 + downwardTensionTorque;
        }
        else {
            // Spring-damper return of brass switch plunger
            const kSpring = 290.0;
            const cDamp = 24.0;
            const accel = -kSpring * this.plungerTravel - cDamp * this.plungerVel;
            this.plungerVel += accel * clampedDt;
            this.plungerTravel += this.plungerVel * clampedDt;
            if (this.plungerTravel < 0) {
                this.plungerTravel = 0;
                this.plungerVel = 0;
            }
            else if (this.plungerTravel > this.maxPlungerTravel) {
                this.plungerTravel = this.maxPlungerTravel;
                this.plungerVel = 0;
            }
            // Gentle sympathetic sway coupling from heavy swinging pendant back into the pull-cord
            const bottomOffset = this.nodes[this.nodeCount - 1].pos.x - this.anchorPos.x;
            this.coupledPendantTorque = THREE.MathUtils.clamp(bottomOffset * 0.16, -0.45, 0.45);
        }
        // Two-stage hysteresis rotary switch CLICK-SNICK detection
        if (this.switchArmed && this.plungerTravel >= this.detentFireTravel) {
            this.switchArmed = false;
            this.callbacks.onSwitchDetentClick();
            // Tiny crisp mechanical snap-recoil impulse down the brass beads
            for (let i = 1; i < this.nodeCount; i++) {
                this.nodes[i].prev.y += 0.0022;
            }
        }
        else if (!this.switchArmed && this.plungerTravel <= this.detentResetTravel) {
            this.switchArmed = true;
            this.callbacks.onSwitchReturnSnick();
        }
        const pinX = this.anchorPos.x;
        const pinY = restTopY - this.plungerTravel;
        const pinZ = this.anchorPos.z;
        // Clamped grab target so inextensible brass links never separate under extreme pointer drag
        const effectiveGrabPos = this.tmpVecA;
        if (this.grabbedIndex > 0) {
            const maxReach = this.grabbedIndex * this.segLen;
            effectiveGrabPos.copy(this.grabTarget);
            const vx = effectiveGrabPos.x - pinX;
            const vy = effectiveGrabPos.y - pinY;
            const vz = effectiveGrabPos.z - pinZ;
            const d = Math.hypot(vx, vy, vz);
            if (d > maxReach && d > 1e-5) {
                const s = maxReach / d;
                effectiveGrabPos.set(pinX + vx * s, pinY + vy * s, pinZ + vz * s);
            }
        }
        // 2. Substepped Verlet integration + PBD distance & ball-chain bend constraints
        const damping = 0.9968;
        const minSkipDist = this.segLen * 1.88; // Ball-chain mechanical lock radius (~28 deg max inter-bead bend)
        const sympatheticAccelX = -pendantAngularVel * 0.42 - Math.sin(pendantAngle) * 0.35;
        for (let stepIdx = 0; stepIdx < substeps; stepIdx++) {
            this.nodes[0].pos.set(pinX, pinY, pinZ);
            this.nodes[0].prev.set(pinX, pinY, pinZ);
            for (let i = 1; i < this.nodeCount; i++) {
                const n = this.nodes[i];
                const vx = (n.pos.x - n.prev.x) * damping;
                const vy = (n.pos.y - n.prev.y) * damping;
                const vz = (n.pos.z - n.prev.z) * damping;
                n.prev.copy(n.pos);
                // Subtle Z restoring draft toward anchor Z plane so cord stays framed nicely
                const zRestore = (pinZ - n.pos.z) * 1.8;
                n.pos.x += vx + sympatheticAccelX * dt * dt;
                n.pos.y += vy + gravity * dt * dt;
                n.pos.z += vz + zRestore * dt * dt;
            }
            // 14 Gauss-Seidel constraint relaxation passes
            for (let iter = 0; iter < 14; iter++) {
                this.nodes[0].pos.set(pinX, pinY, pinZ);
                if (this.grabbedIndex > 0) {
                    this.nodes[this.grabbedIndex].pos.lerp(effectiveGrabPos, 0.82);
                }
                // Primary inextensible link distance constraints
                for (let i = 0; i < this.linkCount; i++) {
                    const nA = this.nodes[i];
                    const nB = this.nodes[i + 1];
                    const dx = nB.pos.x - nA.pos.x;
                    const dy = nB.pos.y - nA.pos.y;
                    const dz = nB.pos.z - nA.pos.z;
                    const dist = Math.hypot(dx, dy, dz);
                    if (dist < 1e-6)
                        continue;
                    const wA = i === this.grabbedIndex ? 0.02 : nA.invMass;
                    const wB = i + 1 === this.grabbedIndex ? 0.02 : nB.invMass;
                    const wSum = wA + wB;
                    if (wSum <= 0)
                        continue;
                    const diff = (dist - this.segLen) / (dist * wSum);
                    nA.pos.x += dx * diff * wA;
                    nA.pos.y += dy * diff * wA;
                    nA.pos.z += dz * diff * wA;
                    nB.pos.x -= dx * diff * wB;
                    nB.pos.y -= dy * diff * wB;
                    nB.pos.z -= dz * diff * wB;
                }
                // Ball-chain minimum bend-radius constraints (skip-1 links cannot fold sharper than brass socket lock)
                for (let i = 0; i < this.nodeCount - 2; i++) {
                    const nA = this.nodes[i];
                    const nC = this.nodes[i + 2];
                    const dx = nC.pos.x - nA.pos.x;
                    const dy = nC.pos.y - nA.pos.y;
                    const dz = nC.pos.z - nA.pos.z;
                    const dist = Math.hypot(dx, dy, dz);
                    if (dist >= minSkipDist || dist < 1e-6)
                        continue;
                    const wA = i === this.grabbedIndex ? 0.02 : nA.invMass;
                    const wC = i + 2 === this.grabbedIndex ? 0.02 : nC.invMass;
                    const wSum = wA + wC;
                    if (wSum <= 0)
                        continue;
                    const diff = ((dist - minSkipDist) / (dist * wSum)) * 0.45;
                    nA.pos.x += dx * diff * wA;
                    nA.pos.y += dy * diff * wA;
                    nA.pos.z += dz * diff * wA;
                    nC.pos.x -= dx * diff * wC;
                    nC.pos.y -= dy * diff * wC;
                    nC.pos.z -= dz * diff * wC;
                }
                // Plaster wall collision plane (keep beads & acorn cleanly in front of z = 0 wall)
                for (let i = 1; i < this.nodeCount; i++) {
                    const minZ = i === this.nodeCount - 1 ? 0.24 : 0.14;
                    if (this.nodes[i].pos.z < minZ) {
                        this.nodes[i].pos.z = minZ;
                    }
                }
            }
        }
        // 3. Measure inter-link curvature velocity for procedural metallic bead-clink foley
        if (clampedDt > 1e-4) {
            let angleDeltaSum = 0;
            for (let i = 0; i < this.linkCount; i++) {
                const a = this.nodes[i].pos;
                const b = this.nodes[i + 1].pos;
                const ang = Math.atan2(b.x - a.x, -(b.y - a.y));
                angleDeltaSum += Math.abs(ang - this.prevAngles[i]);
                this.prevAngles[i] = ang;
            }
            const curvatureVel = angleDeltaSum / clampedDt;
            this.callbacks.onBeadChainMotion(curvatureVel);
        }
        // 4. Sync all 3D visual meshes
        this.syncVisualMeshes(pendantSplitterWorld);
    }
    syncVisualMeshes(pendantSplitterWorld) {
        // Update reciprocating 18mm brass switch plunger
        this.plungerMesh.position.set(0, -this.plungerTravel, 0);
        // Update 28 instanced solid-brass beads + connecting link pins
        for (let i = 0; i < this.linkCount; i++) {
            const pA = this.nodes[i].pos;
            const pB = this.nodes[i + 1].pos;
            // Connecting pin centered between pA and pB
            this.tmpVecA.subVectors(pB, pA);
            const len = this.tmpVecA.length();
            if (len > 1e-5) {
                this.tmpVecB.copy(this.tmpVecA).multiplyScalar(1 / len);
                this.tmpQuat.setFromUnitVectors(this.upAxis, this.tmpVecB);
            }
            else {
                this.tmpQuat.identity();
            }
            this.tmpVecB.addVectors(pA, pB).multiplyScalar(0.5);
            this.tmpScale.set(1, Math.max(0.02, len), 1);
            this.tmpMat4.compose(this.tmpVecB, this.tmpQuat, this.tmpScale);
            this.pinInstanced.setMatrixAt(i, this.tmpMat4);
            // Bead sphere placed at node i+1 (for i = 27, small top bead collar right above acorn bail)
            const beadScale = i === this.linkCount - 1 ? 0.84 : 1.0;
            this.tmpScale.set(beadScale, beadScale, beadScale);
            this.tmpQuat.identity();
            this.tmpMat4.compose(pB, this.tmpQuat, this.tmpScale);
            this.beadInstanced.setMatrixAt(i, this.tmpMat4);
        }
        this.pinInstanced.instanceMatrix.needsUpdate = true;
        this.beadInstanced.instanceMatrix.needsUpdate = true;
        // Orient heavy lathe-turned solid brass acorn smoothly along final link tangent
        const nPrev = this.nodes[this.nodeCount - 2].pos;
        const nTip = this.nodes[this.nodeCount - 1].pos;
        this.tmpVecA.subVectors(nTip, nPrev);
        if (this.tmpVecA.lengthSq() > 1e-6) {
            this.tmpVecA.normalize();
            this.tmpQuat.setFromUnitVectors(this.downAxis, this.tmpVecA);
            this.acornQuat.slerp(this.tmpQuat, 0.45);
        }
        this.acornGroup.position.copy(nTip);
        this.acornGroup.quaternion.copy(this.acornQuat);
        // Update braided catenary tension cord linking the central pendant cable to the right-hand switch housing
        const pStart = pendantSplitterWorld;
        const pEnd = this.tmpVecB.set(this.anchorPos.x - 0.08, this.anchorPos.y + 0.16, this.anchorPos.z);
        const tensionLift = Math.min(0.22, this.plungerTravel * 0.55);
        const sag = 0.34 - tensionLift;
        this.couplingPoints[0].copy(pStart);
        this.couplingPoints[1].lerpVectors(pStart, pEnd, 0.25).y -= sag * 0.72;
        this.couplingPoints[2].lerpVectors(pStart, pEnd, 0.5).y -= sag;
        this.couplingPoints[3].lerpVectors(pStart, pEnd, 0.75).y -= sag * 0.72;
        this.couplingPoints[4].copy(pEnd);
        for (let i = 0; i < this.couplingSegments; i++) {
            this.couplingCurve.getPoint(i / this.couplingSegments, this.curvePtA);
            this.couplingCurve.getPoint((i + 1) / this.couplingSegments, this.curvePtB);
            this.tmpVecA.subVectors(this.curvePtB, this.curvePtA);
            const segL = this.tmpVecA.length();
            if (segL > 1e-5) {
                this.tmpVecB.copy(this.tmpVecA).multiplyScalar(1 / segL);
                this.tmpQuat.setFromUnitVectors(this.upAxis, this.tmpVecB);
            }
            else {
                this.tmpQuat.identity();
            }
            this.tmpVecB.addVectors(this.curvePtA, this.curvePtB).multiplyScalar(0.5);
            this.tmpScale.set(1, segL * 1.06, 1);
            this.tmpMat4.compose(this.tmpVecB, this.tmpQuat, this.tmpScale);
            this.couplingInstanced.setMatrixAt(i, this.tmpMat4);
        }
        this.couplingInstanced.instanceMatrix.needsUpdate = true;
    }
}
