import { useCallback, useRef, useState } from "react";
import type { ProfilerOnRenderCallback } from "react";
import { measureInteraction, toProfilerSample } from "./profiling";
import type { BenchmarkScenarioId, InteractionMeasure, ProfilerSample } from "./profiling";

export function useDashboardMetrics() {
  const [samples, setSamples] = useState<ProfilerSample[]>([]);
  const [interactions, setInteractions] = useState<InteractionMeasure[]>([]);
  const samplesRef = useRef<ProfilerSample[]>([]);
  const lastPublishRef = useRef(0);
  const suppressNextPublishRef = useRef(false);

  const onProfilerRender = useCallback<ProfilerOnRenderCallback>((...args) => {
    const sample = toProfilerSample(...args);
    samplesRef.current = [...samplesRef.current.slice(-79), sample];
    const now = performance.now();

    if (suppressNextPublishRef.current) {
      suppressNextPublishRef.current = false;
      return;
    }

    if (samplesRef.current.length === 1 || now - lastPublishRef.current > 500) {
      lastPublishRef.current = now;
      suppressNextPublishRef.current = true;
      setSamples(samplesRef.current);
    }
  }, []);

  const recordInteraction = useCallback((scenario: BenchmarkScenarioId, label: string, action: () => void) => {
    const { measure } = measureInteraction(scenario, label, action);
    setInteractions((current) => [...current.slice(-7), measure]);
  }, []);

  const resetMetrics = useCallback(() => {
    samplesRef.current = [];
    lastPublishRef.current = 0;
    suppressNextPublishRef.current = false;
    setSamples([]);
    setInteractions([]);
    performance.clearMarks();
    performance.clearMeasures();
  }, []);

  return { samples, interactions, onProfilerRender, recordInteraction, resetMetrics };
}
