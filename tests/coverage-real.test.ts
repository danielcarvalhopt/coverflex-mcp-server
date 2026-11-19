import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('Complete API Coverage from Source', () => {
  const parsedEndpoints = JSON.parse(
    readFileSync(resolve(__dirname, '../docs/parsed-endpoints.json'), 'utf-8')
  );

  // Helper to convert path to tool name
  function pathToToolName(path: string): string {
    return 'coverflex_get_' + path
      .replace(/^\//, '')
      .replace(/\//g, '_')
      .replace(/:(\w+)/g, '$1')
      .replace(/-/g, '_')
      .replace(/__+/g, '_');
  }

  it('should have parsed all GET rows from source', () => {
    expect(parsedEndpoints.total_get_rows).toBeGreaterThanOrEqual(117);
    expect(parsedEndpoints.total_get_rows).toBe(parsedEndpoints.endpoints.length);
  });

  it('should exclude only card secrets and candidate endpoints', () => {
    const excluded = parsedEndpoints.endpoints.filter(
      (ep: any) => ep.excluded
    );
    
    expect(parsedEndpoints.excluded_count).toBe(excluded.length);
    
    // Check exclusion reasons
    const reasons = parsedEndpoints.excluded_by_reason;
    expect(reasons).toHaveProperty('pre-hire-offer-flow');
    
    // All excluded should be candidate endpoints (card secrets are POST, not GET)
    const candidateExcluded = excluded.filter((e: any) => e.path.startsWith('/candidate/'));
    expect(candidateExcluded.length).toBe(excluded.length);
  });

  it('should have correct mappable count', () => {
    const mappable = parsedEndpoints.endpoints.filter(
      (ep: any) => !ep.excluded && ep.isRead
    );
    expect(mappable.length).toBe(parsedEndpoints.mappable_endpoints);
    expect(parsedEndpoints.mappable_endpoints).toBeGreaterThanOrEqual(115);
  });

  it('should cover employee, v2, Italy, Germany, and root paths', () => {
    const allPaths = parsedEndpoints.endpoints
      .filter((e: any) => !e.excluded)
      .map((e: any) => e.path);
    
    // Employee paths
    expect(allPaths.some((p: string) => p.startsWith('/employee/'))).toBe(true);
    
    // V2 paths
    expect(allPaths.some((p: string) => p.startsWith('/v2/employee/'))).toBe(true);
    
    // Germany paths
    expect(allPaths.some((p: string) => p.includes('/de/'))).toBe(true);
    
    // Italy paths (TFR, welfare)
    expect(allPaths.some((p: string) => p.includes('/tfr'))).toBe(true);
    expect(allPaths.some((p: string) => p.includes('/welfare/'))).toBe(true);
    
    // Root paths
    expect(allPaths).toContain('/nps');
    expect(allPaths).toContain('/forms/:id');
    expect(allPaths).toContain('/external-integrations');
    expect(allPaths).toContain('/generic-documents/:language/:slug');
  });

  it('should mark country-specific endpoints', () => {
    const germany = parsedEndpoints.endpoints.filter(
      (ep: any) => ep.countrySpecific === 'Germany' && !ep.excluded
    );
    const italy = parsedEndpoints.endpoints.filter(
      (ep: any) => ep.countrySpecific === 'Italy' && !ep.excluded
    );
    
    expect(germany.length).toBeGreaterThan(0);
    expect(italy.length).toBeGreaterThan(0);
    
    expect(parsedEndpoints.by_country.germany).toBe(germany.length);
    expect(parsedEndpoints.by_country.italy).toBe(italy.length);
  });

  it('should have 9 verified endpoints', () => {
    const verified = parsedEndpoints.endpoints.filter(
      (ep: any) => ep.confidence === 'verified' && !ep.excluded
    );
    expect(verified.length).toBe(9);
    
    // Check some known verified endpoints
    const verifiedPaths = verified.map((e: any) => e.path);
    expect(verifiedPaths).toContain('/employee/card');
    expect(verifiedPaths).toContain('/employee/cards');
    expect(verifiedPaths).toContain('/employee/pockets');
    expect(verifiedPaths).toContain('/employee/movements');
    expect(verifiedPaths).toContain('/employee/operations');
  });

  it('should generate correct tool names for all path types', () => {
    expect(pathToToolName('/employee/card')).toBe('coverflex_get_employee_card');
    expect(pathToToolName('/v2/employee/balances')).toBe('coverflex_get_v2_employee_balances');
    expect(pathToToolName('/nps')).toBe('coverflex_get_nps');
    expect(pathToToolName('/forms/:id')).toBe('coverflex_get_forms_id');
    expect(pathToToolName('/v2/employee/de/occasion-gifts/occasions')).toBe('coverflex_get_v2_employee_de_occasion_gifts_occasions');
  });

  it('CRITICAL: every GET row must be either mapped or excluded', () => {
    const unmapped: string[] = [];
    const wronglyExcluded: string[] = [];
    
    for (const ep of parsedEndpoints.endpoints) {
      if (ep.excluded) {
        // Verify exclusion is valid
        if (!ep.path.startsWith('/candidate/') && 
            !ep.path.includes('sensitive-details') && 
            !ep.path.includes('sensitive-pin')) {
          wronglyExcluded.push(`${ep.path} excluded as ${ep.excluded}`);
        }
      } else if (!ep.isRead) {
        // This should never happen for GET rows
        unmapped.push(`${ep.path} marked as not read`);
      }
      // All non-excluded GET rows should be mappable (handled by the tool generator)
    }
    
    if (unmapped.length > 0) {
      throw new Error(`Unmapped GET rows found:\n${unmapped.join('\n')}`);
    }
    
    if (wronglyExcluded.length > 0) {
      throw new Error(`Wrongly excluded rows found:\n${wronglyExcluded.join('\n')}`);
    }
  });

  it('should load the index.ts which reads from parsed-endpoints.json', async () => {
    const indexContent = readFileSync(
      resolve(__dirname, '../src/index.ts'),
      'utf-8'
    );
    expect(indexContent).toContain('parsed-endpoints.json');
    expect(indexContent).toContain('parsedEndpoints');
  });

  it('should not have any invented endpoints', () => {
    // Check that none of the previously invented paths exist
    const inventedPaths = [
      '/employee/profile',
      '/employee/profile/address',
      '/employee/compensation/history',
      '/employee/cards/:id/limits',
      '/employee/pockets/:id/balance',
    ];
    
    const allPaths = parsedEndpoints.endpoints.map((e: any) => e.path);
    
    for (const invented of inventedPaths) {
      expect(allPaths).not.toContain(invented);
    }
  });

  it('should have all real paths from source', () => {
    const allPaths = parsedEndpoints.endpoints.map((e: any) => e.path);
    
    // Verify paths the user mentioned
    expect(allPaths).toContain('/employee/card');
    expect(allPaths).toContain('/employee/movements/history');
    expect(allPaths).toContain('/employee/operations/:id/files');
    
    // V2 paths
    expect(allPaths).toContain('/v2/employee/balances');
    expect(allPaths).toContain('/v2/employee/operations');
    
    // Italy paths
    expect(allPaths).toContain('/employee/tfr');
    expect(allPaths).toContain('/employee/welfare/balance');
    
    // Germany paths
    expect(allPaths).toContain('/v2/employee/de/occasion-gifts/occasions');
  });
});
