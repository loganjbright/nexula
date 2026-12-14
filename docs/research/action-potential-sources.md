# Lesson 2 · The action potential: research brief

Every claim the lesson will make, matched to the source that supports it. Every citation below was checked online (DOI, journal, volume, pages) on 7 Dec 2026. Nothing here comes from memory alone.

**How the sources are ranked**
- **Primary:** the original experiment or discovery. This is the strongest evidence, and it's what a sceptic will look for.
- **Review:** a modern peer-reviewed summary by an expert. It's how we know the primary result still holds, and it's the source for numbers in *mammalian* neurons.
- **Textbook:** the standard teaching reference. Use it for general framing only, never as the only source for a specific number.

**Open access:** the J Physiol papers from 1914–1955 are free on PubMed Central (PMC), so visitors to the Sources page can read the originals.

---

## A. At rest

| # | Claim in the lesson | Best source | Type |
|---|---|---|---|
| 1 | At rest the inside of a neuron is negative, typically around −70 mV, and the exact value varies by cell type (roughly −60 to −80). | Purves et al. 2018 *Neuroscience* 6e; Kandel et al. 2021 *Principles of Neural Science* 6e. For measured ranges across real neuron types, use Tripathy et al. 2014 (NeuroElectro). | Textbook + data |
| 2 | Sodium is concentrated outside the cell and potassium inside. | Hodgkin & Katz 1949 | Primary |
| 3 | The resting potential is set mainly by the membrane's leakiness to potassium, and the voltage follows from the ion gradients (Goldman–Hodgkin–Katz). | Hodgkin & Katz 1949 | Primary |
| 4 | The sodium–potassium pump uses energy (ATP) to keep those gradients. | Skou 1957 (discovered the pump; Nobel 1997); Hodgkin & Keynes 1955 (active transport in nerve axons) | Primary |
| 5 | Each cycle pushes 3 Na⁺ out and brings 2 K⁺ in. | Post & Jolly 1957 | Primary |
| 6 | What the pump looks like, for the 3D model. | Morth et al. 2007 (crystal structure) | Primary |

## B. Reaching threshold

| # | Claim | Best source | Type |
|---|---|---|---|
| 7 | Small inputs nudge the voltage up. Past a threshold, often around −55 mV in mammalian neurons, a spike fires. | Bean 2007 | Review |
| 8 | The spike starts in the axon initial segment, just past the hillock, because sodium channels are packed densely there. | Kole et al. 2008 (primary); Kole & Stuart 2012 (review) | Primary + review |
| 9 | It's all or none: a stimulus below threshold produces nothing, and anything above it produces the same full-size spike. | Adrian 1914 | Primary |

## C. The rising phase

| # | Claim | Best source | Type |
|---|---|---|---|
| 10 | Voltage-gated sodium channels open, Na⁺ rushes in, and the inside swings positive (the "overshoot"). | Hodgkin & Katz 1949 (the sodium hypothesis); Hodgkin & Huxley 1952a (the currents measured directly) | Primary |
| 11 | Channels are individual proteins that flick open and shut. | Neher & Sakmann 1976 (first single-channel recordings; Nobel 1991) | Primary |
| 12 | What a sodium channel looks like, for the 3D model. | Noda et al. 1984 (first sodium channel protein sequence); Shen et al. 2019 (high-resolution human Nav1.7 structure) | Primary |

## D. The falling phase and the undershoot

| # | Claim | Best source | Type |
|---|---|---|---|
| 13 | Sodium channels inactivate (they shut and lock) within about a millisecond. | Hodgkin & Huxley 1952b ("dual effect") | Primary |
| 14 | Potassium channels open more slowly, K⁺ flows out, and the voltage falls back. | Hodgkin & Huxley 1952a | Primary |
| 15 | What a potassium channel looks like, and how it lets K⁺ through but not Na⁺. | Doyle et al. 1998 (MacKinnon lab; Nobel 2003) | Primary |
| 16 | The voltage dips below rest (the afterhyperpolarisation) because K⁺ channels are slow to close. | Hodgkin & Huxley 1952c (the model); Bean 2007 | Primary + review |

## E. The refractory period

| # | Claim | Best source | Type |
|---|---|---|---|
| 17 | Straight after a spike, no stimulus can fire another (the absolute refractory period). A little later, only a stronger one can (the relative refractory period). | Hodgkin & Huxley 1952c (the model reproduces both); Kandel 2021 for the framing | Primary + textbook |
| 18 | That's why signals only travel one way down the axon. | Kandel 2021; Purves 2018 | Textbook |

## F. Timing and scale

| # | Claim | Best source | Type |
|---|---|---|---|
| 19 | A spike in a mammalian neuron lasts around a millisecond, and some cell types are much briefer. | Bean 2007 | Review |
| 20 | Myelinated fibres conduct at up to about 120 m/s. Hursh measured 8–117 m/s in cat nerves, with speed scaling roughly with fibre diameter. | Hursh 1939 | Primary |
| 21 | In myelinated axons the spike jumps from node to node (saltatory conduction). This is already in Level 1. | Huxley & Stämpfli 1949 | Primary |
| 22 | Only a tiny fraction of the ions cross during one spike, so the concentrations barely change. | Hille 2001 *Ion Channels of Excitable Membranes* 3e; Purves 2018 | Textbook. Chapter and page still to confirm before launch. |

## G. The model that drives the animation

| # | Claim | Best source | Type |
|---|---|---|---|
| 23 | The voltage graph and the opening and closing of channels on screen are computed from the Hodgkin–Huxley equations, not hand-animated. | Hodgkin & Huxley 1952c; Nobel Prize 1963 | Primary |
| 24 | The equations in today's convention, with voltage in absolute mV and rest at −65 mV. | Gerstner et al. 2014 *Neuronal Dynamics* §2.2 (free online) | Textbook |

**One decision for you (see "Decisions" below):** Gerstner's Table 2.1 isn't the original squid parameter set. Its caption says the values were "fitted on pyramidal neurons of the cortex". The original 1952 parameters come from the squid giant axon at 6.3 °C.

---

## Full references

**Primary papers**
1. Adrian ED (1914). The all-or-none principle in nerve. *J Physiol* 47(6):460–474. doi:10.1113/jphysiol.1914.sp001637
2. Doyle DA, Morais Cabral J, Pfuetzner RA, Kuo A, Gulbis JM, Cohen SL, Chait BT, MacKinnon R (1998). The structure of the potassium channel: molecular basis of K⁺ conduction and selectivity. *Science* 280(5360):69–77. doi:10.1126/science.280.5360.69
3. Hodgkin AL, Huxley AF (1952a). Currents carried by sodium and potassium ions through the membrane of the giant axon of *Loligo*. *J Physiol* 116(4):449–472. doi:10.1113/jphysiol.1952.sp004717
4. Hodgkin AL, Huxley AF (1952b). The dual effect of membrane potential on sodium conductance in the giant axon of *Loligo*. *J Physiol* 116(4):497–506. doi:10.1113/jphysiol.1952.sp004719 · PMC1392212
5. Hodgkin AL, Huxley AF (1952c). A quantitative description of membrane current and its application to conduction and excitation in nerve. *J Physiol* 117(4):500–544. doi:10.1113/jphysiol.1952.sp004764 · PMC1392413
6. Hodgkin AL, Katz B (1949). The effect of sodium ions on the electrical activity of the giant axon of the squid. *J Physiol* 108(1):37–77. doi:10.1113/jphysiol.1949.sp004310 · PMC1392331
7. Hodgkin AL, Keynes RD (1955). Active transport of cations in giant axons from *Sepia* and *Loligo*. *J Physiol* 128(1):28–60. doi:10.1113/jphysiol.1955.sp005290
8. Hursh JB (1939). Conduction velocity and diameter of nerve fibers. *Am J Physiol* 127(1):131–139. doi:10.1152/ajplegacy.1939.127.1.131
9. Huxley AF, Stämpfli R (1949). Evidence for saltatory conduction in peripheral myelinated nerve fibres. *J Physiol* 108(3):315–339. doi:10.1113/jphysiol.1949.sp004335 · PMC1392492
10. Kole MHP, Ilschner SU, Kampa BM, Williams SR, Ruben PC, Stuart GJ (2008). Action potential generation requires a high sodium channel density in the axon initial segment. *Nat Neurosci* 11(2):178–186. doi:10.1038/nn2040
11. Morth JP, Pedersen BP, Toustrup-Jensen MS, Sørensen TL, Petersen J, Andersen JP, Vilsen B, Nissen P (2007). Crystal structure of the sodium–potassium pump. *Nature* 450(7172):1043–1049. doi:10.1038/nature06419
12. Neher E, Sakmann B (1976). Single-channel currents recorded from membrane of denervated frog muscle fibres. *Nature* 260(5554):799–802. doi:10.1038/260799a0
13. Noda M, Shimizu S, Tanabe T, et al. (1984). Primary structure of *Electrophorus electricus* sodium channel deduced from cDNA sequence. *Nature* 312(5990):121–127. doi:10.1038/312121a0
14. Post RL, Jolly PC (1957). The linkage of sodium, potassium, and ammonium active transport across the human erythrocyte membrane. *Biochim Biophys Acta* 25(1):118–128. doi:10.1016/0006-3002(57)90426-2
15. Shen H, Liu D, Wu K, Lei J, Yan N (2019). Structures of human Nav1.7 channel in complex with auxiliary subunits and animal toxins. *Science* 363(6433):1303–1308. doi:10.1126/science.aaw2493
16. Skou JC (1957). The influence of some cations on an adenosine triphosphatase from peripheral nerves. *Biochim Biophys Acta* 23(2):394–401. doi:10.1016/0006-3002(57)90343-8

**Reviews and data**
17. Bean BP (2007). The action potential in mammalian central neurons. *Nat Rev Neurosci* 8(6):451–465. doi:10.1038/nrn2148
18. Kole MHP, Stuart GJ (2012). Signal processing in the axon initial segment. *Neuron* 73(2):235–247. doi:10.1016/j.neuron.2012.01.007
19. Tripathy SJ, Savitskaya J, Burton SD, Urban NN, Gerkin RC (2014). NeuroElectro: a window to the world's neuron electrophysiology data. *Front Neuroinform* 8:40. doi:10.3389/fninf.2014.00040

**Textbooks**
20. Gerstner W, Kistler WM, Naud R, Paninski L (2014). *Neuronal Dynamics*. Cambridge University Press. §2.2, free at neuronaldynamics.epfl.ch
21. Hille B (2001). *Ion Channels of Excitable Membranes*, 3rd ed. Sinauer. ISBN 978-0-87893-321-1
22. Kandel ER, Koester JD, Mack SH, Siegelbaum SA (eds) (2021). *Principles of Neural Science*, 6th ed. McGraw Hill. ISBN 978-1-259-64223-4
23. Purves D, et al. (2018). *Neuroscience*, 6th ed. Sinauer / Oxford University Press. ISBN 978-1-60535-841-3

**Other**
24. The Nobel Prize in Physiology or Medicine 1963: Eccles, Hodgkin, Huxley. nobelprize.org/prizes/medicine/1963

---

## Caveats to keep the lesson honest

- **Squid versus mammal.** Hodgkin and Huxley worked on the squid giant axon at 6.3 °C, so their spike is slower and its numbers differ from a human neuron's. The lesson should say this in one line, and give mammalian numbers from Bean 2007.
- **Threshold isn't one fixed number.** It varies between cell types, and in the Hodgkin–Huxley model it also depends on how quickly the input arrives. Write "around −55 mV", never "at −55 mV".
- **An early quirk.** The resting potential Hodgkin & Katz recorded in 1949 (about −45 mV) is less negative than modern values. Don't quote it as "the" resting potential.
- **The existing hillock fact.** The current Level 1 fact already says spikes start just past the hillock, at the axon initial segment. Kole et al. 2008 supports that.

## Decisions for you

1. **Which model to run.** I recommend **the original 1952 Hodgkin–Huxley equations**, cited directly to the Nobel paper. Shown in today's convention (rest at −65 mV), they're the model every textbook teaches. The alternative is Gerstner's cortical-neuron fit, which is closer to a human neuron but less famous and one step removed from the landmark paper.
2. **How citations appear.** I recommend a small superscript number after each claim that opens the source, plus one Sources page listing everything with links (PMC where it's free).
3. **The existing content.** The Level 1–3 part descriptions and "Did you know" facts don't have sources yet. They need the same treatment, as a separate pass after this lesson.
