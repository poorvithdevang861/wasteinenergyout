import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { pool } from '../db/pool.js';

export interface AuditEntry {
  actorUserId: string | null;
  actorOrgId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  async log(entry: AuditEntry, client?: PoolClient): Promise<void> {
    const executor = client ?? pool;
    await executor.query(
      `INSERT INTO audit_logs (actor_user_id, actor_org_id, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        entry.actorUserId,
        entry.actorOrgId,
        entry.action,
        entry.entityType,
        entry.entityId ?? null,
        JSON.stringify(entry.metadata ?? {}),
      ],
    );
  }
}
