import PptxGenJS from 'pptxgenjs';
import { SUBSTRATE_PRESETS, getSubstrateById } from './materials';
import { simulateRoomAcousticsAndRecipe } from './roomAcoustics';
import { EvaluatedGyroidDesign, OptimizationRunSummary } from './types';

const PALETTE = {
  plaster: 'F5F4F0',
  paper: 'FAF9F6',
  concrete: 'EFECE6',
  border: 'D8D5CD',
  steel: '141414',
  steelSoft: '1E1E1C',
  muted: '5E5C57',
  body: '2E2D2A',
  acid: 'D4FF38',
  amber: 'C98A3A',
  moss: '4A6B26',
};

const FONT_SANS = 'Helvetica Neue';
const FONT_MONO = 'Consolas';

function addSlideFrame(
  slide: PptxGenJS.Slide,
  sectionLabel: string,
  title: string,
  slideNum: number,
  dark = false
) {
  const bg = dark ? PALETTE.steel : PALETTE.plaster;
  slide.background = { color: bg };

  slide.addShape('rect', {
    x: 0.4,
    y: 0.35,
    w: 12.53,
    h: 6.8,
    fill: { color: bg, transparency: 100 },
    line: { color: dark ? '2E2D2A' : PALETTE.border, width: 1 },
  });

  slide.addShape('rect', {
    x: 0.65,
    y: 0.52,
    w: 0.14,
    h: 0.14,
    fill: { color: PALETTE.acid },
    line: { color: PALETTE.steel, width: 0.75 },
  });

  slide.addText(sectionLabel, {
    x: 0.88,
    y: 0.47,
    w: 8.5,
    h: 0.24,
    fontFace: FONT_MONO,
    fontSize: 9.5,
    bold: true,
    color: dark ? PALETTE.acid : PALETTE.muted,
  });

  slide.addText(`MYCOFORM AI  ·  SLIDE ${String(slideNum).padStart(2, '0')} / 12`, {
    x: 9.2,
    y: 0.47,
    w: 3.45,
    h: 0.24,
    align: 'right',
    fontFace: FONT_MONO,
    fontSize: 8.5,
    color: dark ? '9E9B93' : PALETTE.muted,
  });

  slide.addText(title, {
    x: 0.65,
    y: 0.76,
    w: 12.0,
    h: 0.5,
    fontFace: FONT_SANS,
    fontSize: 23,
    bold: true,
    color: dark ? PALETTE.paper : PALETTE.steel,
  });

  slide.addShape('line', {
    x: 0.65,
    y: 1.32,
    w: 12.03,
    h: 0,
    line: { color: dark ? '2E2D2A' : PALETTE.border, width: 1 },
  });
}

export async function generateReviewPptx(
  runSummary: OptimizationRunSummary,
  selectedCandidate: EvaluatedGyroidDesign
): Promise<string> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'MYCOFORM AI Team';
  pptx.title = 'MYCOFORM AI — Simple Academic Review Deck';
  pptx.subject = 'AI-Driven Mycelium Acoustic Panel Design & Optimization';

  const activeSub = getSubstrateById(selectedCandidate.substrateId);
  const topModel = runSummary.benchmarks[0];
  const roomSim = simulateRoomAcousticsAndRecipe(selectedCandidate, {
    lengthM: 5.5,
    widthM: 4.2,
    heightM: 2.9,
    finishId: 'gypsum_wood',
    panelCount: 28,
    targetMidRt60Sec: 0.5,
  });

  // =========================================================================
  // SLIDE 1: TITLE SLIDE
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: PALETTE.steel };

    s.addShape('rect', {
      x: 0.45,
      y: 0.4,
      w: 12.43,
      h: 6.7,
      fill: { color: PALETTE.steel },
      line: { color: '2E2D2A', width: 1.2 },
    });

    s.addShape('rect', {
      x: 0.85,
      y: 0.9,
      w: 0.2,
      h: 0.2,
      fill: { color: PALETTE.acid },
    });
    s.addText('ACADEMIC PROJECT REVIEW  ·  MACHINE LEARNING APPLICATION', {
      x: 1.18,
      y: 0.88,
      w: 10.5,
      h: 0.25,
      fontFace: FONT_MONO,
      fontSize: 10,
      bold: true,
      color: PALETTE.acid,
    });

    s.addText('MYCOFORM AI', {
      x: 0.85,
      y: 1.65,
      w: 11.4,
      h: 0.95,
      fontFace: FONT_SANS,
      fontSize: 50,
      bold: true,
      color: PALETTE.paper,
    });

    s.addText(
      'Smart 3D Soundproofing Panels Made from Agricultural Waste & Mushroom Mycelium — Designed Using Machine Learning',
      {
        x: 0.85,
        y: 2.75,
        w: 11.0,
        h: 0.95,
        fontFace: FONT_SANS,
        fontSize: 20,
        color: 'D6D3CB',
      }
    );

    const pills = [
      ['WHAT IT DOES', 'Designs eco-friendly 3D acoustic panels in software before molding'],
      ['ML MODELS', 'XGBoost, Random Forest, SVR, PCA, K-Means & SHAP'],
      ['OPTIMIZER', 'NSGA-II balances quietness vs. lightweight build'],
      ['OUTPUT', 'Interactive 3D view, Room echo check & .STL/.OBJ mold export'],
    ];
    pills.forEach(([k, v], i) => {
      const bx = 0.85 + i * 2.95;
      s.addShape('rect', {
        x: bx,
        y: 4.35,
        w: 2.78,
        h: 1.35,
        fill: { color: PALETTE.steelSoft },
        line: { color: '363532', width: 1 },
      });
      s.addText(k, {
        x: bx + 0.16,
        y: 4.52,
        w: 2.46,
        h: 0.24,
        fontFace: FONT_MONO,
        fontSize: 9,
        bold: true,
        color: PALETTE.acid,
      });
      s.addText(v, {
        x: bx + 0.16,
        y: 4.82,
        w: 2.46,
        h: 0.72,
        fontFace: FONT_SANS,
        fontSize: 11,
        color: PALETTE.paper,
      });
    });

    s.addText('[Add Your Team Names · Roll Numbers · Department · Review Date]', {
      x: 0.85,
      y: 6.32,
      w: 11.4,
      h: 0.35,
      fontFace: FONT_MONO,
      fontSize: 10,
      color: '9E9B93',
    });

    s.addNotes(
      'Hello everyone. Our project is MYCOFORM AI. In simple terms, we built a web studio that uses Machine Learning and 3D math to design eco-friendly soundproofing panels made from mushroom mycelium and farm waste—before anyone ever builds a physical mold.'
    );
  }

  // =========================================================================
  // SLIDE 2: INTRODUCTION (Plain English)
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(s, '01 · INTRODUCTION', 'What Is MYCOFORM AI? (In Simple Words)', 2);

    // Big Left Summary Card
    s.addShape('rect', {
      x: 0.65,
      y: 1.6,
      w: 7.2,
      h: 5.15,
      fill: { color: PALETTE.paper },
      line: { color: PALETTE.border, width: 1 },
    });
    s.addText('THE BIG IDEA', {
      x: 0.9,
      y: 1.85,
      w: 6.7,
      h: 0.25,
      fontFace: FONT_MONO,
      fontSize: 10,
      bold: true,
      color: PALETTE.amber,
    });
    s.addText(
      '• Rooms like offices, classrooms, and studios suffer from echo and noise.\n\n' +
        '• Most soundproofing foam today is made from plastic/petroleum (hard to recycle).\n\n' +
        '• Mycelium (mushroom root fibers) grown on farm waste—like hemp or straw—is a natural, biodegradable replacement.\n\n' +
        '• Instead of flat tiles, we carve curved 3D sponge-like tunnels (Gyroid, Schwarz-P, Diamond) inside the panel so sound waves get trapped and absorbed.\n\n' +
        '• Our web app uses Machine Learning to find the best 3D pore shape automatically and lets users download the 3D mold file.',
      {
        x: 0.9,
        y: 2.22,
        w: 6.7,
        h: 4.35,
        fontFace: FONT_SANS,
        fontSize: 13.5,
        color: PALETTE.body,
      }
    );

    // Right 3 Clean Fact Boxes
    const facts = [
      ['100% BIO-BASED', 'Uses 4 real waste materials: Hemp Hurds, Cardboard, Wheat Straw & Flax.'],
      ['NO LAB GUESSWORK', 'Tests 120 virtual shapes & optimizes trade-offs in seconds inside the browser.'],
      ['READY TO BUILD', 'Exports .STL / .OBJ 3D files + gives the exact mixing recipe to grow the panel.'],
    ];
    facts.forEach(([head, body], i) => {
      const y = 1.6 + i * 1.78;
      s.addShape('rect', {
        x: 8.1,
        y,
        w: 4.58,
        h: 1.58,
        fill: { color: i === 1 ? PALETTE.steel : PALETTE.concrete },
        line: { color: PALETTE.border, width: 1 },
      });
      s.addText(head, {
        x: 8.32,
        y: y + 0.22,
        w: 4.1,
        h: 0.26,
        fontFace: FONT_MONO,
        fontSize: 10,
        bold: true,
        color: i === 1 ? PALETTE.acid : PALETTE.amber,
      });
      s.addText(body, {
        x: 8.32,
        y: y + 0.56,
        w: 4.1,
        h: 0.85,
        fontFace: FONT_SANS,
        fontSize: 12,
        color: i === 1 ? PALETTE.paper : PALETTE.steel,
      });
    });

    s.addNotes(
      'Explain clearly: Rooms need acoustic panels to stop echo. Plastic foams pollute, and mycelium is a great eco-friendly replacement. Our app uses ML to design smart 3D internal pores inside mycelium panels so they absorb noise much better than flat blocks.'
    );
  }

  // =========================================================================
  // SLIDE 3: EXISTING SYSTEM vs. PROPOSED SYSTEM
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '02 · PROBLEM, EXISTING VS. PROPOSED SYSTEM',
      'What Exists Today vs. What We Built',
      3
    );

    // Left: Existing System
    s.addShape('rect', {
      x: 0.65,
      y: 1.6,
      w: 5.85,
      h: 5.15,
      fill: { color: PALETTE.paper },
      line: { color: PALETTE.border, width: 1 },
    });
    s.addShape('rect', {
      x: 0.65,
      y: 1.6,
      w: 5.85,
      h: 0.52,
      fill: { color: PALETTE.concrete },
      line: { color: PALETTE.border, width: 1 },
    });
    s.addText('EXISTING SYSTEM (OLD WAY)', {
      x: 0.88,
      y: 1.72,
      w: 5.4,
      h: 0.3,
      fontFace: FONT_MONO,
      fontSize: 11,
      bold: true,
      color: PALETTE.steel,
    });
    s.addText(
      '1. Petroleum Acoustic Foam\n' +
        '   Non-biodegradable plastic foam with high carbon emissions.\n\n' +
        '2. Flat Mycelium Slabs\n' +
        '   Simple flat blocks bounce off mid/low sound waves poorly.\n\n' +
        '3. Slow Trial-and-Error Lab Testing\n' +
        '   Growing and testing one sample takes 2–3 weeks in a lab.\n\n' +
        '4. No AI Optimization or Explanation\n' +
        '   Designers guess pore sizes manually without knowing why a shape works.\n\n' +
        '5. Disconnected Tools\n' +
        '   CAD software, physics formulas, and ML notebooks are all separate.',
      {
        x: 0.88,
        y: 2.32,
        w: 5.4,
        h: 4.2,
        fontFace: FONT_SANS,
        fontSize: 12,
        color: PALETTE.body,
      }
    );

    // Right: Proposed System
    s.addShape('rect', {
      x: 6.8,
      y: 1.6,
      w: 5.88,
      h: 5.15,
      fill: { color: PALETTE.steel },
      line: { color: PALETTE.steel, width: 1 },
    });
    s.addShape('rect', {
      x: 6.8,
      y: 1.6,
      w: 5.88,
      h: 0.52,
      fill: { color: PALETTE.acid },
    });
    s.addText('PROPOSED SYSTEM (MYCOFORM AI)', {
      x: 7.02,
      y: 1.72,
      w: 5.4,
      h: 0.3,
      fontFace: FONT_MONO,
      fontSize: 11,
      bold: true,
      color: PALETTE.steel,
    });
    s.addText(
      '1. Sustainable Farm-Waste Composites\n' +
        '   Models 4 real bio-materials (Hemp, Cardboard, Wheat Straw, Flax).\n\n' +
        '2. Smart 3D TPMS Lattice Geometry\n' +
        '   Carves mathematical Gyroid, Schwarz-P & Diamond tunnels that trap sound.\n\n' +
        '3. Instant ML Prediction (< 1 ms)\n' +
        '   XGBoost predicts sound absorption fast after training on 120 simulated samples.\n\n' +
        '4. Automatic Trade-Off Search + Explanation\n' +
        '   NSGA-II finds quiet + lightweight winners; SHAP explains why.\n\n' +
        '5. All-in-One Interactive Web Studio\n' +
        '   Includes 3D viewer, Room echo calculator, Wet-mix recipe & .STL export.',
      {
        x: 7.02,
        y: 2.32,
        w: 5.4,
        h: 4.2,
        fontFace: FONT_SANS,
        fontSize: 12,
        color: PALETTE.paper,
      }
    );

    s.addNotes(
      'This slide directly answers why our project matters: Old systems rely on plastic foams or flat slabs and slow physical trial-and-error. Our proposed system combines sustainable bio-materials, 3D minimal surfaces, fast ML prediction, NSGA-II optimization, and SHAP explainability inside one browser app.'
    );
  }

  // =========================================================================
  // SLIDE 4: OBJECTIVES
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(s, '03 · PROJECT OBJECTIVES', 'What We Set Out to Achieve', 4);

    const objs = [
      ['01', 'Use Real Material Data', 'Represent 4 real mushroom + agricultural waste combinations using density, porosity, and airflow numbers from research papers.'],
      ['02', 'Measure Geometry First', 'Build the 3D porous lattice first and measure true physical numbers (porosity, pore width, surface area, twistiness) before running ML.'],
      ['03', 'Compare 3 ML Models', 'Benchmark XGBoost, Random Forest, and SVR on the same dataset to find the fastest, most accurate predictor of sound absorption.'],
      ['04', 'Balance Conflicting Goals', 'Use NSGA-II to find the best compromises between maximum sound absorption (quiet room) and minimum panel weight/cost.'],
      ['05', 'Make AI Transparent', 'Use SHAP so users can see exactly which pore features helped or hurt the acoustic score (no "black box" guessing).'],
      ['06', 'Deliver Real Fabrication Files', 'Provide a live 3D sculpting viewer, Room echo (RT₆₀) estimator, casting recipe, and downloadable .STL/.OBJ mold files.'],
    ];

    objs.forEach(([num, head, desc], i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 0.65 + col * 4.08;
      const y = 1.6 + row * 2.65;
      s.addShape('rect', {
        x,
        y,
        w: 3.86,
        h: 2.42,
        fill: { color: PALETTE.paper },
        line: { color: PALETTE.border, width: 1 },
      });
      s.addShape('rect', {
        x: x + 0.22,
        y: y + 0.2,
        w: 0.44,
        h: 0.32,
        fill: { color: PALETTE.steel },
      });
      s.addText(num, {
        x: x + 0.22,
        y: y + 0.23,
        w: 0.44,
        h: 0.26,
        align: 'center',
        fontFace: FONT_MONO,
        fontSize: 10.5,
        bold: true,
        color: PALETTE.acid,
      });
      s.addText(head, {
        x: x + 0.78,
        y: y + 0.2,
        w: 2.9,
        h: 0.36,
        fontFace: FONT_SANS,
        fontSize: 14,
        bold: true,
        color: PALETTE.steel,
      });
      s.addText(desc, {
        x: x + 0.22,
        y: y + 0.72,
        w: 3.42,
        h: 1.5,
        fontFace: FONT_SANS,
        fontSize: 11.5,
        color: PALETTE.body,
      });
    });

    s.addNotes(
      'Each teammate can read two boxes here: material grounding, geometry-first measurement, benchmarking 3 ML models, balancing trade-offs with NSGA-II, explaining with SHAP, and exporting usable 3D molds and room calculations.'
    );
  }

  // =========================================================================
  // SLIDE 5: WORKING METHODOLOGY (Simple 5-Step Flow)
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '04 · WORKING METHODOLOGY',
      'How the System Works Step-by-Step',
      5
    );

    const flow = [
      ['STEP 1\nPick Material', 'Choose one of 4 waste materials (Hemp, Cardboard, Straw, Flax) + desired panel thickness & shape style.'],
      ['STEP 2\nMake 120 Samples', 'Generate 120 varied 3D lattices, measure 10 physical traits, and compute sound scores via acoustic physics.'],
      ['STEP 3\nTrain ML Models', 'Train XGBoost, Random Forest & SVR on 80% of samples and test on 20%. XGBoost wins as fast predictor.'],
      ['STEP 4\nRun NSGA-II + SHAP', 'NSGA-II uses XGBoost to evolve 14 best weight-vs-quietness panels. SHAP shows which features mattered most.'],
      ['STEP 5\nSculpt & Export', 'View winner in 3D, check room echo drop (RT₆₀) & wet-mix recipe, and download .STL / .OBJ mold files.'],
    ];

    flow.forEach(([title, body], i) => {
      const x = 0.65 + i * 2.44;
      const isHighlight = i === 3;
      s.addShape('rect', {
        x,
        y: 1.65,
        w: 2.26,
        h: 3.65,
        fill: { color: isHighlight ? PALETTE.steel : PALETTE.paper },
        line: { color: PALETTE.border, width: 1 },
      });
      s.addText(title, {
        x: x + 0.18,
        y: 1.88,
        w: 1.9,
        h: 0.68,
        fontFace: FONT_SANS,
        fontSize: 14,
        bold: true,
        color: isHighlight ? PALETTE.acid : PALETTE.steel,
      });
      s.addShape('line', {
        x: x + 0.18,
        y: 2.66,
        w: 1.9,
        h: 0,
        line: { color: isHighlight ? '363532' : PALETTE.border, width: 1 },
      });
      s.addText(body, {
        x: x + 0.18,
        y: 2.84,
        w: 1.9,
        h: 2.25,
        fontFace: FONT_SANS,
        fontSize: 11.5,
        color: isHighlight ? PALETTE.paper : PALETTE.body,
      });
    });

    // Bottom Plain-English Cooking Analogy
    s.addShape('rect', {
      x: 0.65,
      y: 5.58,
      w: 12.03,
      h: 1.2,
      fill: { color: PALETTE.concrete },
      line: { color: PALETTE.border, width: 1 },
    });
    s.addText('SIMPLE ANALOGY FOR REVIEWERS:', {
      x: 0.88,
      y: 5.74,
      w: 4.5,
      h: 0.25,
      fontFace: FONT_MONO,
      fontSize: 9.5,
      bold: true,
      color: PALETTE.amber,
    });
    s.addText(
      'XGBoost / Random Forest / SVR are the "Taste-Testers" (they score any panel design in <1 millisecond), while NSGA-II is the "Chef" (it keeps inventing and improving recipes until it finds the best lightweight & quiet designs).',
      {
        x: 0.88,
        y: 6.02,
        w: 11.55,
        h: 0.65,
        fontFace: FONT_SANS,
        fontSize: 12.5,
        bold: true,
        color: PALETTE.steel,
      }
    );

    s.addNotes(
      'If anyone gets confused about how ML and NSGA-II fit together, use this cooking analogy: XGBoost, Random Forest, and SVR are the taste-testers that predict a score fast; NSGA-II is the chef that creates and improves recipes using those scores.'
    );
  }

  // =========================================================================
  // SLIDE 6: DATA & MATERIALS (Simple Overview)
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '05 · DATASET & MATERIALS',
      'What Data Goes In & How It Is Created',
      6
    );

    // Left: How the 120-sample dataset works
    s.addShape('rect', {
      x: 0.65,
      y: 1.58,
      w: 5.75,
      h: 5.2,
      fill: { color: PALETTE.paper },
      line: { color: PALETTE.border, width: 1 },
    });
    s.addText('1. HOW THE 120-PANEL DATASET IS MADE', {
      x: 0.88,
      y: 1.82,
      w: 5.3,
      h: 0.25,
      fontFace: FONT_MONO,
      fontSize: 9.5,
      bold: true,
      color: PALETTE.amber,
    });
    s.addText(
      '• Size: 120 virtual mycelium panels generated evenly across shapes using Latin-Hypercube Sampling (LHS).\n\n' +
        '• Inputs (10 numbers per panel): Porosity %, Pore Twistiness (Tortuosity), Internal Wall Area (S/V), Pore Width, Cell Size, Offset, Wall Thickness, Rear Air Gap, Backing Skin & Moisture %.\n\n' +
        '• Output Labels (from Physics): Sound Absorption Score α_avg (0.0 to 1.0 across 250–4000 Hz) and Panel Mass (kg).\n\n' +
        '• Train/Test Split: 80% Training (96 panels) / 20% Testing (24 panels) + 5-Fold Cross-Validation.',
      {
        x: 0.88,
        y: 2.18,
        w: 5.3,
        h: 4.38,
        fontFace: FONT_SANS,
        fontSize: 11.5,
        color: PALETTE.body,
      }
    );

    // Right: Simple 4-Material Comparison Table
    const mHead: PptxGenJS.TableRow = [
      { text: 'Bio-Material', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.acid, fontFace: FONT_MONO, fontSize: 9.5 } },
      { text: 'Weight', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.paper, fontFace: FONT_MONO, fontSize: 9.5 } },
      { text: 'Cost', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.paper, fontFace: FONT_MONO, fontSize: 9.5 } },
      { text: 'Best Use Case', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.paper, fontFace: FONT_MONO, fontSize: 9.5 } },
    ];
    const simpleNote: Record<string, [string, string]> = {
      trametes_hemp: ['Light-Med', 'All-around default for speech & studio rooms'],
      pleurotus_cardboard: ['Heaviest', 'Cheapest & stiffest; great for thin wall tiles'],
      ganoderma_straw: ['Lightest', 'Best for hanging ceiling panels (lowest weight)'],
      trametes_flax: ['Medium', 'Strong tangled fibers for thin 3D lattice ribs'],
    };
    const mRows: PptxGenJS.TableRow[] = SUBSTRATE_PRESETS.map((sub, idx): PptxGenJS.TableRow => {
      const fill = idx % 2 === 0 ? PALETTE.paper : PALETTE.concrete;
      const [wt, use] = simpleNote[sub.id] ?? ['Medium', sub.notes];
      return [
        { text: sub.name, options: { fill: { color: fill }, bold: true, fontFace: FONT_SANS, fontSize: 10, color: PALETTE.steel } },
        { text: `${wt}\n(${sub.dryDensityKgM3} kg/m³)`, options: { fill: { color: fill }, fontFace: FONT_MONO, fontSize: 9, color: PALETTE.body } },
        { text: `$${sub.substrateCostPerKgUsd.toFixed(2)}/kg`, options: { fill: { color: fill }, fontFace: FONT_MONO, fontSize: 9.5, color: PALETTE.steel } },
        { text: use, options: { fill: { color: fill }, fontFace: FONT_SANS, fontSize: 10, color: PALETTE.body } },
      ];
    });

    s.addTable([mHead, ...mRows], {
      x: 6.62,
      y: 1.58,
      w: 6.06,
      colW: [2.05, 1.15, 0.85, 2.01],
      rowH: [0.44, 1.18, 1.18, 1.18, 1.18],
      border: { type: 'solid', color: PALETTE.border, pt: 1 },
      valign: 'middle',
    });

    s.addNotes(
      'Explain the two types of data: First, real-world material measurements from published research papers (density, cost, porosity). Second, 120 virtual 3D panels created with Latin-Hypercube Sampling and labeled by our acoustic physics equation.'
    );
  }

  // =========================================================================
  // SLIDE 7: ALGORITHMS EXPLAINED SIMPLY (Table + R2 Chart)
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '06 · ALGORITHMS EXPLAINED SIMPLY',
      'What Each Machine Learning Algorithm Does',
      7
    );

    const algRows: PptxGenJS.TableRow[] = [
      [
        { text: 'Algorithm', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.acid, fontFace: FONT_MONO, fontSize: 9.5 } },
        { text: 'Type', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.paper, fontFace: FONT_MONO, fontSize: 9.5 } },
        { text: 'Plain-English Job in Our Project', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.paper, fontFace: FONT_MONO, fontSize: 9.5 } },
      ],
      [
        { text: 'XGBoost (Selected)', options: { bold: true, fill: { color: 'ECF9B8' }, fontFace: FONT_SANS, fontSize: 10.5 } },
        { text: 'Supervised', options: { fill: { color: 'ECF9B8' }, fontFace: FONT_MONO, fontSize: 9 } },
        { text: `Builds 30 small trees in a chain fixing prior mistakes. Fastest & most accurate predictor (R²=${topModel?.testR2.toFixed(3)}).`, options: { fill: { color: 'ECF9B8' }, fontFace: FONT_SANS, fontSize: 10.5 } },
      ],
      [
        { text: 'Random Forest', options: { bold: true, fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 10.5 } },
        { text: 'Supervised', options: { fill: { color: PALETTE.paper }, fontFace: FONT_MONO, fontSize: 9 } },
        { text: 'Builds 24 independent trees and averages their votes. Used as a comparison baseline.', options: { fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 10.5 } },
      ],
      [
        { text: 'SVR (RBF Kernel)', options: { bold: true, fill: { color: PALETTE.concrete }, fontFace: FONT_SANS, fontSize: 10.5 } },
        { text: 'Supervised', options: { fill: { color: PALETTE.concrete }, fontFace: FONT_MONO, fontSize: 9 } },
        { text: 'Fits a smooth mathematical curve through data points to test kernel ML against tree models.', options: { fill: { color: PALETTE.concrete }, fontFace: FONT_SANS, fontSize: 10.5 } },
      ],
      [
        { text: 'NSGA-II', options: { bold: true, fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 10.5 } },
        { text: 'Optimization', options: { fill: { color: PALETTE.paper }, fontFace: FONT_MONO, fontSize: 9 } },
        { text: 'Evolves designs over 22 generations to find the best quietness vs. lightweight compromises.', options: { fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 10.5 } },
      ],
      [
        { text: 'PCA + K-Means (k=3)', options: { bold: true, fill: { color: PALETTE.concrete }, fontFace: FONT_SANS, fontSize: 10.5 } },
        { text: 'Unsupervised', options: { fill: { color: PALETTE.concrete }, fontFace: FONT_MONO, fontSize: 9 } },
        { text: 'Squashes 10 features onto a 2D map (PCA) and groups shapes into 3 design families (K-Means).', options: { fill: { color: PALETTE.concrete }, fontFace: FONT_MONO, fontSize: 10.5 } },
      ],
      [
        { text: 'Monte Carlo SHAP', options: { bold: true, fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 10.5 } },
        { text: 'Explainable AI', options: { fill: { color: PALETTE.paper }, fontFace: FONT_MONO, fontSize: 9 } },
        { text: 'Shows how many points each pore feature added or subtracted from a panel’s prediction.', options: { fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 10.5 } },
      ],
    ];

    s.addTable(algRows, {
      x: 0.65,
      y: 1.56,
      w: 7.45,
      colW: [1.95, 1.3, 4.2],
      rowH: [0.42, 0.78, 0.72, 0.72, 0.78, 0.78, 0.72],
      border: { type: 'solid', color: PALETTE.border, pt: 1 },
      valign: 'middle',
    });

    // Right: Live Benchmark R2 Bar Chart
    s.addChart(
      'bar',
      [
        {
          name: 'Test R²',
          labels: runSummary.benchmarks.map((b) => b.modelName.replace(' Regressor', '')),
          values: runSummary.benchmarks.map((b) => Math.max(0, b.testR2)),
        },
        {
          name: '5-Fold CV R²',
          labels: runSummary.benchmarks.map((b) => b.modelName.replace(' Regressor', '')),
          values: runSummary.benchmarks.map((b) => Math.max(0, b.cvR2Mean)),
        },
      ],
      {
        x: 8.3,
        y: 1.56,
        w: 4.38,
        h: 5.05,
        barDir: 'col',
        barGrouping: 'clustered',
        chartColors: [PALETTE.steel, PALETTE.amber],
        showLegend: true,
        legendPos: 't',
        showValue: true,
        dataLabelFormatCode: '0.00',
        valAxisMinVal: 0,
        valAxisMaxVal: 1.05,
        showTitle: true,
        title: 'Live Model Accuracy (R²)',
        titleFontSize: 11,
      }
    );

    s.addNotes(
      'This table is the easiest way for every teammate to explain the ML algorithms: Three supervised models race (XGBoost wins), NSGA-II searches for optimal compromises, PCA+K-Means cluster shapes visually, and SHAP explains the score.'
    );
  }

  // =========================================================================
  // SLIDE 8: WHAT WE HAVE BUILT (The 7 Modules)
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '07 · WHAT WE HAVE BUILT',
      'Seven Interactive Modules Inside the Web Application',
      8
    );

    const modules = [
      ['01 · Exhibition', 'Introduces the concept + has a live 2D math slicer where users test Gyroid, Schwarz-P, and Diamond pores.'],
      ['02 · Material Archive', 'Compares the 4 bio-materials + runs a live acoustic physics sandbox showing sound curves from 250–4000 Hz.'],
      ['03 · Pareto Lab', 'Runs the NSGA-II optimizer, plots Mass vs. Absorption, maps PCA clusters, and compares any two winners side-by-side.'],
      ['04 · Explainable AI', 'Displays the XGBoost/RF/SVR benchmark table, accuracy scatter plot, and SHAP feature explanation charts.'],
      ['05 · Sculpture Studio', 'Full 3D CAD workbench with Raw Plaster / Wireframe toggle, XY morph pad, slicer, sound chamber & Room RT₆₀ simulator.'],
      ['06 · Object Gallery', 'Saves favorite panels in the browser so users can filter by shape, inspect in 3D, or re-download .STL/.OBJ files.'],
      ['07 · Research Monograph', 'Documents the project methodology, 3-tier software architecture, and honest simulation boundaries + PPT export.'],
    ];

    modules.forEach(([title, desc], i) => {
      const col = i < 4 ? 0 : 1;
      const row = i < 4 ? i : i - 4;
      const x = 0.65 + col * 6.12;
      const y = 1.56 + row * 1.32;
      const isHighlight = i === 4;
      s.addShape('rect', {
        x,
        y,
        w: 5.9,
        h: 1.18,
        fill: { color: isHighlight ? PALETTE.steel : PALETTE.paper },
        line: { color: isHighlight ? PALETTE.steel : PALETTE.border, width: 1 },
      });
      s.addText(title, {
        x: x + 0.2,
        y: y + 0.14,
        w: 5.5,
        h: 0.28,
        fontFace: FONT_MONO,
        fontSize: 10.5,
        bold: true,
        color: isHighlight ? PALETTE.acid : PALETTE.amber,
      });
      s.addText(desc, {
        x: x + 0.2,
        y: y + 0.46,
        w: 5.5,
        h: 0.62,
        fontFace: FONT_SANS,
        fontSize: 11,
        color: isHighlight ? PALETTE.paper : PALETTE.body,
      });
    });

    // Bottom Architecture Strip on right column
    s.addShape('rect', {
      x: 6.77,
      y: 5.52,
      w: 5.9,
      h: 1.18,
      fill: { color: PALETTE.concrete },
      line: { color: PALETTE.border, width: 1 },
    });
    s.addText('TECH STACK SUMMARY', {
      x: 6.97,
      y: 5.66,
      w: 5.5,
      h: 0.26,
      fontFace: FONT_MONO,
      fontSize: 10,
      bold: true,
      color: PALETTE.steel,
    });
    s.addText(
      'React + TypeScript + Three.js (3D) + Plotly (Charts) + Web Worker (Off-thread physics/meshing) + Node/Express & Gemini AI critique API.',
      {
        x: 6.97,
        y: 5.95,
        w: 5.5,
        h: 0.62,
        fontFace: FONT_SANS,
        fontSize: 11,
        color: PALETTE.body,
      }
    );

    s.addNotes(
      'Walk the panel through what we actually built: 7 connected screens sharing one live state. Highlight Sculpture Studio as the centerpiece where 3D modeling, acoustics, room simulation, and CAD export all meet.'
    );
  }

  // =========================================================================
  // SLIDE 9: OUR KEY SPECIALTIES (What Makes This Project Unique)
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '08 · PROJECT SPECIALTIES',
      '6 Things That Make MYCOFORM AI Stand Out',
      9
    );

    const specs = [
      ['01 · Geometry-First Rule', 'Measures real 3D mesh porosity, wall thickness & pore twistiness BEFORE running ML—never fake hardcoded scores.'],
      ['02 · Transparent Explainable AI', 'Shows exact SHAP bars + plain-English acoustic reasons so users trust why a design performs well.'],
      ['03 · Raw Plaster ↔ Wireframe 3D', 'Switch between realistic clay/plaster sculpture rendering and computational wireframe, with live slicing & mold frames.'],
      ['04 · Room Echo (RT₆₀) Simulator', 'Calculates how many seconds of echo drop in a real room (e.g., Conference Room) and auto-sizes the panel count.'],
      ['05 · Wet-Mix Recipe & CO₂ Saved', 'Tells a maker exact kg of dry waste, liters of water & spawn needed—plus estimated CO₂ avoided vs. plastic foam.'],
      ['06 · 1-Click Manufacturing Export', 'Downloads watertight .STL / .OBJ 3D files and 2-part casting molds ready for 3D printing or fabrication.'],
    ];

    specs.forEach(([head, desc], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 0.65 + col * 6.1;
      const y = 1.6 + row * 1.76;
      const isAcc = i === 0 || i === 3;
      s.addShape('rect', {
        x,
        y,
        w: 5.9,
        h: 1.56,
        fill: { color: isAcc ? PALETTE.steel : PALETTE.paper },
        line: { color: isAcc ? PALETTE.steel : PALETTE.border, width: 1 },
      });
      s.addText(head, {
        x: x + 0.22,
        y: y + 0.2,
        w: 5.45,
        h: 0.34,
        fontFace: FONT_SANS,
        fontSize: 15,
        bold: true,
        color: isAcc ? PALETTE.acid : PALETTE.steel,
      });
      s.addText(desc, {
        x: x + 0.22,
        y: y + 0.62,
        w: 5.45,
        h: 0.78,
        fontFace: FONT_SANS,
        fontSize: 12,
        color: isAcc ? PALETTE.paper : PALETTE.body,
      });
    });

    s.addNotes(
      'These 6 specialties are great talking points if an evaluator asks "How is your project different from a normal ML prediction project?" Emphasize Geometry-First physics, SHAP transparency, Room RT60 sizing, and direct .STL mold export.'
    );
  }

  // =========================================================================
  // SLIDE 10: LIVE OPTIMIZATION & EXPLAINABILITY RESULTS
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '09 · OPTIMIZATION & EXPLAINABILITY RESULTS',
      `Live Run Summary (${runSummary.runId}) — Pareto Trade-Offs & Top SHAP Drivers`,
      10
    );

    const paretoPts = runSummary.candidates.filter((c) => c.isPareto);
    const otherPts = runSummary.candidates.filter((c) => !c.isPareto);

    s.addChart(
      'scatter',
      [
        {
          name: 'Best Trade-Offs (Pareto)',
          values: paretoPts.map((c) => ({ x: c.massKg, y: c.avgAbsorption })),
        },
        ...(otherPts.length > 0
          ? [
              {
                name: 'Other Tested Panels',
                values: otherPts.map((c) => ({ x: c.massKg, y: c.avgAbsorption })),
              },
            ]
          : []),
      ],
      {
        x: 0.65,
        y: 1.58,
        w: 5.95,
        h: 4.15,
        chartColors: [PALETTE.steel, 'A8A49B'],
        showLegend: true,
        legendPos: 't',
        showTitle: true,
        title: 'Weight (kg) vs. Sound Absorption (α_avg)',
        titleFontSize: 11,
        catAxisTitle: 'Mass (kg) — Left is Lighter',
        valAxisTitle: 'Absorption α_avg — Up is Quieter',
      }
    );

    const topGlobal = runSummary.globalFeatureImportance.slice(0, 6);
    s.addChart(
      'bar',
      [
        {
          name: 'Importance',
          labels: [...topGlobal].reverse().map((g) => g.feature),
          values: [...topGlobal].reverse().map((g) => g.meanAbsShap),
        },
      ],
      {
        x: 6.8,
        y: 1.58,
        w: 5.88,
        h: 4.15,
        barDir: 'bar',
        chartColors: [PALETTE.steel],
        showLegend: false,
        showValue: true,
        dataLabelFormatCode: '0.000',
        showTitle: true,
        title: 'Top Features Driving Sound Absorption (SHAP)',
        titleFontSize: 11,
      }
    );

    // Bottom summary strip
    s.addShape('rect', {
      x: 0.65,
      y: 5.9,
      w: 12.03,
      h: 0.9,
      fill: { color: PALETTE.concrete },
      line: { color: PALETTE.border, width: 1 },
    });
    s.addText(
      `Key Finding: Out of ${runSummary.candidates.length} candidates, ${runSummary.paretoCount} Pareto winners (+${runSummary.hypervolumeGainPct}% gain) balance quietness vs. low weight. Active piece ${selectedCandidate.name} achieves α=${selectedCandidate.avgAbsorption.toFixed(2)} at ${selectedCandidate.massKg.toFixed(2)} kg.`,
      {
        x: 0.88,
        y: 6.1,
        w: 11.55,
        h: 0.5,
        fontFace: FONT_SANS,
        fontSize: 12,
        bold: true,
        color: PALETTE.steel,
      }
    );

    s.addNotes(
      'Left chart shows our NSGA-II Pareto frontier—the dark dots along the top-left edge are our undefeated best compromises between light weight and quietness. Right chart shows SHAP proving which geometry features actually drive sound absorption.'
    );
  }

  // =========================================================================
  // SLIDE 11: ARCHITECTURAL ROOM ECHO (RT60) & BIO-RECIPE PROOF
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '10 · REAL-WORLD IMPACT',
      `Room Echo Reduction (${roomSim.untreatedMidRt60.toFixed(2)}s → ${roomSim.treatedMidRt60.toFixed(2)}s) & Growing Recipe`,
      11
    );

    s.addChart(
      'bar',
      [
        {
          name: 'Bare Room',
          labels: roomSim.bandRows.map((r) => `${r.freqHz} Hz`),
          values: roomSim.bandRows.map((r) => r.untreatedSec),
        },
        {
          name: 'Flat Mycelium Slab',
          labels: roomSim.bandRows.map((r) => `${r.freqHz} Hz`),
          values: roomSim.bandRows.map((r) => r.flatSlabSec),
        },
        {
          name: 'Our 3D Sculpted Panel',
          labels: roomSim.bandRows.map((r) => `${r.freqHz} Hz`),
          values: roomSim.bandRows.map((r) => r.treatedSec),
        },
      ],
      {
        x: 0.65,
        y: 1.58,
        w: 7.2,
        h: 5.2,
        barDir: 'col',
        barGrouping: 'clustered',
        chartColors: ['CFCBC2', '7A7770', PALETTE.steel],
        showLegend: true,
        legendPos: 't',
        showTitle: true,
        title: 'Conference Room Echo Time RT₆₀ (Lower Bars = Less Echo)',
        titleFontSize: 11,
        valAxisTitle: 'Echo Decay (Seconds)',
      }
    );

    // Right: Simple Recipe & Impact Summary
    const rec = roomSim.recipe.batchTotal;
    s.addShape('rect', {
      x: 8.05,
      y: 1.58,
      w: 4.63,
      h: 5.2,
      fill: { color: PALETTE.steel },
      line: { color: PALETTE.steel, width: 1 },
    });
    s.addText('REAL ROOM + BIO-RECIPE OUTPUT', {
      x: 8.28,
      y: 1.82,
      w: 4.18,
      h: 0.25,
      fontFace: FONT_MONO,
      fontSize: 9.5,
      bold: true,
      color: PALETTE.acid,
    });
    s.addText(
      `Sample Room: 5.5 × 4.2 × 2.9 m\n` +
        `Panels Mounted: ${roomSim.appliedPanelCount} pcs\n` +
        `Echo Drop: -${roomSim.rt60ReductionPct}% (-${roomSim.splDropDb} dB)\n\n` +
        `Batch Growing Recipe (${activeSub.feedstock}):\n` +
        `• Dry Waste Mix: ${rec.drySubstrateKg} kg\n` +
        `• Hydration Water: ${rec.hydrationWaterKg} L\n` +
        `• Grain Spawn (12%): ${rec.myceliumSpawnKg} kg\n` +
        `• Cure Time: ${roomSim.recipe.growthWindowDays}\n` +
        `• Est. Material Cost: $${rec.substrateCostUsd.toFixed(2)}\n\n` +
        `Est. Carbon Saved vs. Plastic Foam:\n` +
        `~${rec.co2SavedVsPuFoamKg} kg CO₂e avoided`,
      {
        x: 8.28,
        y: 2.18,
        w: 4.18,
        h: 4.4,
        fontFace: FONT_SANS,
        fontSize: 11.5,
        color: PALETTE.paper,
      }
    );

    s.addNotes(
      'Here is how the project translates into real architectural use: Installing 28 of our sculpted panels in a standard conference room cuts echo by over half—beating flat mycelium slabs—while telling the builder the exact waste mix, water, spawn, cost, and carbon saved.'
    );
  }

  // =========================================================================
  // SLIDE 12: CONCLUSION, HONEST BOUNDARIES & FUTURE SCOPE
  // =========================================================================
  {
    const s = pptx.addSlide();
    addSlideFrame(
      s,
      '11 · CONCLUSION & FUTURE SCOPE',
      'Summary, Scientific Honesty & Next Steps',
      12
    );

    // Top: What is real vs simulated (super clear for viva!)
    const rows: PptxGenJS.TableRow[] = [
      [
        { text: 'Project Part', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.acid, fontFace: FONT_MONO, fontSize: 9.5 } },
        { text: 'Data Source / Validation Status', options: { bold: true, fill: { color: PALETTE.steel }, color: PALETTE.paper, fontFace: FONT_MONO, fontSize: 9.5 } },
      ],
      [
        { text: 'Material Properties (Density, Cost, Resistivity)', options: { bold: true, fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 11 } },
        { text: 'Real published lab data from peer-reviewed mycelium research papers.', options: { fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 11 } },
      ],
      [
        { text: '3D Shape Metrics (Porosity, Wall, Pore Size)', options: { bold: true, fill: { color: PALETTE.concrete }, fontFace: FONT_SANS, fontSize: 11 } },
        { text: 'Exact mathematical measurements computed directly from the 3D voxel geometry.', options: { fill: { color: PALETTE.concrete }, fontFace: FONT_SANS, fontSize: 11 } },
      ],
      [
        { text: 'Sound Absorption, Room RT₆₀ & Carbon Benchmark', options: { bold: true, fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 11 } },
        { text: 'Physics-based simulations (JCA+TMM & Norris–Eyring) — not yet physically lab-tested.', options: { fill: { color: PALETTE.paper }, fontFace: FONT_SANS, fontSize: 11 } },
      ],
    ];

    s.addTable(rows, {
      x: 0.65,
      y: 1.58,
      w: 12.03,
      colW: [4.3, 7.73],
      rowH: [0.44, 0.72, 0.72, 0.72],
      border: { type: 'solid', color: PALETTE.border, pt: 1 },
      valign: 'middle',
    });

    // Bottom Left: Conclusion
    s.addShape('rect', {
      x: 0.65,
      y: 4.42,
      w: 5.85,
      h: 2.38,
      fill: { color: PALETTE.steel },
    });
    s.addText('CONCLUSION', {
      x: 0.88,
      y: 4.62,
      w: 5.4,
      h: 0.25,
      fontFace: FONT_MONO,
      fontSize: 10,
      bold: true,
      color: PALETTE.acid,
    });
    s.addText(
      'MYCOFORM AI successfully unites sustainable biomaterials, acoustic physics, XGBoost surrogates, NSGA-II multi-objective search, SHAP explainability, and 3D CAD export into one intuitive browser studio.',
      {
        x: 0.88,
        y: 4.95,
        w: 5.4,
        h: 1.65,
        fontFace: FONT_SANS,
        fontSize: 12.5,
        color: PALETTE.paper,
      }
    );

    // Bottom Right: Future Scope
    s.addShape('rect', {
      x: 6.8,
      y: 4.42,
      w: 5.88,
      h: 2.38,
      fill: { color: PALETTE.paper },
      line: { color: PALETTE.border, width: 1 },
    });
    s.addText('FUTURE SCOPE', {
      x: 7.02,
      y: 4.62,
      w: 5.4,
      h: 0.25,
      fontFace: FONT_MONO,
      fontSize: 10,
      bold: true,
      color: PALETTE.amber,
    });
    s.addText(
      '• Grow physical hemp-mycelium tiles from exported .STL molds and test in an ISO 10534-2 impedance tube.\n' +
        '• Add live Web Audio filtering so users can literally hear noise drop through the panel.\n' +
        '• Support multi-layer gradient pore structures.',
      {
        x: 7.02,
        y: 4.95,
        w: 5.4,
        h: 1.65,
        fontFace: FONT_SANS,
        fontSize: 12,
        color: PALETTE.body,
      }
    );

    s.addNotes(
      'Close strongly by being honest about what is literature-backed vs. exact geometry vs. physics simulation, then state our clear future plans: growing real prototypes from our STL molds and testing them in an acoustic impedance tube. Thank you!'
    );
  }

  const fileName = `MYCOFORM_AI_Simple_Review_${runSummary.runId}.pptx`;
  await pptx.writeFile({ fileName });
  return fileName;
}
