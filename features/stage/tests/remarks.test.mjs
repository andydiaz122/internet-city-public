import test from 'node:test'; import assert from 'node:assert/strict';
import { missing, why } from '../remarks.js';

const scene = { id: 'interview-new-field', beats: [{ id: 'why', listensFor: [{ criterion: 'a reason to come, not only a reason to leave', why: 'people who only flee, flee again; that is what she is afraid of' }, { criterion: 'one thing that really happened' }] }] };
test('it says which of the two things was not heard', () => { assert.equal(missing(scene, { beat: 'why', branch: 'away' }), 'a reason to come, not only a reason to leave'); assert.equal(missing(scene, { beat: 'why', branch: 'general' }), 'one thing that really happened'); });
test('nothing is missing where the answer was what the place listens for, or where nobody has written an entry', () => { assert.equal(missing(scene, { beat: 'why', branch: 'case' }), null); assert.equal(missing({ id: 'new', beats: [] }, { beat: 'why', branch: 'away' }), null); assert.equal(missing(scene, { beat: 'gone', branch: 'away' }), null); });
test('it says as a sentence why somebody wants to hear it', () => { assert.equal(why(scene, { beat: 'why', branch: 'away' }), 'People who only flee, flee again; that is what she is afraid of.'); assert.equal(why(scene, { beat: 'why', branch: 'case' }), ''); });
