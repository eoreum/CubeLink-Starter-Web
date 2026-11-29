import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation, generate } from '../preview-1.9.8/engine.js';
import { parseProject, serializeProject } from '../preview-1.9.8/project-store.js';

test('standalone if skips false branch and continues; existing empty else survives round trip', () => {
  const condition = {type:'compare', operator:'<', left:{type:'ultrasonic',trig:'9',echo:'10'}, right:{type:'number',value:20}};
  const statement = {type:'if', condition, then:[{type:'delay',ms:100}]};
  const project = {board:'uno',setup:[],loop:[statement,{type:'delay',ms:5}]};
  assert.deepEqual(parseProject(serializeProject(project)), project);
  assert.doesNotMatch(generate(project), /}\s*else\s*{/);
  for (const [distance, wait] of [[10,105],[20,5],[25,5]]) {
    assert.equal(new Simulation(project,{distance}).execute(project.loop).wait, wait);
  }
  statement.else = [];
  assert.deepEqual(parseProject(serializeProject(project)), project);
  assert.match(generate(project), /}\s*else\s*{/);
});
