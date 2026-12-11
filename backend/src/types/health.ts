export interface HealthStatus {
  status: 'ok';
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
}

type Configuration = 'configured' | 'not_configured';

export interface ReadinessStatus {
  ready: boolean;
  database: 'ok' | 'unavailable';
  /** Whether keys are set. It does not mean the service was reached. */
  vectorStore: Configuration;
  languageModel: Configuration;
}
