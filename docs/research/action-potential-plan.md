# Lesson 2 · The action potential: plan

Built on the research brief ([action-potential-sources.md](action-potential-sources.md)). Claim numbers (#1–#24) refer to that brief.

## The idea in one line
Zoom from the neuron into a tiny patch of its membrane and watch one spike happen, channel by channel. A live voltage graph is drawn by the **original 1952 Hodgkin–Huxley equations** (#23), not hand-animated.

## Where it lives
- A new card on the Level 1 home panel: **"Lesson 2 · The action potential →"**. The Axon hillock part also gets a "Watch a spike start here →" button.
- Entering the lesson: the camera flies to the axon initial segment, just past the hillock, where spikes start (#8). The neuron then fades and the membrane patch fades in.
- "← Back to the neuron" reverses this.

## What's on screen

**1. The membrane patch (3D)**
- A slab of membrane, with outside above and inside below.
- Few, readable parts:
  - **Na⁺ channels** (shape based on the Nav1.7 structure, #12), with an activation gate and an inactivation gate.
  - **K⁺ channels** (KcsA structure, #15), with one slow gate.
  - **K⁺ leak channels**, which keep the resting potential (#3).
  - **Na⁺/K⁺ pump** (#6), which cycles 3 out and 2 in (#5).
  - **Ions:** Na⁺ dots mostly outside, K⁺ dots mostly inside (#2).
- The model's own variables drive the visuals:
  - Na⁺ activation gates open with the model's activation variable m, and inactivation gates close with its inactivation variable h.
  - K⁺ gates open with its potassium variable n.
  - Ions flow through the channels at a rate proportional to the model's Na⁺ and K⁺ currents. So the animation literally is the model.
- A thin glow along the membrane shows its voltage: the inside tints from negative to positive.

**2. The voltage graph (at the top of the panel)**
- Voltage over time, from −80 to +60 mV.
- Dashed lines at rest (−65 in the model) and at "around threshold".
- The trace is drawn live as the simulation runs, with a moving dot synced to the 3D view.
- A small label reads "Hodgkin–Huxley model (1952)¹". Tapping it opens the source.

## The guided steps
Each step shows a short caption, one or two sentences in the panel, and a superscript citation. The simulation **pauses automatically at each phase**. The pause points come from the model's own output (threshold crossing, peak, crossing back through rest, lowest point), not from fixed times.

1. **At rest.** The inside sits negative, about −65 mV in this model and around −70 in mammalian neurons. K⁺ leaks out, and that sets the voltage (#1–3).
2. **The pump.** It spends energy to push 3 Na⁺ out and bring 2 K⁺ in, which keeps the gradients (#4–5).
3. **A nudge.** *You tap "Stimulate".* Input pushes the voltage up toward threshold (#7).
4. **Sodium rushes in.** Na⁺ channels open, Na⁺ floods in and the inside swings positive (#10–11).
5. **Sodium shuts, potassium opens.** Na⁺ channels inactivate, K⁺ flows out and the voltage falls (#13–14).
6. **The undershoot.** K⁺ channels are slow to close, so the voltage dips below rest (#16).
7. **Refractory.** *You tap "Stimulate" again straight away.* Nothing happens. A moment later a strong push works, but a weak one doesn't (#17–18).
8. **Back to rest.** Only a tiny fraction of the ions moved, and the pump tidies up (#22). Then: "This happens at each node, hop by hop, at up to ~120 m/s" (#20–21), with a button back to the neuron's Fire animation.

## The lab (after the steps)
- **Stimulus strength slider:** weak, medium or strong. Below threshold you get a small bump that fades. Above it you get the same full-size spike every time. That's all or none (#9), and it falls straight out of the model.
- **Second-pulse delay slider:** fire two pulses close together and see the second fail, then succeed as you spread them apart (#17).
- **Speed:** reuses the speed menu. The default plays one model millisecond per second.
- **The honest footnote, always visible:** "Squid giant axon at 6.3 °C. Mammalian spikes are faster (~1 ms) and rest nearer −70 mV (Bean 2007)."

## Sources, across the whole app
- **One sources file:** each reference has an id, authors, year, title, journal, DOI and a free link (PMC) where there is one.
- **Inline citations:** content text carries small superscript markers that open a source card.
- **A Sources page,** reachable from the panel footer on every screen, lists everything grouped by lesson. Each claim is shown with the sources behind it.
- **This lesson ships fully sourced.** The existing Level 1–3 text is marked "sources coming" until its own research pass.

## How the model is built (the technical part)
- **Equations:** the 1952 Hodgkin–Huxley equations, written in today's convention (voltage in absolute mV, rest shifted to −65 mV).
  - Standard values: g_Na 120, g_K 36, g_L 0.3 mS/cm²; E_Na +50, E_K −77, E_L −54.4 mV; C 1 µF/cm².
  - **Before build, I'll check these against the equations in the paper itself, and note how the shift was done.**
- **Integration:** a fixed small time step (0.01 ms). It runs in the browser, which is cheap.
- **Sanity checks**, written as tests: rest settles at −65 mV; one suprathreshold pulse gives a peak of about +40 mV; a subthreshold pulse gives no spike; a second pulse 2 ms later fails.

## Not in this pass
- Recall and quiz questions for this lesson. They'll come after, using the same recall system.
- Voice-over.
- Sources for the Level 1–3 content (a separate pass).

## Build order
1. The sources data file, citation markers and the Sources page.
2. The Hodgkin–Huxley engine, with its checks against the paper.
3. The voltage graph.
4. The membrane patch scene and the transition into it.
5. The guided steps.
6. The lab.
7. Testing at phone size.
