/**
 * All learning content for Module 1. Pure data: no rendering code here.
 *
 * Checked against sources on 29 Dec 2026: see docs/research/part-panels-sources.md.
 * REVIEW: not read by an expert yet. Get that done before public launch.
 */

export type Level = 1 | 2 | 3;

export type PartId =
  | 'dendrites' | 'spines' | 'soma' | 'nucleus' | 'hillock' | 'axon' | 'myelin' | 'nodes' | 'terminals'
  | 'nucleolus' | 'nissl' | 'golgi' | 'mitochondria'
  | 'partner'
  | 'pre' | 'vesicles' | 'cachan' | 'cleft' | 'nt' | 'receptors' | 'post' | 'reuptake';

export interface PartContent {
  id: PartId;
  name: string;
  color: string;
  /** Rough half-size used to frame the camera on this part (world units). */
  size: number;
  /** Which zoom level the part lives on. Defaults to 1. */
  level?: Level;
  /** Prompt for "find it" quiz questions. */
  find?: string;
  /** Can't be asked as a "find it" question (too hard to tap). */
  nofind?: boolean;
  /** Decoration only: not selectable, not quizzed. */
  decor?: boolean;
  desc?: string;
  short?: string;
  /** May contain inline HTML (e.g. <i>). */
  fact?: string;
}

export const PARTS: PartContent[] = [
  {id:'dendrites',name:'Dendrites',find:'Find the dendrites',color:'#8b6bff',size:3.2,
   desc:'Branching extensions that collect incoming signals from other neurons. Their tree-like shape gives the neuron a huge surface area for connections.',
   short:'They receive signals from other neurons.',
   fact:'A single cortical neuron can have thousands of synapses, many of them on tiny bumps on its dendrites called dendritic spines.'},
  {id:'spines',name:'Dendritic spines',find:'Find the dendritic spines',color:'#b07cff',size:.28,
   desc:'Tiny protrusions along the dendrites. Each one usually receives a single excitatory synapse, and its shape (thin, stubby or mushroom) affects how strongly that input is felt.',
   short:'They’re small bumps on the dendrites where most excitatory synapses land.',
   fact:'In mice learning a new movement, new spines appeared within an hour. Changes like this are thought to be one way the brain stores memories.'},
  {id:'soma',name:'Cell body (soma)',find:'Find the cell body',color:'#4cc9f0',size:1.0,
   desc:'The neuron’s main body. It keeps the cell alive and adds up the excitatory and inhibitory signals arriving from the dendrites.',
   short:'It keeps the cell alive and adds up incoming signals.',
   fact:'“Soma” is Greek for “body”. Most neuron cell bodies sit in the brain’s grey matter, packed among a dense tangle of dendrites, axons and support cells.'},
  {id:'nucleus',name:'Nucleus',find:'Find the nucleus',color:'#ff4fa3',size:.55,
   desc:'The cell’s control room. It holds the neuron’s DNA and decides which proteins get made, including the receptors and ion channels the neuron needs to signal.',
   short:'It holds the DNA and controls which proteins are made.',
   fact:'Most neurons stop dividing once they mature, so many of the neurons in your brain are about as old as you are.'},
  {id:'hillock',name:'Axon hillock',find:'Find the axon hillock',color:'#ffd166',size:.7,
   desc:'The cone-shaped region where the cell body narrows into the axon. If the summed signals push the membrane past threshold (often around −55 mV), an action potential starts just past this point.',
   short:'It’s where the axon begins. The action potential starts just past it.',
   fact:'The spot where the spike usually starts is called the axon initial segment. It’s packed with sodium channels, which makes it the easiest place to set one off.'},
  {id:'axon',name:'Axon',find:'Find the axon',color:'#3ff0c4',size:5.2,nofind:true,
   desc:'A long, thin cable that carries the action potential away from the cell body towards other cells. Most neurons have a single axon, which can branch at its end.',
   short:'It carries the signal away from the cell body.',
   fact:'The longest axons run from the base of your spine to your big toe, up to about a metre (three feet).'},
  {id:'myelin',name:'Myelin sheath',find:'Find the myelin sheath',color:'#c9d6ff',size:1.0,
   desc:'A fatty, insulating wrap around the axon. It’s made by oligodendrocytes in the brain and spinal cord and by Schwann cells in the rest of the body, and it makes signals travel much faster.',
   short:'It insulates the axon so signals travel faster.',
   fact:'Myelinated axons can conduct signals at over 100 m/s, compared with around 1 m/s for thin unmyelinated ones. Multiple sclerosis damages myelin.'},
  {id:'nodes',name:'Nodes of Ranvier',find:'Find a node of Ranvier',color:'#ff9f1c',size:.42,
   desc:'Tiny gaps between the myelin segments, packed with voltage-gated sodium channels. The action potential is regenerated at each node, so it appears to jump from gap to gap.',
   short:'They’re gaps where the signal is regenerated as it jumps along.',
   fact:'This jumping is called saltatory conduction, from the Latin <i>saltare</i>, “to jump”. Fire a signal to watch it.'},
  {id:'terminals',name:'Axon terminals',find:'Find the axon terminals',color:'#ff6b9a',size:1.1,
   desc:'The branched endings of the axon. When an action potential arrives, they release chemical messengers called neurotransmitters onto the next cell.',
   short:'They release neurotransmitters to pass the signal on.',
   fact:'The terminal never actually touches the next cell. They’re separated by the synaptic cleft, a gap of only about 20 nanometres.'},
  {id:'nucleolus',name:'Nucleolus',find:'Find the nucleolus',color:'#c77dff',size:.21,level:2,
   desc:'A dense region inside the nucleus where the two halves of each ribosome are built. Neurons make a lot of protein, so their nucleoli are usually large and easy to spot.',
   short:'It’s where the parts of ribosomes are made.',
   fact:'The nucleolus has no membrane around it. It’s a cluster of RNA and protein that forms around the genes for ribosomal RNA.'},
  {id:'nissl',name:'Nissl bodies',find:'Find the Nissl bodies',color:'#2fd27a',size:.28,level:2,
   desc:'Stacks of rough endoplasmic reticulum studded with ribosomes. They’re the neuron’s protein factories, making the enzymes, receptors and channels it needs.',
   short:'They’re stacks of rough ER that make proteins.',
   fact:'They’re found in the cell body and dendrites but not in the axon hillock or axon, which is one way to spot where the axon begins under a microscope. They’re named after Franz Nissl, whose stain made them visible.'},
  {id:'golgi',name:'Golgi apparatus',find:'Find the Golgi apparatus',color:'#ffb84d',size:.28,level:2,
   desc:'A stack of flattened membrane sacs that sorts, modifies and packages proteins from the Nissl bodies, then ships them to where they’re needed, such as the axon terminals.',
   short:'It packages and ships proteins.',
   fact:'Camillo Golgi first described it in 1898, in nerve cells. He shared the 1906 Nobel Prize with Santiago Ramón y Cajal for their work on the structure of the nervous system.'},
  {id:'mitochondria',name:'Mitochondria',find:'Find a mitochondrion',color:'#ff6a3d',size:.23,level:2,
   desc:'The cell’s power plants. They use oxygen to turn fuel, mostly from glucose, into ATP. Neurons burn through energy restoring their ion balance after every signal.',
   short:'They make energy (ATP) for the cell.',
   fact:'Your brain is about 2% of your body weight but uses roughly 20% of its energy. Mitochondria are shipped down the axon and cluster at the terminals, where demand is high.'},
  {id:'partner',name:'Next neuron',color:'#5aa9ff',size:1,decor:true},
  {id:'pre',name:'Presynaptic terminal',find:'Find the presynaptic terminal',color:'#ff6b9a',size:.088,level:3,
   desc:'The swollen end of the axon (a terminal bouton) where the signal leaves the neuron. It’s packed with vesicles of neurotransmitter and the machinery to release them.',
   short:'It’s the sending side of the synapse.',
   fact:'One axon can end in thousands of terminals, so a single neuron can pass messages to thousands of others.'},
  {id:'vesicles',name:'Synaptic vesicles',find:'Find the synaptic vesicles',color:'#d36bff',size:.048,level:3,
   desc:'Tiny membrane bubbles, each holding thousands of neurotransmitter molecules. Some wait docked at the membrane, ready to release the instant a signal arrives.',
   short:'They store neurotransmitter and release it on cue.',
   fact:'Each vesicle releases a fixed packet, or “quantum”, of neurotransmitter. Working this out helped earn Bernard Katz a share of the 1970 Nobel Prize.'},
  {id:'cachan',name:'Calcium channels',find:'Find a calcium channel',color:'#ffd23f',size:.037,level:3,
   desc:'Voltage-gated channels in the terminal membrane that open when the action potential arrives. Calcium rushes in, and that calcium is the trigger that makes vesicles fuse and release their contents.',
   short:'They let calcium in, which triggers release.',
   fact:'The step from calcium entering to neurotransmitter being released takes well under a millisecond.'},
  {id:'cleft',name:'Synaptic cleft',find:'Find the synaptic cleft',color:'#7fe9ff',size:.051,level:3,
   desc:'The narrow gap between the two neurons. Neurotransmitter has to drift across it to deliver the message.',
   short:'It’s the gap the neurotransmitter crosses.',
   fact:'It’s only about 20 nanometres wide, so the crossing takes a tiny fraction of a millisecond.'},
  {id:'nt',name:'Neurotransmitters',find:'Find the neurotransmitters',color:'#fff07a',size:.033,level:3,nofind:true,
   desc:'The chemical messengers, such as glutamate, GABA, dopamine and serotonin. Released into the cleft, they drift across and bind to receptors on the next cell.',
   short:'They’re the chemical messengers that carry the signal across.',
   fact:'Glutamate is the brain’s main excitatory transmitter and GABA its main inhibitory one. Classic psychedelics like psilocybin act mainly on a serotonin receptor called 5-HT2A.'},
  {id:'receptors',name:'Receptors',find:'Find the receptors',color:'#ff3f7f',size:.04,level:3,
   desc:'Proteins on the receiving cell that each recognise a specific neurotransmitter, like a lock that fits one key. When one binds, the receptor opens an ion channel or sets off a chemical cascade inside the cell.',
   short:'They detect the neurotransmitter and pass the signal into the next cell.',
   fact:'One neurotransmitter can have many receptor types. Serotonin alone has at least 14, which is why drugs that target different ones have such different effects.'},
  {id:'post',name:'Postsynaptic membrane',find:'Find the postsynaptic membrane',color:'#5aa9ff',size:.095,level:3,
   desc:'The receiving side of the synapse, here on a dendritic spine of the next neuron. It’s dense with receptors and the machinery that turns the chemical message back into an electrical one.',
   short:'It’s the receiving side, on the next neuron.',
   fact:'Under an electron microscope it shows up as a dark band called the postsynaptic density, packed with hundreds of different proteins.'},
  {id:'reuptake',name:'Reuptake transporters',find:'Find a reuptake transporter',color:'#3ee08f',size:.037,level:3,
   desc:'Pumps that pull neurotransmitter back out of the cleft. They sit on the terminal, as shown here, and on nearby support cells called glia. Clearing the cleft helps end the signal, and much of what’s collected gets recycled.',
   short:'They clear neurotransmitter from the cleft so it can be reused.',
   fact:'SSRI antidepressants work by blocking the serotonin transporter, so serotonin lingers in the cleft for longer.'},
];

/** Selectable parts at each level, in Prev/Next order. */
export const L1: PartId[] = ['dendrites','spines','soma','nucleus','hillock','axon','myelin','nodes','terminals'];
export const L2: PartId[] = ['nucleus','nucleolus','nissl','golgi','mitochondria'];
export const L3: PartId[] = ['pre','vesicles','cachan','cleft','nt','receptors','post','reuptake'];

export type ScopeId = 'neuron' | 'cell' | 'synapse' | 'all';
export const SCOPES: Record<ScopeId, {name: string; sub: string}> = {
  neuron:{name:'The whole neuron',sub:'Dendrites to axon terminals'},
  cell:{name:'Inside the cell body',sub:'The organelles'},
  synapse:{name:'The synapse',sub:'How the signal crosses'},
  all:{name:'Everything',sub:'All three levels'},
};

/** In "find it" questions, tapping a part inside the target also counts. */
export const ACCEPT: Partial<Record<PartId, PartId[]>> = {soma:['nucleus'],dendrites:['spines'],pre:['vesicles'],post:['receptors']};

/** Captions for the action potential animation: [start time in s, caption]. */
export const FIRE_STAGES: [number, string][] = [
  [0,'1 · Signals arrive at the dendrites'],
  [1.0,'2 · The cell body adds them up'],
  [1.3,'3 · Threshold reached just past the hillock: it fires!'],
  [1.75,'4 · The signal jumps from node to node'],
  [2.95,'5 · Terminals release neurotransmitters'],
];

/** Captions for the synapse transmission animation. */
export const SYN_STAGES: [number, string][] = [
  [0,'1 · The action potential reaches the terminal'],
  [.7,'2 · Calcium channels open and Ca²⁺ rushes in'],
  [1.35,'3 · Vesicles fuse and release neurotransmitter'],
  [2.0,'4 · It crosses the cleft and binds to receptors'],
  [2.9,'5 · The next neuron responds'],
  [3.6,'6 · Transporters pull it back in for reuse'],
];

/**
 * Recall mode: what you type for each part, other spellings that also count, and a short clue
 * (used as the round 2 hint and in feedback). Answers use only a–z and spaces.
 * REVIEW: checked with the rest of this file on 29 Dec 2026, but not by an expert.
 */
export interface RecallInfo { answer: string; also?: string[]; clue: string }
export const RECALL: Partial<Record<PartId, RecallInfo>> = {
  dendrites: { answer: 'dendrites', also: ['dendrite'], clue: 'the branches that collect incoming signals' },
  spines: { answer: 'dendritic spines', also: ['spines', 'spine', 'dendritic spine'], clue: 'tiny bumps on the dendrites where synapses land' },
  soma: { answer: 'cell body', also: ['soma', 'cell bodies'], clue: 'the round centre of the cell, where signals add up' },
  nucleus: { answer: 'nucleus', clue: 'the control centre that holds the DNA' },
  hillock: { answer: 'axon hillock', also: ['hillock'], clue: 'the cone where the cell body narrows into the axon' },
  axon: { answer: 'axon', clue: 'the long cable that carries the signal away' },
  myelin: { answer: 'myelin sheath', also: ['myelin', 'myelin sheaths'], clue: 'the fatty wrapping that speeds the signal up' },
  nodes: { answer: 'nodes of ranvier', also: ['node of ranvier', 'nodes', 'ranvier nodes'], clue: 'the bare gaps in the myelin where the signal jumps' },
  terminals: { answer: 'axon terminals', also: ['axon terminal', 'terminals', 'terminal', 'terminal boutons', 'boutons', 'synaptic terminals'], clue: 'the branch ends that release neurotransmitter' },
  nucleolus: { answer: 'nucleolus', clue: 'the dense spot inside the nucleus that makes ribosome parts' },
  nissl: { answer: 'nissl bodies', also: ['nissl body', 'nissl', 'nissl substance'], clue: 'stacks of rough ER that make proteins' },
  golgi: { answer: 'golgi apparatus', also: ['golgi', 'golgi body', 'golgi complex'], clue: 'stacked sacs that package and ship proteins' },
  mitochondria: { answer: 'mitochondria', also: ['mitochondrion'], clue: 'the power stations that make ATP' },
  pre: { answer: 'presynaptic terminal', also: ['presynaptic', 'presynaptic neuron', 'presynaptic bouton'], clue: 'the sending side of the synapse' },
  vesicles: { answer: 'synaptic vesicles', also: ['vesicles', 'vesicle', 'synaptic vesicle'], clue: 'little bubbles that hold neurotransmitter' },
  cachan: { answer: 'calcium channels', also: ['calcium channel', 'voltage gated calcium channels', 'ca channels'], clue: 'gates that let calcium in to trigger release' },
  cleft: { answer: 'synaptic cleft', also: ['cleft'], clue: 'the narrow gap between the two neurons' },
  nt: { answer: 'neurotransmitters', also: ['neurotransmitter'], clue: 'the chemical messengers that cross the gap' },
  receptors: { answer: 'receptors', also: ['receptor', 'postsynaptic receptors'], clue: 'docking sites that catch the neurotransmitter' },
  post: { answer: 'postsynaptic membrane', also: ['postsynaptic', 'postsynaptic neuron', 'postsynaptic side'], clue: 'the receiving side, on the next neuron' },
  reuptake: { answer: 'reuptake transporters', also: ['reuptake transporter', 'transporters', 'reuptake', 'reuptake pumps'], clue: 'pumps that pull neurotransmitter back in' },
};
