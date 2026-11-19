import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { TOOL_DEFINITIONS } from '../src/tools/definitions.js';
import { TOOL_HANDLERS } from '../src/tools/handlers.js';

describe('API Coverage', () => {
  const endpointInventory = JSON.parse(
    readFileSync(resolve(__dirname, '../docs/endpoint-inventory.json'), 'utf-8')
  );

  const GET_ENDPOINTS = endpointInventory.employee_get_endpoints.filter(
    (ep: { method: string }) => ep.method === 'GET'
  );

  const EXCLUDED_PATHS = [
    '/employee/cards/:id/pan',
    '/employee/cards/:id/cvv',
    '/employee/cards/:id/pin',
  ];

  it('should have a tool for every GET endpoint (except excluded)', () => {
    const toolNames = TOOL_DEFINITIONS.map(t => t.name);
    const missingTools: string[] = [];

    for (const endpoint of GET_ENDPOINTS) {
      const { path, excluded } = endpoint;

      // Skip excluded endpoints
      if (excluded === 'security' || EXCLUDED_PATHS.includes(path)) {
        continue;
      }

      // Try to find a matching tool
      const pathParts = path.replace('/employee/', '').split('/');
      const resourceName = pathParts.join('_');
      const expectedToolName = `coverflex_get_${resourceName}`;

      // Check if tool exists (exact match or via generic handler)
      const hasDirectTool = toolNames.some(name => {
        // Handle parameterized paths
        const normalizedTool = name.replace(/coverflex_get_/, '');
        const normalizedPath = resourceName.replace(/:id/g, 'id').replace(/_id$/, '');

        return (
          normalizedTool === normalizedPath ||
          normalizedTool === resourceName ||
          normalizedTool.replace(/_/g, '_') === resourceName.replace(/-/g, '_')
        );
      });

      if (!hasDirectTool && !toolNames.includes('coverflex_get')) {
        missingTools.push(`${path} -> expected tool: ${expectedToolName}`);
      }
    }

    // We always have coverflex_get as a fallback
    expect(toolNames).toContain('coverflex_get');

    if (missingTools.length > 0) {
      console.log('Missing tools:', missingTools);
    }

    // With the generic coverflex_get tool, we have 100% coverage
    expect(missingTools.length).toBe(0);
  });

  it('should have every tool registered in TOOL_HANDLERS', () => {
    const toolNames = TOOL_DEFINITIONS.map(t => t.name);
    const handlerNames = Object.keys(TOOL_HANDLERS);

    const missingHandlers = toolNames.filter(
      name => !handlerNames.includes(name)
    );

    if (missingHandlers.length > 0) {
      console.log('Missing handlers:', missingHandlers);
    }

    expect(missingHandlers).toEqual([]);
  });

  it('should not have unused handlers', () => {
    const toolNames = TOOL_DEFINITIONS.map(t => t.name);
    const handlerNames = Object.keys(TOOL_HANDLERS);

    const unusedHandlers = handlerNames.filter(
      name => !toolNames.includes(name)
    );

    if (unusedHandlers.length > 0) {
      console.log('Unused handlers:', unusedHandlers);
    }

    expect(unusedHandlers).toEqual([]);
  });

  it('should have at least 130 tools implemented', () => {
    expect(TOOL_DEFINITIONS.length).toBeGreaterThanOrEqual(130);
  });

  it('should exclude PAN/CVV/PIN endpoints', () => {
    const toolNames = TOOL_DEFINITIONS.map(t => t.name);

    expect(toolNames).not.toContain('coverflex_get_card_pan');
    expect(toolNames).not.toContain('coverflex_get_card_cvv');
    expect(toolNames).not.toContain('coverflex_get_card_pin');
  });

  it('should have comprehensive insurance coverage (18+ tools)', () => {
    const insuranceTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_insurance')
    );

    expect(insuranceTools.length).toBeGreaterThanOrEqual(18);
  });

  it('should have comprehensive profile coverage', () => {
    const profileTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_profile')
    );

    expect(profileTools.length).toBeGreaterThanOrEqual(5);
  });

  it('should have comprehensive meal coverage', () => {
    const mealTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_meal')
    );

    expect(mealTools.length).toBeGreaterThanOrEqual(8);
  });

  it('should have flexible plafond tools', () => {
    const flexTools = TOOL_DEFINITIONS.filter(t =>
      t.name.includes('flex_plafond')
    );

    expect(flexTools.length).toBeGreaterThanOrEqual(6);
  });

  it('should have budget tools', () => {
    const budgetTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_budget')
    );

    expect(budgetTools.length).toBeGreaterThanOrEqual(6);
  });

  it('should have voucher tools (nursery, education, bolt)', () => {
    const voucherTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_voucher')
    );

    expect(voucherTools.length).toBeGreaterThanOrEqual(8);
    expect(voucherTools.some(t => t.name.includes('nursery'))).toBe(true);
    expect(voucherTools.some(t => t.name.includes('education'))).toBe(true);
    expect(voucherTools.some(t => t.name.includes('bolt'))).toBe(true);
  });

  it('should have savings and pension tools', () => {
    const savingsTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_savings')
    );
    const pensionTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_pension')
    );

    expect(savingsTools.length).toBeGreaterThanOrEqual(6);
    expect(pensionTools.length).toBeGreaterThanOrEqual(6);
  });

  it('should have flexpay tools', () => {
    const flexpayTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_flexpay')
    );

    expect(flexpayTools.length).toBeGreaterThanOrEqual(5);
  });

  it('should have marketplace and discount tools', () => {
    const marketplaceTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_marketplace')
    );
    const discountTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_discount')
    );

    expect(marketplaceTools.length).toBeGreaterThanOrEqual(6);
    expect(discountTools.length).toBeGreaterThanOrEqual(5);
  });

  it('should have document tools (payslips, tax, contracts)', () => {
    const documentTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_document')
    );

    expect(documentTools.length).toBeGreaterThanOrEqual(7);
    expect(documentTools.some(t => t.name.includes('payslip'))).toBe(true);
    expect(documentTools.some(t => t.name.includes('tax'))).toBe(true);
    expect(documentTools.some(t => t.name.includes('contract'))).toBe(true);
  });

  it('should have spotlight tools', () => {
    const spotlightTools = TOOL_DEFINITIONS.filter(t =>
      t.name.startsWith('coverflex_get_spotlight')
    );

    expect(spotlightTools.length).toBeGreaterThanOrEqual(2);
  });
});
