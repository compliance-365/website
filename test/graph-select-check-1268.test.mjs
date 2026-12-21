// 1.268.0: the Microsoft address check also checks $select property names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsdl, badSelects, checkAll } from '../scripts/check-graph-addresses.mjs';

const xml = `<Schema Namespace="microsoft.graph" Alias="graph">
<EntityType Name="entity"><Property Name="id" Type="Edm.String"/></EntityType>
<EntityType Name="label" BaseType="graph.entity"><Property Name="name" Type="Edm.String"/><Property Name="isActive" Type="Edm.Boolean"/><NavigationProperty Name="parent" Type="graph.label"/></EntityType>
<EntityContainer Name="c"><EntitySet Name="labels" EntityType="graph.label"/></EntityContainer></Schema>`;
const model = parseCsdl(xml);

test('property names in $select must exist on the returned type', () => {
  assert.deepEqual(badSelects(model, '/labels?$select=id,name,isActive'), []);
  assert.deepEqual(badSelects(model, '/labels?$select=id,name,isEnabled'), ['isEnabled']);
  assert.deepEqual(badSelects(model, '/labels?$top=5'), []);
  assert.deepEqual(badSelects(model, '/labels/${x}?$select=nope'), ['nope']);
});

test('checkAll reports a bad $select with the property name', () => {
  const src = "var a = await gAll('/labels?$select=id,labelStatus');";
  const r = checkAll([['x.js', src]], model, model);
  assert.equal(r.problems.length, 1);
  assert.deepEqual(r.problems[0].badSelect, ['labelStatus']);
});
