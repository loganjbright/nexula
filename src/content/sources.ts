/**
 * Every reference the app cites. Each one was checked online (authors, journal, volume, pages, DOI);
 * see docs/research/action-potential-sources.md for which claim each one supports.
 * `free` links to a copy anyone can read (PubMed Central or the author's site), when one exists.
 */
export type SourceKind = 'paper' | 'review' | 'book' | 'web';
export interface Source {
  id: string;
  short: string;   // how it reads inline, e.g. "Hodgkin & Huxley 1952"
  authors: string;
  year: number;
  title: string;
  where: string;   // journal + volume:pages, or publisher
  doi?: string;
  url?: string;    // for books / web pages without a DOI
  free?: string;
  kind: SourceKind;
  note?: string;   // one line on why it's cited
}

export const SOURCES: Source[] = [
  { id: 'hh1952c', kind: 'paper', short: 'Hodgkin & Huxley 1952', authors: 'Hodgkin AL, Huxley AF', year: 1952,
    title: 'A quantitative description of membrane current and its application to conduction and excitation in nerve',
    where: 'J Physiol 117(4):500–544', doi: '10.1113/jphysiol.1952.sp004764', free: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1392413/',
    note: 'The model that runs this lesson’s graph and channels (eqns 7, 12–26 and Table 3). Nobel Prize 1963.' },
  { id: 'hh1952a', kind: 'paper', short: 'Hodgkin & Huxley 1952a', authors: 'Hodgkin AL, Huxley AF', year: 1952,
    title: 'Currents carried by sodium and potassium ions through the membrane of the giant axon of Loligo',
    where: 'J Physiol 116(4):449–472', doi: '10.1113/jphysiol.1952.sp004717',
    note: 'Separated the sodium current (in, fast) from the potassium current (out, slower).' },
  { id: 'hh1952b', kind: 'paper', short: 'Hodgkin & Huxley 1952b', authors: 'Hodgkin AL, Huxley AF', year: 1952,
    title: 'The dual effect of membrane potential on sodium conductance in the giant axon of Loligo',
    where: 'J Physiol 116(4):497–506', doi: '10.1113/jphysiol.1952.sp004719', free: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1392212/',
    note: 'Sodium channels open, then inactivate.' },
  { id: 'hk1949', kind: 'paper', short: 'Hodgkin & Katz 1949', authors: 'Hodgkin AL, Katz B', year: 1949,
    title: 'The effect of sodium ions on the electrical activity of the giant axon of the squid',
    where: 'J Physiol 108(1):37–77', doi: '10.1113/jphysiol.1949.sp004310', free: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1392331/',
    note: 'The sodium hypothesis: the spike comes from sodium rushing in. Ion gradients set the voltage.' },
  { id: 'adrian1914', kind: 'paper', short: 'Adrian 1914', authors: 'Adrian ED', year: 1914,
    title: 'The all-or-none principle in nerve', where: 'J Physiol 47(6):460–474', doi: '10.1113/jphysiol.1914.sp001637',
    note: 'A spike either fires fully or not at all.' },
  { id: 'skou1957', kind: 'paper', short: 'Skou 1957', authors: 'Skou JC', year: 1957,
    title: 'The influence of some cations on an adenosine triphosphatase from peripheral nerves',
    where: 'Biochim Biophys Acta 23(2):394–401', doi: '10.1016/0006-3002(57)90343-8',
    note: 'Discovery of the sodium–potassium pump. Nobel Prize 1997.' },
  { id: 'postjolly1957', kind: 'paper', short: 'Post & Jolly 1957', authors: 'Post RL, Jolly PC', year: 1957,
    title: 'The linkage of sodium, potassium, and ammonium active transport across the human erythrocyte membrane',
    where: 'Biochim Biophys Acta 25(1):118–128', doi: '10.1016/0006-3002(57)90426-2',
    note: 'The pump moves 3 Na⁺ out for every 2 K⁺ in.' },
  { id: 'hk1955', kind: 'paper', short: 'Hodgkin & Keynes 1955', authors: 'Hodgkin AL, Keynes RD', year: 1955,
    title: 'Active transport of cations in giant axons from Sepia and Loligo', where: 'J Physiol 128(1):28–60',
    doi: '10.1113/jphysiol.1955.sp005290', note: 'Nerve axons actively pump sodium out using metabolic energy.' },
  { id: 'morth2007', kind: 'paper', short: 'Morth et al. 2007', authors: 'Morth JP, Pedersen BP, Toustrup-Jensen MS, Sørensen TL, Petersen J, Andersen JP, Vilsen B, Nissen P', year: 2007,
    title: 'Crystal structure of the sodium–potassium pump', where: 'Nature 450(7172):1043–1049', doi: '10.1038/nature06419',
    note: 'The pump’s 3D structure. The pump in the lesson is a simplified sketch of it, not a structural model.' },
  { id: 'neher1976', kind: 'paper', short: 'Neher & Sakmann 1976', authors: 'Neher E, Sakmann B', year: 1976,
    title: 'Single-channel currents recorded from membrane of denervated frog muscle fibres', where: 'Nature 260(5554):799–802',
    doi: '10.1038/260799a0', note: 'First recordings of single channels opening and closing. Nobel Prize 1991.' },
  { id: 'noda1984', kind: 'paper', short: 'Noda et al. 1984', authors: 'Noda M, Shimizu S, Tanabe T, et al.', year: 1984,
    title: 'Primary structure of Electrophorus electricus sodium channel deduced from cDNA sequence', where: 'Nature 312(5990):121–127',
    doi: '10.1038/312121a0', note: 'First sequence of a sodium channel protein.' },
  { id: 'shen2019', kind: 'paper', short: 'Shen et al. 2019', authors: 'Shen H, Liu D, Wu K, Lei J, Yan N', year: 2019,
    title: 'Structures of human Nav1.7 channel in complex with auxiliary subunits and animal toxins', where: 'Science 363(6433):1303–1308',
    doi: '10.1126/science.aaw2493', note: 'A human sodium channel’s structure. The channels in the lesson are simplified sketches, not structural models.' },
  { id: 'doyle1998', kind: 'paper', short: 'Doyle et al. 1998', authors: 'Doyle DA, Morais Cabral J, Pfuetzner RA, Kuo A, Gulbis JM, Cohen SL, Chait BT, MacKinnon R', year: 1998,
    title: 'The structure of the potassium channel: molecular basis of K⁺ conduction and selectivity', where: 'Science 280(5360):69–77',
    doi: '10.1126/science.280.5360.69', note: 'How a potassium channel lets K⁺ through but not Na⁺. Nobel Prize 2003.' },
  { id: 'kole2008', kind: 'paper', short: 'Kole et al. 2008', authors: 'Kole MHP, Ilschner SU, Kampa BM, Williams SR, Ruben PC, Stuart GJ', year: 2008,
    title: 'Action potential generation requires a high sodium channel density in the axon initial segment', where: 'Nat Neurosci 11(2):178–186',
    doi: '10.1038/nn2040', note: 'Spikes start just past the hillock, where sodium channels are packed densely.' },
  { id: 'hursh1939', kind: 'paper', short: 'Hursh 1939', authors: 'Hursh JB', year: 1939,
    title: 'Conduction velocity and diameter of nerve fibers', where: 'Am J Physiol 127(1):131–139', doi: '10.1152/ajplegacy.1939.127.1.131',
    note: 'Measured 8–117 m/s in myelinated fibres; speed grows with fibre diameter.' },
  { id: 'huxley1949', kind: 'paper', short: 'Huxley & Stämpfli 1949', authors: 'Huxley AF, Stämpfli R', year: 1949,
    title: 'Evidence for saltatory conduction in peripheral myelinated nerve fibres', where: 'J Physiol 108(3):315–339',
    doi: '10.1113/jphysiol.1949.sp004335', free: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1392492/',
    note: 'The signal jumps from node to node.' },
  { id: 'bean2007', kind: 'review', short: 'Bean 2007', authors: 'Bean BP', year: 2007,
    title: 'The action potential in mammalian central neurons', where: 'Nat Rev Neurosci 8(6):451–465', doi: '10.1038/nrn2148',
    note: 'How spikes in mammalian neurons compare with the squid: threshold, timing, shape.' },
  { id: 'kole2012', kind: 'review', short: 'Kole & Stuart 2012', authors: 'Kole MHP, Stuart GJ', year: 2012,
    title: 'Signal processing in the axon initial segment', where: 'Neuron 73(2):235–247', doi: '10.1016/j.neuron.2012.01.007',
    note: 'Review of where and how spikes start.' },
  { id: 'tripathy2014', kind: 'review', short: 'Tripathy et al. 2014', authors: 'Tripathy SJ, Savitskaya J, Burton SD, Urban NN, Gerkin RC', year: 2014,
    title: 'NeuroElectro: a window to the world’s neuron electrophysiology data', where: 'Front Neuroinform 8:40',
    doi: '10.3389/fninf.2014.00040', free: 'https://www.frontiersin.org/articles/10.3389/fninf.2014.00040',
    note: 'A database of measured resting potentials and other properties across real neuron types.' },
  { id: 'gerstner2014', kind: 'book', short: 'Gerstner et al. 2014', authors: 'Gerstner W, Kistler WM, Naud R, Paninski L', year: 2014,
    title: 'Neuronal Dynamics', where: 'Cambridge University Press, §2.2', url: 'https://neuronaldynamics.epfl.ch/online/Ch2.S2.html',
    free: 'https://neuronaldynamics.epfl.ch/online/Ch2.S2.html', note: 'A modern walkthrough of the Hodgkin–Huxley model.' },
  { id: 'hille2001', kind: 'book', short: 'Hille 2001', authors: 'Hille B', year: 2001,
    title: 'Ion Channels of Excitable Membranes, 3rd ed.', where: 'Sinauer, ISBN 978-0-87893-321-1',
    note: 'The standard reference on ion channels.' },
  { id: 'kandel2021', kind: 'book', short: 'Kandel et al. 2021', authors: 'Kandel ER, Koester JD, Mack SH, Siegelbaum SA (eds)', year: 2021,
    title: 'Principles of Neural Science, 6th ed.', where: 'McGraw Hill, ISBN 978-1-259-64223-4',
    note: 'Standard neuroscience textbook.' },
  { id: 'purves2018', kind: 'book', short: 'Purves et al. 2018', authors: 'Purves D, et al.', year: 2018,
    title: 'Neuroscience, 6th ed.', where: 'Sinauer / Oxford University Press, ISBN 978-1-60535-841-3',
    note: 'Standard neuroscience textbook.' },
  { id: 'nobel1963', kind: 'web', short: 'Nobel Prize 1963', authors: 'The Nobel Foundation', year: 1963,
    title: 'The Nobel Prize in Physiology or Medicine 1963: Eccles, Hodgkin, Huxley', where: 'nobelprize.org',
    url: 'https://www.nobelprize.org/prizes/medicine/1963/summary/' },
  // the synapse (Level 3): how a vesicle fuses with the membrane to release its transmitter
  { id: 'heuser1979', kind: 'paper', short: 'Heuser et al. 1979', authors: 'Heuser JE, Reese TS, Dennis MJ, Jan Y, Jan L, Evans L', year: 1979,
    title: 'Synaptic vesicle exocytosis captured by quick freezing and correlated with quantal transmitter release',
    where: 'J Cell Biol 81(2):275–300', doi: '10.1083/jcb.81.2.275', free: 'https://rupress.org/jcb/article/81/2/275/19036/',
    note: 'Nerve terminals frozen mid-release: vesicles caught opening into the membrane, one per quantum released. The shapes the fusing vesicles go through.' },
  { id: 'ba1987', kind: 'paper', short: 'Breckenridge & Almers 1987', authors: 'Breckenridge LJ, Almers W', year: 1987,
    title: 'Currents through the fusion pore that forms during exocytosis of a secretory vesicle',
    where: 'Nature 328:814–817', doi: '10.1038/328814a0',
    note: 'Release starts through a narrow fusion pore that then widens.' },
  { id: 'ck2008', kind: 'review', short: 'Chernomordik & Kozlov 2008', authors: 'Chernomordik LV, Kozlov MM', year: 2008,
    title: 'Mechanics of membrane fusion', where: 'Nat Struct Mol Biol 15(7):675–683', doi: '10.1038/nsmb.1455',
    free: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2548310/',
    note: 'How two membranes merge and the pore between them opens and expands.' },
];

export const SRC: Record<string, Source> = Object.fromEntries(SOURCES.map(s => [s.id, s]));
/** A stable number for each source: its position in the list above, from 1. */
export const SRC_NUM: Record<string, number> = Object.fromEntries(SOURCES.map((s, i) => [s.id, i + 1]));
export const linkOf = (s: Source) => s.doi ? `https://doi.org/${s.doi}` : s.url ?? '';
