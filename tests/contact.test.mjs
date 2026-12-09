import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contactHref } from '../lib/contact.ts';

test('kontak penyelenggara jadi tautan yang benar', () => {
  assert.equal(contactHref('0812-3456-7890'), 'https://wa.me/6281234567890');
  assert.equal(contactHref('+62 812 3456 7890'), 'https://wa.me/6281234567890');
  assert.equal(contactHref('halo@komunitas.id'), 'mailto:halo@komunitas.id');
  assert.equal(contactHref('https://instagram.com/komunitas'), 'https://instagram.com/komunitas');
  assert.equal(contactHref('@komunitashijau'), null);
  assert.equal(contactHref('javascript:alert(1)'), null);
  assert.equal(contactHref('12345'), null);
});
