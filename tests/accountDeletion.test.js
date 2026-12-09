import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DELETE_ACCOUNT_CONFIRMATION,
  isDeleteAccountConfirmationValid,
} from '../src/features/privacy/accountDeletion.js';

test('account deletion requires the complete confirmation phrase', () => {
  assert.equal(isDeleteAccountConfirmationValid(DELETE_ACCOUNT_CONFIRMATION), true);
  assert.equal(isDeleteAccountConfirmationValid('  delete my account  '), true);
});

test('account deletion rejects partial or unrelated confirmation text', () => {
  assert.equal(isDeleteAccountConfirmationValid('DELETE'), false);
  assert.equal(isDeleteAccountConfirmationValid('DELETE MY DATA'), false);
  assert.equal(isDeleteAccountConfirmationValid('I CONFIRM'), false);
  assert.equal(isDeleteAccountConfirmationValid(''), false);
  assert.equal(isDeleteAccountConfirmationValid(null), false);
});
