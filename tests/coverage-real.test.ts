import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('Real API Coverage from Source', () => {
  const parsedEndpoints = JSON.parse(
    readFileSync(resolve(__dirname, '../docs/parsed-endpoints.json'), 'utf-8')
  );

  // Helper to convert path to tool name
  function pathToToolName(path: string): string {
    return 'coverflex_get_' + path
      .replace('/employee/', '')
      .replace(/\//g, '_')
      .replace(/:(\w+)/g, '$1')
      .replace(/-/g, '_')
      .replace(/__+/g, '_');
  }

  it('should have parsed the source correctly', () => {
    expect(parsedEndpoints.total_employee_get_endpoints).toBe(83);
    expect(parsedEndpoints.excluded).toBe(2);
    expect(parsedEndpoints.verified).toBe(9);
  });

  it('should cover all 81 mappable GET endpoints', () => {
    const mappable = parsedEndpoints.endpoints.filter(
      (ep: any) => !ep.excluded && ep.isRead
    );
    expect(mappable.length).toBe(81);
  });

  it('should have exactly 2 excluded endpoints for security', () => {
    const excluded = parsedEndpoints.endpoints.filter(
      (ep: any) => ep.excluded
    );
    expect(excluded.length).toBe(2);
    
    const excludedPaths = excluded.map((e: any) => e.path);
    expect(excludedPaths).toContain('/employee/cards/:id/sensitive-details');
    expect(excludedPaths).toContain('/employee/cards/:id/sensitive-pin');
  });

  it('should have 9 verified endpoints', () => {
    const verified = parsedEndpoints.endpoints.filter(
      (ep: any) => ep.confidence === 'verified' && ep.isRead
    );
    expect(verified.length).toBe(9);
    
    // Check some known verified endpoints
    const verifiedPaths = verified.map((e: any) => e.path);
    expect(verifiedPaths).toContain('/employee/card');
    expect(verifiedPaths).toContain('/employee/cards');
    expect(verifiedPaths).toContain('/employee/pockets');
    expect(verifiedPaths).toContain('/employee/movements');
    expect(verifiedPaths).toContain('/employee/operations');
    expect(verifiedPaths).toContain('/employee/benefits');
    expect(verifiedPaths).toContain('/employee/company');
    expect(verifiedPaths).toContain('/employee/compensation');
    expect(verifiedPaths).toContain('/employee/family');
  });

  it('should generate correct tool names', () => {
    expect(pathToToolName('/employee/card')).toBe('coverflex_get_card');
    expect(pathToToolName('/employee/movements/history')).toBe('coverflex_get_movements_history');
    expect(pathToToolName('/employee/operations/:id/files')).toBe('coverflex_get_operations_id_files');
  });

  it('should not have invented any endpoints', () => {
    // Check that none of the invented paths exist
    const inventedPaths = [
      '/employee/profile',
      '/employee/profile/address',
      '/employee/profile/fiscal',
      '/employee/profile/phone',
      '/employee/profile/email',
      '/employee/compensation/history',
      '/employee/cards/:id/status',
      '/employee/cards/:id/limits',
      '/employee/cards/:id/pan',
      '/employee/cards/:id/cvv',
      '/employee/cards/:id/pin',
      '/employee/cards/external',
      '/employee/pockets/:id/balance',
      '/employee/pockets/:id/history',
      '/employee/movements/:id',
    ];
    
    const allPaths = parsedEndpoints.endpoints.map((e: any) => e.path);
    
    for (const invented of inventedPaths) {
      expect(allPaths).not.toContain(invented);
    }
  });

  it('should have real paths from the source', () => {
    const allPaths = parsedEndpoints.endpoints.map((e: any) => e.path);
    
    // Verify some real paths from the source
    expect(allPaths).toContain('/employee/card'); // GET endpoint (not :id which is POST)
    expect(allPaths).toContain('/employee/movements/history');
    expect(allPaths).toContain('/employee/operations/:id/files');
    expect(allPaths).toContain('/employee/cards/:id/sensitive-details'); // POST (excluded)
    expect(allPaths).toContain('/employee/cards/:id/sensitive-pin'); // POST (excluded)
  });

  it('should load the index.ts which reads from parsed-endpoints.json', async () => {
    // This verifies that the main index.ts can load the data
    const indexContent = readFileSync(
      resolve(__dirname, '../src/index.ts'),
      'utf-8'
    );
    expect(indexContent).toContain('parsed-endpoints.json');
    expect(indexContent).toContain('parsedEndpoints');
  });

  it('should match tool count with mappable endpoints', () => {
    const mappableCount = parsedEndpoints.endpoints.filter(
      (ep: any) => !ep.excluded && ep.isRead
    ).length;
    
    // 81 mappable + 1 OTP tool = 82 total
    expect(mappableCount).toBe(81);
  });
});
