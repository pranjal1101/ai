import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getNavItemsForRole, hasRequiredRole } from '../src/utils/roleNav.js';
import {
  validateLoginForm,
  validateRegisterForm,
} from '../src/utils/authValidation.js';

describe('Frontend role navigation and auth validation helpers', () => {
  it('computes role-based navigation links for each MarketPulse role', () => {
    assert.deepEqual(
      getNavItemsForRole(null).map((i) => i.to),
      ['/']
    );
    assert.deepEqual(
      getNavItemsForRole('Sales Representative').map((i) => i.to),
      [
        '/',
        '/account',
        '/dashboard',
        '/companies',
        '/contacts',
        '/leads',
        '/tasks',
        '/sales',
        '/notifications',
      ]
    );
    assert.deepEqual(
      getNavItemsForRole('Sales Manager').map((i) => i.to),
      ['/', '/account', '/dashboard', '/tasks', '/sales', '/notifications']
    );
    assert.deepEqual(
      getNavItemsForRole('Marketing Manager').map((i) => i.to),
      ['/', '/account', '/dashboard', '/campaigns', '/notifications']
    );
    assert.deepEqual(
      getNavItemsForRole('Admin').map((i) => i.to),
      [
        '/',
        '/account',
        '/dashboard',
        '/companies',
        '/contacts',
        '/leads',
        '/tasks',
        '/sales',
        '/campaigns',
        '/notifications',
        '/admin',
      ]
    );
  });

  it('checks allowedRoles safely for route protection', () => {
    assert.equal(hasRequiredRole(null, undefined), false);
    assert.equal(hasRequiredRole({ role: 'Sales Representative' }, undefined), true);
    assert.equal(hasRequiredRole({ role: 'Sales Representative' }, ['Admin']), false);
    assert.equal(hasRequiredRole({ role: 'Admin' }, ['Admin']), true);
    assert.equal(
      hasRequiredRole({ role: 'Marketing Manager' }, ['Admin', 'Marketing Manager']),
      true
    );
  });

  it('validates login and registration inputs accurately', () => {
    const loginErrs = validateLoginForm({ email: 'bad', password: '' });
    assert.ok(loginErrs.email);
    assert.ok(loginErrs.password);
    assert.deepEqual(
      validateLoginForm({ email: 'user@example.com', password: 'secret' }),
      {}
    );

    const regErrs = validateRegisterForm({
      name: 'A',
      email: 'bad',
      password: 'short',
      confirmPassword: 'other',
    });
    assert.ok(regErrs.name);
    assert.ok(regErrs.email);
    assert.ok(regErrs.password);
    assert.ok(regErrs.confirmPassword);

    assert.deepEqual(
      validateRegisterForm({
        name: 'Priya Sharma',
        email: 'priya@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      }),
      {}
    );
  });
});
