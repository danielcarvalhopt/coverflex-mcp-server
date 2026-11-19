# Phase 2 Implementation Plan

## Status: In Progress

### Priority 1: Reimbursements (CURRENT)
- [x] Parse write endpoints (91 total)
- [x] Create write types
- [x] Create SCA manager
- [ ] Extend client for multipart uploads
- [ ] Create validation utilities
- [ ] Implement reimbursement tools:
  - POST /employee/orders/reimbursements/:category/files
  - PUT /employee/orders/reimbursements/:category/:id
  - POST /employee/orders/reimbursements/:category/:id/cancel
  - High-level coverflex_submit_reimbursement
- [ ] Add SCA flow tools
- [ ] Tests for reimbursement flow

### Priority 2: SCA Flow
- [x] SCA manager (detection, storage, retry)
- [ ] coverflex_sca_submit_otp tool
- [ ] Integration with write operations
- [ ] Tests for SCA challenge->OTP->retry

### Priority 3: Other Write Endpoints (~88 remaining)
- [ ] Systematic tool generation
- [ ] Body shapes from bundle (verified vs unverified)
- [ ] Safety annotations
- [ ] Dry-run mode
- [ ] COVERFLEX_ENABLE_WRITES flag

### Testing
- [ ] Reimbursement end-to-end (multipart)
- [ ] SCA flow
- [ ] Dry-run vs confirm
- [ ] Validation errors
- [ ] Coverage test for write endpoints

### Documentation
- [ ] COVERAGE.md write section
- [ ] README updates (writes, SCA, reimbursement example)
- [ ] Derived request shapes report

## Next Steps
1. Finish reimbursement implementation
2. Add comprehensive tests
3. Extend to other write endpoints systematically
4. Generate complete coverage report
