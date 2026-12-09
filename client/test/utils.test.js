import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, hrefFor } from '../src/routes.js';
import {
  fmtMoney,
  isUploadUrl,
  isValidPhone,
  isValidSaId,
  statusBadge,
  statusLabel
} from '../src/utils.js';

test('hash routing helpers parse and build routes safely', () => {
  assert.equal(parseHash(''), 'home');
  assert.equal(parseHash('#/'), 'home');
  assert.equal(parseHash('#/fees'), 'fees');
  assert.equal(parseHash('#/portal?tab=fees'), 'portal');
  assert.equal(parseHash('#/unknown-route'), 'home');

  assert.equal(hrefFor('home'), '#/');
  assert.equal(hrefFor('apply'), '#/apply');
});

test('validation and formatting helpers handle edge cases', () => {
  assert.equal(isValidSaId('8805145432081'), true);
  assert.equal(isValidSaId('880514 5432 081'), true);
  assert.equal(isValidSaId('12345'), false);

  assert.equal(isValidPhone('079 881 2234'), true);
  assert.equal(isValidPhone('+27 79 881 2234'), true);
  assert.equal(isValidPhone('1234'), false);

  assert.equal(statusLabel('pending_verification'), 'Pending verification');
  assert.equal(statusBadge('reviewed'), 'badge-success');
  assert.equal(statusBadge('submitted'), 'badge-warning');
  assert.equal(statusBadge('unpaid'), 'badge-danger');

  assert.equal(isUploadUrl('/api/uploads/1234.pdf'), true);
  assert.equal(isUploadUrl('FNB_Receipt.pdf'), false);
  assert.match(fmtMoney(1150), /^R\s1[\s,]150[.,]00$/);
});
