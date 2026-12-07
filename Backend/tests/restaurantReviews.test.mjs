import test from 'node:test';
import assert from 'node:assert/strict';
import { maskReviewerName } from '../src/modules/food/restaurant/services/restaurant.service.js';

test('reviewer name is masked to first name + last initial', () => {
    assert.equal(maskReviewerName('Rahul Kumar Sharma'), 'Rahul S.');
    assert.equal(maskReviewerName('  priya  '), 'priya');
    assert.equal(maskReviewerName(''), 'Fudron user');
    assert.equal(maskReviewerName(null), 'Fudron user');
});
