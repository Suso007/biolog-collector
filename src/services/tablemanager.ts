import db from '../db/knex';

export class TableManager {
  /**
   * Ensures the partition for the current month exists.
   * If TABLE_STRATEGY is PARTITIONED or BOTH, this runs.
   */
  static async ensurePartitionExists(date: Date) {
    const year = date.getFullYear();
    const month = date.getMonth() + 1; // 1-12
    const startObj = new Date(year, month - 1, 1);
    const endObj = new Date(year, month, 1); // First day of next month

    const partitionName = `biolog_${year}_${month.toString().padStart(2, '0')}`;
    const startStr = startObj.toISOString().split('T')[0];
    const endStr = endObj.toISOString().split('T')[0];

    // Raw SQL to create partition if not exists
    const sql = `
      CREATE TABLE IF NOT EXISTS "${partitionName}" 
      PARTITION OF "biolog"
      FOR VALUES FROM ('${startStr}') TO ('${endStr}');
    `;

    try {
      await db.raw(sql);
    } catch (error) {
      console.error(`Error ensuring partition ${partitionName}:`, error);
    }
  }
}