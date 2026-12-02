/**
 * Routes auth & active workspace-context keys to per-tab `sessionStorage`
 * so Admin, Owner, and Tenant portals can run simultaneously in separate
 * tabs of the same browser window without overwriting each other.
 */
const TAB_SCOPED_KEYS = new Set([
  'accessToken',
  'refreshToken',
  'user',
  'role',
  'isLoggedIn',
  'ownerId',
  'ownerUser',
  'tenantUser',
  'permissions',
  'companyContext',
  'global_selected_company_id',
  'global_company_id',
  'global_selected_building_id',
  'global_selected_owner_id',
]);

if (typeof window !== 'undefined' && window.localStorage && window.sessionStorage && !window.__tabSessionBridgeInstalled) {
  window.__tabSessionBridgeInstalled = true;

  const ls = window.localStorage;
  const ss = window.sessionStorage;

  const origGetItem = Storage.prototype.getItem;
  const origSetItem = Storage.prototype.setItem;
  const origRemoveItem = Storage.prototype.removeItem;

  Storage.prototype.getItem = function (key) {
    if (this === ls && TAB_SCOPED_KEYS.has(key)) {
      return origGetItem.call(ss, key);
    }
    return origGetItem.call(this, key);
  };

  Storage.prototype.setItem = function (key, value) {
    if (this === ls && TAB_SCOPED_KEYS.has(key)) {
      return origSetItem.call(ss, key, value);
    }
    return origSetItem.call(this, key, value);
  };

  Storage.prototype.removeItem = function (key) {
    if (this === ls && TAB_SCOPED_KEYS.has(key)) {
      origRemoveItem.call(ss, key);
      origRemoveItem.call(ls, key);
      return;
    }
    return origRemoveItem.call(this, key);
  };

  // One-time cleanup of legacy mock payroll localStorage keys so empty states show real data only
  const LEGACY_MOCK_CLEANUP_FLAG = '__legacy_mock_payroll_cleaned_v2';
  if (!origGetItem.call(ls, LEGACY_MOCK_CLEANUP_FLAG)) {
    [
      'mock_employees',
      'mock_emp_seq',
      'mock_payroll_runs',
      'mock_leaves',
      'mock_overtime',
      'mock_attendance_corrections',
      'mock_payroll_timeline',
      'mock_payroll_run_seq',
      'mock_payslip_seq',
    ].forEach((k) => {
      origRemoveItem.call(ls, k);
    });
    origSetItem.call(ls, LEGACY_MOCK_CLEANUP_FLAG, '1');
  }
}
