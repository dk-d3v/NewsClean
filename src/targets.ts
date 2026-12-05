import targetsJson from '../rules/targets.json';

/** One target site from `rules/targets.json`. */
export interface Target {
  site: string;
  domains: string[];
  homeUrl: string;
  articleUrl: string;
}

export const targets: readonly Target[] = targetsJson;
