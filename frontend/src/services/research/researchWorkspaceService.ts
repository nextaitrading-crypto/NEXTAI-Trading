import type {
  ResearchDatasetPresetId,
  ResearchSectionId,
  ResearchWorkspaceState,
} from './types.ts';

const STORAGE_KEY = 'nextrade_phase58_research_workspace_v1';

const DEFAULT_STATE: ResearchWorkspaceState = {
  activeSection: 'overview',
  selectedPreset: 'NIFTY_1D_120',
  selectedReportId: null,
  isLoading: false,
  errorMessage: null,
};

const VALID_SECTIONS: ResearchSectionId[] = [
  'overview',
  'historical',
  'indicators',
  'volatility',
  'reports',
  'history',
];

const VALID_PRESETS: ResearchDatasetPresetId[] = ['NIFTY_1D_120', 'NIFTY_15M_90'];

export function parseWorkspaceStateSafely(raw: string | null): ResearchWorkspaceState {
  try {
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ...DEFAULT_STATE };
    return {
      activeSection: VALID_SECTIONS.includes(parsed.activeSection)
        ? parsed.activeSection
        : DEFAULT_STATE.activeSection,
      selectedPreset: VALID_PRESETS.includes(parsed.selectedPreset)
        ? parsed.selectedPreset
        : DEFAULT_STATE.selectedPreset,
      selectedReportId: typeof parsed.selectedReportId === 'string' ? parsed.selectedReportId : null,
      isLoading: false,
      errorMessage: null,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function safeWriteWorkspaceState(state: ResearchWorkspaceState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeSection: state.activeSection,
        selectedPreset: state.selectedPreset,
        selectedReportId: state.selectedReportId,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export class ResearchWorkspaceStore {
  private state: ResearchWorkspaceState;
  private listeners = new Set<(state: ResearchWorkspaceState) => void>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist && typeof window !== 'undefined' && window.localStorage) {
      try {
        this.state = parseWorkspaceStateSafely(window.localStorage.getItem(STORAGE_KEY));
      } catch {
        this.state = { ...DEFAULT_STATE };
      }
    } else {
      this.state = { ...DEFAULT_STATE };
    }
  }

  getState(): ResearchWorkspaceState {
    return { ...this.state };
  }

  subscribe(listener: (state: ResearchWorkspaceState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWriteWorkspaceState(this.state);
    const copy = this.getState();
    this.listeners.forEach((fn) => fn(copy));
  }

  setActiveSection(section: ResearchSectionId): void {
    this.state = { ...this.state, activeSection: section, errorMessage: null };
    this.emit();
  }

  setSelectedPreset(preset: ResearchDatasetPresetId): void {
    this.state = { ...this.state, selectedPreset: preset, errorMessage: null };
    this.emit();
  }

  setSelectedReportId(reportId: string | null): void {
    this.state = { ...this.state, selectedReportId: reportId };
    this.emit();
  }

  setError(errorMessage: string | null): void {
    this.state = { ...this.state, errorMessage, isLoading: false };
    this.emit();
  }
}

export const researchWorkspaceService = new ResearchWorkspaceStore(true);
