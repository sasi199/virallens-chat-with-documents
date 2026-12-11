import type { Request, Response } from 'express';

import { getHealthStatus, getReadinessStatus } from '../services/health.service.js';
import type { ApiResponse } from '../types/api.js';
import type { HealthStatus, ReadinessStatus } from '../types/health.js';

export function getHealth(_req: Request, res: Response<ApiResponse<HealthStatus>>): void {
  res.status(200).json({ success: true, data: getHealthStatus() });
}

export async function getReadiness(
  _req: Request,
  res: Response<ApiResponse<ReadinessStatus>>,
): Promise<void> {
  const status = await getReadinessStatus();
  res.status(status.ready ? 200 : 503).json({ success: true, data: status });
}
