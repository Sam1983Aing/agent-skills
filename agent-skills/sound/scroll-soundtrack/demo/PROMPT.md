# Scroll Soundtrack demo prompts

## Minimal prompt

```text
Use $scroll-soundtrack to give this scroll page a sound that follows it: ask me what its heartbeat and its moments are, then build it behind a Sound switch that stays off until pressed.
```

## Recreate the demo

Use `$scroll-soundtrack` to build **Scroll Soundtrack** as one standalone HTML file with no build step, no library and no sound files. Treat `index.html` as the reference for look, sound, layout and accessibility.

### Experience

- A dark, warm watch page, "Calibre C.01 · Frozen in time": near-black `#0a0605`, an ember pool of light, faint marble veins, Marcellus for headlines, Manrope for copy, DM Mono for labels, the accent `#e39a5c`. A fine-line dial on the right whose seconds hand steps on each tick of the beat and holds while the beat is silent.
- Six pinned chapters with the Chronos copy: the hero ("The second / stands still."), the moment, the movement ("A heart at 2.5 Hz."), the anatomy with seven layers that light as they pass, the collection with four editions (the dial takes each one's colour), and Reserve. Under each, one "Listen ·" line saying what is heard there.
- The header holds the wordmark, the Sound switch (four fine bars and the word, flat while off, breathing in the accent while on) and Reserve. Until the first press a slow ring sits on the switch and a line under it says "1 Press Sound 2 then scroll".
- What you hear: five faint ticks a second in the hero, fainter as it leaves. A low hit and a slowed glass break where the second lets go, then silence. A bell as each chapter is reached (A minor pentatonic down the page, a low A at the end). The balance as a muffled heartbeat in the movement. A soft click per layer, a shimmer per edition with the beat back softly, and the last watch ticking clearly at the end. The beat drops to 40 percent under each accent and comes back over 1.6 s.
- An X-ray along the bottom draws the state stream live: a bar per beat (outlined at its level without the duck), a pin and a label per accent, the duck as a dashed line over the bars, the tick level, heart and scroll speed as lines under them, and the current values beside it. It runs muted before the first press.
- A panel bottom right names the technique and its stack and holds Replay (back to the top), Tour (the page scrolls itself in 12 s and rests at each chapter), X-ray and Ducking (off plays the layers stacked, the first try), with one line of notes.

### Implementation contract

- The page builds one state per frame, `{ t, v, tick, heart, events }`, and never plays a sound itself. A score (beat grid at 5 Hz, 0.12 s look-ahead on the audio clock, ducking, accent routing) turns states into notes, a costume turns notes into Web Audio nodes.
- No AudioContext before the first click on Sound. The master fades in and out with a 0.25 s time constant, and the context is suspended 1.2 s after it is turned off and while the tab is hidden.
- Crossings fire when the scroll passes a mark, arrivals after 0.15 s at rest in a chapter. A move over 40 vh in one frame crosses nothing. The same accent within 90 ms plays once.
- The same score and costume render any stream through an OfflineAudioContext to a WAV, and the page can walk a scripted scroll plan on a virtual clock, so a recorded clip gets its exact sound. Page time comes from `document.timeline`.
- Under `prefers-reduced-motion: reduce` the X-ray shows a composed still of an example stream and the dial holds. 390 px to 1440 px with no sideways scroll, every control reached with Tab and a visible focus ring, a clean console. Google Fonts by link is the only network request.

### Acceptance

- Rendered offline with the beat alone: onsets 200 ms apart while the watch runs, none while it is frozen, the heartbeat at 5 Hz and darker.
- Each accent starts within 60 ms of its event, and the two beats after it sit at 30 to 55 percent of their level, back above 90 percent by 1.8 s. Stacked does not move.
- Live: no AudioContext before the click, `running` after it, its clock moving while the page scrolls, `suspended` after the second click.

## Remix prompt

```text
Use $scroll-soundtrack on a scroll page for wireless noise-cancelling headphones: a cream page (#EDEAE3), black product photography, a near-black serif with one terracotta word per headline, five chapters (the hero, the drivers, noise cancelling, thirty hours of battery, buy). Ask the two questions first, then make the heartbeat a soft sub pulse at 2 Hz whose low-pass opens as the product comes closer, and the moments a hush that pulls everything to near silence as noise cancelling arrives, a stereo sweep across the drivers, a soft blip as each spec passes, and a low chord at the end. Keep the engine exactly as the skill sets it: one state per frame, the score's grid 0.12 s ahead on the audio clock, ducking to 40 percent and back over 1.6 s, crossings and arrivals with the 40 vh jump guard and the 90 ms merge, the switch off until pressed with the 0.25 s fade and the suspend after it, the offline render for a video, and the same checks.
```
