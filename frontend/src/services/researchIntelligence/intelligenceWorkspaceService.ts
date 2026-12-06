import type {
  IntelligenceSectionId,
  IntelligenceWorkspaceState,
} from './types.ts';
import type { ResearchDatasetPresetId } from '../research/types.ts';

const STORAGE_KEY = 'nextrade_phase59_intel_workspace_v1';

const DEFAULT_STATE: IntelligenceWorkspaceState = {
  activeSection: 'overview',
  datasetAId: 'NIFTY_1D_120',
  datasetBId: 'NIFTY_15M_90',
  patternDatasetId: 'NIFTY_1D_120',
  insightDatasetId: 'NIFTY_1D_120',
};

const VALID_SECTIONS: IntelligenceSectionId[] = [
  'overview',
  'comparison',
  'patterns',
  'insights',
  'knowledge',
  'history',
];

const VALID_PRESETS: ResearchDatasetPresetId[] = ['NIFTY_1D_120', 'NIFTY_15M_90'];

export function parseIntelligenceWorkspaceSafely(
  raw: string | null
): IntelligenceWorkspaceState {
  try {
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_STATE };
    }
    return {
      activeSection: VALID_SECTIONS.includes(parsed.activeSection)
        ? parsed.activeSection
        : DEFAULT_STATE.activeSection,
      datasetAId: VALID_PRESETS.includes(parsed.datasetAId)
        ? parsed.datasetAId
        : DEFAULT_STATE.datasetAId,
      datasetBId: VALID_PRESETS.includes(parsed.datasetBId)
        ? parsed.datasetBId
        : DEFAULT_STATE.datasetBId,
      patternDatasetId: VALID_PRESETS.includes(parsed.patternDatasetId)
        ? parsed.patternDatasetId
        : DEFAULT_STATE.patternDatasetId,
      insightDatasetId: VALID_PRESETS.includes(parsed.insightDatasetId)
        ? parsed.insightDatasetId
        : DEFAULT_STATE.insightDatasetId,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function safeWriteState(state: IntelligenceWorkspaceState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export class IntelligenceWorkspaceStore {
  private state: IntelligenceWorkspaceState;
  private listeners = new Set<(state: IntelligenceWorkspaceState) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist && typeof window !== 'undefined' && window.localStorage) {
      try {
        this.state = parseIntelligenceWorkspaceSafely(window.localStorage.getItem(STORAGE_KEY));
      } catch {
        this.state = { ...DEFAULT_STATE };
      }
    } else {
      this.state = { ...DEFAULT_STATE };
    }
  }

  getState(): IntelligenceWorkspaceState {
    return { ...this.state };
  }

  subscribe(listener: (state: IntelligenceWorkspaceState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWriteState(this.state);
    const copy = this.getState();
    this.listeners.forEach((fn) => fn(copy));
  }

  setActiveSection(section: IntelligenceSectionId): void {
    this.state = { ...this.state, activeSection: section };
    this.emit();
  }

  setDatasetPair(datasetAId: ResearchDatasetPresetId, datasetBId: ResearchDatasetPresetId): void {
    this.state = { ...this.state, datasetAId, datasetBId };
    this.emit();
  }

  setPatternDatasetId(datasetId: ResearchDatasetPresetId): void {
    this.state = { ...this.state, patternDatasetId: datasetId };
    this.emit();
  }

  setInsightDatasetId(datasetId: ResearchDatasetPresetId): void {
    this.state = { ...this.state, insightDatasetId: datasetId };
    this.emit();
  }
}

export const intelligenceWorkspaceService = new IntelligenceWorkspaceStore(true);
