import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canBootstrapInitialAdmin,
  validateStatusChange,
  validateUserDeletion,
} from './accountRules';

test('canBootstrapInitialAdmin only allows bootstrap when no admin exists and env passcode is unset', () => {
  assert.equal(
    canBootstrapInitialAdmin({ adminCount: 0, envPasscodeConfigured: false }),
    true
  );
  assert.equal(
    canBootstrapInitialAdmin({ adminCount: 1, envPasscodeConfigured: false }),
    false
  );
  assert.equal(
    canBootstrapInitialAdmin({ adminCount: 0, envPasscodeConfigured: true }),
    false
  );
});

test('validateStatusChange blocks self-deactivation and last active admin deactivation', () => {
  const onlyAdmin = { id: 1, role: 'admin', isActive: true };
  const secondAdmin = { id: 2, role: 'admin', isActive: true };
  const operator = { id: 3, role: 'operator', isActive: true };

  assert.equal(
    validateStatusChange({
      actorUserId: 1,
      targetUser: onlyAdmin,
      nextIsActive: false,
      allUsers: [onlyAdmin, secondAdmin, operator],
    }).ok,
    false
  );

  assert.equal(
    validateStatusChange({
      actorUserId: 2,
      targetUser: onlyAdmin,
      nextIsActive: false,
      allUsers: [onlyAdmin, operator],
    }).ok,
    false
  );

  assert.equal(
    validateStatusChange({
      actorUserId: 1,
      targetUser: secondAdmin,
      nextIsActive: false,
      allUsers: [onlyAdmin, secondAdmin, operator],
    }).ok,
    true
  );

  assert.equal(
    validateStatusChange({
      actorUserId: 1,
      targetUser: operator,
      nextIsActive: false,
      allUsers: [onlyAdmin, operator],
    }).ok,
    true
  );
});

test('validateUserDeletion blocks self-deletion and deleting the last active admin', () => {
  const admin1 = { id: 1, role: 'admin', isActive: true };
  const admin2 = { id: 2, role: 'admin', isActive: true };
  const inactiveAdmin = { id: 4, role: 'admin', isActive: false };
  const operator = { id: 3, role: 'operator', isActive: true };

  assert.equal(
    validateUserDeletion({
      actorUserId: 1,
      targetUser: admin1,
      allUsers: [admin1, admin2],
    }).ok,
    false
  );

  assert.equal(
    validateUserDeletion({
      actorUserId: 99,
      targetUser: admin1,
      allUsers: [admin1, inactiveAdmin, operator],
    }).ok,
    false
  );

  assert.equal(
    validateUserDeletion({
      actorUserId: 1,
      targetUser: admin2,
      allUsers: [admin1, admin2, operator],
    }).ok,
    true
  );

  assert.equal(
    validateUserDeletion({
      actorUserId: 1,
      targetUser: operator,
      allUsers: [admin1, operator],
    }).ok,
    true
  );
});
