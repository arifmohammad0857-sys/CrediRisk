declare module "node:sqlite" {
  export interface StatementSync {
    run(...params: Array<string | number | null | Uint8Array>): {
      changes: number | bigint;
      lastInsertRowid: number | bigint;
    };
    get(...params: Array<string | number | null | Uint8Array>): Record<string, unknown> | undefined;
    all(...params: Array<string | number | null | Uint8Array>): Array<Record<string, unknown>>;
  }

  export class DatabaseSync {
    constructor(location: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
